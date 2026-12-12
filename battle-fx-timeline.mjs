import {nativeProjectileLocalMatrix,nativeProjectileSizePercent,nativeNormalProjectileAngle} from './battle-fx-transform.mjs';
import {selectNativeProjectileSprite} from './battle-fx-selection.mjs';
import {attachRicoReflectionSegments} from './battle-projectile-motion.mjs';
const f=Math.fround;

// For flat SC roots 863280 divides the frame count into two or three banks.
// 864554..8651e8 adds the reported state to the lifetime's fixed variant.
export function groupedProjectileFrame(mode,frames,state,seed,previousFrame=0){
  if(![3,4].includes(mode)||!Number.isInteger(frames)||frames<4||frames>32767||
      !Number.isInteger(state)||state<0||state>3||!Number.isInteger(seed)||seed<0)
    throw Error('Unsupported grouped projectile timeline');
  const width=Math.trunc(frames/(mode===3?2:3));
  const requested=seed%width+width*(state===1||state===2?state:0);
  // gotoAndStop (641428..64143c) changes the displayed frame only for an in-range request.
  return requested<frames?requested:previousFrame;
}

export function nativeProjectileVisibility({wireLifeState,hideFaster,isBeam=false,hideTimeMs=0,ageSeconds=0,deathTimerSeconds=0,deltaSeconds=0}) {
  if(!Number.isInteger(wireLifeState)||wireLifeState<0||wireLifeState>5||typeof hideFaster!=='boolean'||![ageSeconds,deathTimerSeconds,deltaSeconds,hideTimeMs].every(Number.isFinite))throw Error('Explicit projectile visibility inputs required');
  let timer=f(deathTimerSeconds);
  if(wireLifeState!==0)timer=[1,3].includes(wireLifeState)&&!hideFaster?f(timer+f(deltaSeconds)):1;
  return {deathTimerSeconds:timer,hidden:f(ageSeconds)<f(f(hideTimeMs)*f(.001))||(timer>f(.1)&&!isBeam)};
}

export function applyProjectileVisuals(timeline,manifest) {
  const binding=manifest?.recordingBinding,adapter=manifest?.referenceAdapter;
  if(!binding||timeline.source?.recordingSha256!==binding.sourceSha256||timeline.mapId!==binding.mapId||timeline.gameMode!==binding.mode
    ||timeline.frames[0]?.tick!==binding.firstTick||timeline.frames.at(-1)?.tick!==binding.lastTick)
    return {...timeline,projectilePresentation:{status:'recording-not-bound',nativeScreenProjectionParityVerified:false}};
  if(binding.wireScaleDefaultsVerified!==true||binding.projectileEmptyTraitContainersVerified!==true||adapter?.worldUnitsPerSCUnitHorizontal!==6.25
    ||adapter.logicUnitsPerTile!==300||adapter.preserveSourcePixelAspect!==true)throw Error('Audited projectile binding and explicit reference adapter required');
  const sourceRows=Object.fromEntries(Object.entries(manifest.resources).filter(([,r])=>r.kind==='projectile').map(([id,r])=>[id,{id:r.resourceId,classId:1,sourceTable:'csv_logic/projectiles_skin.csv',skin:r.skinSourceFields}]));
  const history=new Map(),keys=new Set(),counts={observations:0,supported:0,hiddenSnapshots:0,unsupported:{}};
  const frames=timeline.frames.map(frame=>{
    const present=new Set(),visuals=[],fallbacks=[];
    for(const object of frame.objects??[]){
      if(object.kind!=='projectile')continue;counts.observations++;present.add(object.objectId);
      const resource=manifest.resources[object.resourceId],local=resource?.nativeLocal,state={...object.fxState?.decoded,...object.fxState?.wire};
      const unsupported=reason=>{counts.unsupported[reason]=(counts.unsupported[reason]??0)+1;fallbacks.push({objectId:object.objectId,reason});};
      if(resource?.nativeLocalTransformVerified!==true||!local||![0,3].includes(local.rendering)||local.isBeam||local.hideTimeMs!==0
        ||![0,2].includes(local.randomStartFrameMode)){unsupported('native-local-path-unavailable');continue;}
      if(!Number.isInteger(state.field_1f8)||!Number.isInteger(state.field_1e8)||state.field_1e8<0||state.field_1e8>5
        ||state.hasFields_220!==false){unsupported('native-wire-state-unavailable');continue;}
      const selected=selectNativeProjectileSprite(object,sourceRows,binding);
      if(!selected.supported||!manifest.exports[selected.spriteKey]){unsupported(selected.reason??'source-export-unavailable');continue;}
      if(local.rendering!==3&&(!Number.isInteger(state.field_214)||state.field_214<0||state.field_214>=360)){unsupported('native-angle-unavailable');continue;}
      if(local.specialVisualState&&!Number.isInteger(state.field_200)){unsupported('special-visual-state-unavailable');continue;}
      const old=history.get(object.objectId),previous=old?.resourceId===object.resourceId?old:null;
      const delta=previous?Math.max(0,frame.timeMs-previous.timeMs)/1000:0,age=f((previous?.age??0)+f(delta));
      const visibility=nativeProjectileVisibility({wireLifeState:state.field_1e8,hideFaster:local.hideFaster,isBeam:local.isBeam,hideTimeMs:local.hideTimeMs,
        ageSeconds:age,deathTimerSeconds:previous?.timer??0,deltaSeconds:delta});
      const size=nativeProjectileSizePercent({logicScaleStart:local.logicScaleStart,logicScaleEnd:local.logicScaleEnd,progress:state.field_1f8,wireStart:0,wireEnd:0,traitPercent:0});
      const viewAngle=local.rendering===3?0:nativeNormalProjectileAngle(state.field_214,manifest.normalViewAngles);
      const transform=nativeProjectileLocalMatrix({skinScalePercent:local.scalePercent,modifiedSizePercent:size,rendering:local.rendering,nativeViewAngleDegrees:viewAngle});
      history.set(object.objectId,{resourceId:object.resourceId,timeMs:frame.timeMs,age,timer:visibility.deathTimerSeconds});keys.add(selected.spriteKey);counts.supported++;if(visibility.hidden)counts.hiddenSnapshots++;
      visuals.push({objectId:object.objectId,resourceId:object.resourceId,spriteKey:selected.spriteKey,blue:selected.blue,localMatrix:transform.matrix,localScale:transform.scale,
        rendering:local.rendering,normalViewAngle:viewAngle,nativeLayer:local.layer,nativeLifeState:state.field_1e8,hideFaster:local.hideFaster,hideTimeMs:local.hideTimeMs,isBeam:local.isBeam,
        referenceAgeSeconds:age,referenceDeathTimerSeconds:visibility.deathTimerSeconds,hiddenAtSnapshot:visibility.hidden,
        ...(local.specialVisualState?{nativeForcedRootFrame:state.field_200}:{}),randomStartFrameMode:local.randomStartFrameMode});
    }
    for(const id of history.keys())if(!present.has(id))history.delete(id);
    return {...frame,projectileVisuals:visuals,projectileFallbacks:fallbacks};
  });
  const presentedFrames=attachRicoReflectionSegments(frames,manifest);
  return {...timeline,frames:presentedFrames,projectilePresentation:{status:'reference-billboard',...counts,spriteKeys:[...keys],referenceAdapter:adapter,
    reflectionReferenceSegments:presentedFrames.reduce((sum,frame)=>sum+(frame.projectileReflectionSegments?.length??0),0),
    nativeScreenProjectionParityVerified:false,nativeLayerParityVerified:false,originalPhaseRecovered:false,clock:'original-receive-interval reference from client first observation'}};
}
