// Current70.757 NPC source/controller, baseline scale, spawn and matrix kernels.
// The caller supplies rendering cadence, source readiness and visual offsets.
import {nativeLimitedAngleStep,nativeWrapAngle360,nativeWrapAngleDelta} from './scene-character-orientation.mjs';
const f=Math.fround;
const finite=x=>Number.isFinite(x);
const stationaryTypes=new Map([[4,'Minion_Building'],[6,'Pvp_Base'],[7,'Minion_Building_charges_ulti'],[10,'LootBox'],[13,'Train'],[19,'Payload'],[25,'Minion_Orbiting'],[29,'Decoration'],[30,'Mega_Boss']]);
export function stationaryNpcSourceType(type){return stationaryTypes.get(type);}
const mobileTypes=new Map([[1,'Npc_Boss'],[2,'Minion_FollowOwner'],[3,'Minion_FindEnemies'],[8,'Minion_Dog'],
  [11,'Minion_FindEnemies2'],[12,'RoboWars'],[15,'Minion_Mirage'],[16,'Npc_Boss_TownCrush'],[18,'Minion_Duplicate'],[20,'Minion_Invasion'],
  [21,'Minion_LastStand'],[22,'Minion_Percenter'],[23,'Minion_Twin'],[24,'Minion_Critter'],[27,'ArenaMinion'],[28,'ArenaJungle'],
  [30,'Mega_Boss'],[33,'Minion_Goalkeeper'],[34,'Minion_Swarm_Hunter']]);
export function mobileNpcSourceType(type){return mobileTypes.get(type);}
const baseline=f(34.4),heightScale=new Float32Array(new Uint32Array([0x3912ccf7]).buffer)[0];
export const animatedCharacterGeometryScale=(modelScale,spawnFactor,z)=>f(f(f(modelScale)*f(spawnFactor))*f(f(z)*heightScale+1));
const backA=new Float32Array(new Uint32Array([0x402ce6b0]).buffer)[0],backB=new Float32Array(new Uint32Array([0x3fd9cd60]).buffer)[0];
export function nativeNpcSourceBinding(object,profile){
  const binding=profile?.bindings?.find(b=>b.resourceId===object?.resourceId&&b.skinId===object?.skinOverride?.id);
  const staticBase=stationaryTypes.has(binding?.characterType)&&binding.idleAnimReferences?.length===0;
  const mobile=mobileTypes.has(binding?.characterType)&&binding.motion?.clips?.includes('idle');
  const stationaryAnimated=binding?.stationaryClips?.includes('idle')&&(mobileTypes.has(binding.characterType)||stationaryTypes.has(binding.characterType));
  if(!binding||(![4,7].includes(binding.characterType)&&!staticBase&&!mobile&&!stationaryAnimated)||binding.itemReference!==null||binding.petRotatable!==false)throw Error('Exact recorded NPC skin binding required');
  return binding;
}
export function nativeNpcControllerSelection(binding,{meshDefinitionReady,registryRowReady}){
  if(!binding||typeof meshDefinitionReady!=='boolean'||typeof registryRowReady!=='boolean'||!Array.isArray(binding.idleAnimReferences))throw Error('Explicit NPC source and readiness required');
  const sourceReference=binding.idleAnimReferences[0]??'';
  return {sourceReference,hasAnimationController:Boolean(sourceReference&&binding.controllerSourceResolvable&&registryRowReady&&meshDefinitionReady)};
}
// This target is scoped to the recorded zero2cc/2d0 and empty trait/status
// context. Other modifiers must not be silently projected through this API.
export function nativeNpcBaselineScale(characterScalePercent){
  if(!Number.isInteger(characterScalePercent)||characterScalePercent<0)throw Error('Verified source Character Scale percent required');
  return f(baseline*f(f(characterScalePercent)*f(.01)));
}
export function nativeNpcInitialScaleState(characterScalePercent){
  return {modelScaleField1f0:nativeNpcBaselineScale(characterScalePercent),spawnProgress298:0,spawnFactor29c:0};
}
export function nativeNpcBackEaseOut(progress){
  if(!finite(progress))throw Error('Finite native spawn progress required');
  const t=f(f(progress)-1),square=f(t*t),inner=f(t*backA+backB);
  return f(square*inner+1);
}
export function nativeNpcScaleSpawnStep({previous,actorState,deltaSeconds,targetScale}){
  if(!previous||![previous.modelScaleField1f0,previous.spawnProgress298,deltaSeconds,targetScale].every(finite)||deltaSeconds<0||!Number.isInteger(actorState))
    throw Error('Complete NPC render-clock state and raw actor state required');
  const scale=f(f(previous.modelScaleField1f0)*f(.96)+f(f(targetScale)*f(.04)));
  const progress=actorState===4?Math.min(1,f(f(deltaSeconds)*f(1.5)+f(previous.spawnProgress298))):1;
  return {modelScaleField1f0:scale,spawnProgress298:progress,spawnFactor29c:nativeNpcBackEaseOut(progress)};
}
// Trains have no animation controller. Their static mesh uses model+1e8.
// Both the view and upper-angle update snap across turns larger than 90°.
export function nativeTrainUpperAngleStep({attackAngle,deltaSeconds,previousView=null,previousUpper=null}){
  if(!Number.isInteger(attackAngle)||attackAngle<0||attackAngle>511||!finite(deltaSeconds)||deltaSeconds<0
    ||previousView!==null&&!finite(previousView)||previousUpper!==null&&!finite(previousUpper))throw Error('Received train angle and render-clock state required');
  const target=(attackAngle+90)%360;
  const view=previousView===null||Math.abs(nativeWrapAngleDelta(Math.trunc(previousView)-target))>90
    ?target:nativeLimitedAngleStep(previousView,target,f(f(deltaSeconds)*1000));
  const upperTarget=nativeWrapAngle360(180-Math.trunc(view));
  const difference=previousUpper===null?0:nativeWrapAngleDelta(f(upperTarget-previousUpper));
  const upper=previousUpper===null||Math.abs(difference)>90?upperTarget:nativeWrapAngle360(f(previousUpper+f(difference*.5)));
  return {trainViewAngle:view,trainUpperAngle:upper};
}
export function nativeNpcModelMatrix(input){
  return npcModelMatrix(input,Number.isInteger);
}
// The display interpolates positions between two received integer samples.
export function interpolatedNpcModelMatrix(input){
  return npcModelMatrix(input,finite);
}
function npcModelMatrix(input,validCoordinate){
  const {hasAnimationController,logicPosition,spawnFactor,modelAngle,modelScaleField1f0,viewVisualOffsets714_718}=input??{};
  if(typeof hasAnimationController!=='boolean'||!Array.isArray(logicPosition)||logicPosition.length!==3||!logicPosition.every(validCoordinate)||!finite(spawnFactor)||
    !Array.isArray(viewVisualOffsets714_718)||viewVisualOffsets714_718.length!==2||!viewVisualOffsets714_718.every(finite)||
    input.itemReference!==null||(![4,6,7,10,29].includes(input.characterType)&&!(stationaryTypes.has(input.characterType)&&!hasAnimationController)
      &&!(mobileTypes.has(input.characterType)&&hasAnimationController))||input.petRotatable!==false||typeof input.environmentFlip!=='boolean'||input.environmentFlip&&input.characterType!==6)
    throw Error('Scoped native no-Item NPC transform inputs required');
  const [x,y,z]=logicPosition.map(f),[ox,oy]=viewVisualOffsets714_718.map(f),translation=[f(ox*5+x),-f(oy*5+y),f(z*f(.6))];
  let scale,matrix;
  if(hasAnimationController){
    if(![modelAngle,modelScaleField1f0].every(finite))throw Error('Animated NPC model angle and scale state required');
    scale=animatedCharacterGeometryScale(modelScaleField1f0,spawnFactor,z);
    const radians=f(f(modelAngle+(input.environmentFlip?180:0))*f(Math.PI/180)),cos=f(Math.cos(radians)),sin=f(Math.sin(radians));
    matrix=[f(cos*scale),f(sin*scale),0,f(-sin*scale),f(cos*scale),0,0,0,scale,...translation];
  }else{
    // Static no-controller c0cf30 ignores model1f0 and modelAngle entirely.
    scale=f(f(spawnFactor)*300);
    if(input.characterType===13){
      if(!finite(input.trainUpperAngle))throw Error('Received train upper angle required');
      const radians=f(f(input.trainUpperAngle)*f(Math.PI/180)),cos=f(Math.cos(radians)),sin=f(Math.sin(radians));
      matrix=[f(cos*scale),f(sin*scale),0,f(-sin*scale),f(cos*scale),0,0,0,scale,...translation];
    }else if(input.environmentFlip){
      // c0d1e0..c0d244. Type 6 rotates its mesh with the environment even
      // without an animation controller. Both teams use the same model basis.
      const sine=f(Math.sin(f(Math.PI))),turn=f(sine*scale);
      matrix=[-scale,turn,0,-turn,-scale,0,0,0,scale,...translation];
    }else matrix=[scale,0,0,0,scale,0,0,0,scale,...translation];
  }
  return {matrix3x4ColumnMajor:matrix,geometryWorldScale:scale,nativeCoordinateSpace:'Z-up',
    animatedPoseBasisSeparate:hasAnimationController};
}
