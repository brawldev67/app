import {nativeIntegerVectorAngle} from './scene-character-orientation.mjs';
import {nativeActorPositionFromLogic} from './scene-battle-area-effects.mjs';

// All 129 entries match the signed-byte lookup at 60cc30 / 2363fc.
const atanTable=Array.from({length:129},(_,i)=>Math.round(Math.atan(i/128)*180/Math.PI));
const stuntHits={Fence:'stuntshow_fence_hit',Crate:'stuntshow_crate_hit'};
const stateFor=object=>({...object?.fxState?.decoded,...object?.fxState?.wire});

export function otisTileHitSource(scene,terrain,object,resource){
  if(!resource?.nativeMetadata?.branches?.receivedTerminalFlag21c||scene?.assetVersion!=='70.820.1')return null;
  const wire=stateFor(object),i=wire.field_210,map=scene.map;
  if(wire.field_1e8!==4||wire.hasField_210!==true||!Number.isInteger(i)||i<0||i>=map.width*map.height||
      !terrain||terrain.width!==map.width||terrain.height!==map.height||terrain.theme!==map.theme||
      map.modifierTerrainApplied!==false||!Array.isArray(terrain.tileThemeRows)||!Array.isArray(terrain.tileThemes))return null;
  const y=Math.floor(i/map.width),x=i%map.width,code=map.rows[y]?.[x],tile=map.tileTypes[code]?.name;
  const digit=terrain.tileThemeRows.length?terrain.tileThemeRows[y]?.[x]:'0';
  if(!/^[0-4]$/.test(digit))return null;
  const theme=terrain.tileThemes[Number(digit)]||terrain.theme;
  // 864768..7f0 resolves the tile's BaseHitEffect with its tile's own theme.
  // These StuntShowBB sources are bound to their authored 70.820.1 emitters/SC.
  const effect=theme==='StuntShowBB'?stuntHits[tile]:null;
  return effect?{effect,tile,tileIndex:i}:null;
}

export function otisTileHitPlan(source,object,previous,context,profile){
  if(!source||!previous||previous.objectId!==object.objectId||!profile.effects[source.effect])return null;
  const current=nativeActorPositionFromLogic(object.position),prior=nativeActorPositionFromLogic(previous.position);
  // 8647f4 quantizes the two view-position differences before the integer atan.
  const delta=[0,1].map(i=>Math.trunc(Math.fround(Math.fround(current[i]-prior[i])*100)));
  const angle=(nativeIntegerVectorAngle(delta[0],delta[1],atanTable)+180)%360;
  return {objectId:object.objectId,resourceId:object.resourceId,sourceRole:'BaseHitEffect',effectName:source.effect,
    blue:object.teamIndex===context.viewTeam,logicPosition:[object.position.x,object.position.y,object.position.z],
    initialCatchupMs:0,nativeInitialAngleDegrees:angle,initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,
    forceFollowParent:false,effectiveLoop:false,sourceSkinScaleApplied:false,tileIndex:source.tileIndex,tileName:source.tile,
    provenance:{source:'tile BaseHitEffect and tile theme',angle:'native integer kernel on consecutive received endpoints'}};
}
