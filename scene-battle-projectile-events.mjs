// ProjectileClient serializes +21c for UniqueProperty 7; other verified rows use its constructor value.
export function projectileTerminalFlag(resource,state){
  if(resource?.nativeMetadata?.branches?.receivedTerminalFlag21c||Number(resource?.logicSourceFields?.UniqueProperty)===7)
    return typeof state.flag_21c==='boolean'?state.flag_21c:null;
  return state.flag_21c===undefined||state.flag_21c===false?false:null;
}

// Current 70.757 projectile terminal event selection.
// The caller supplies the native-view death timer from its declared update
// cadence. Original device timing and effect loading are not inferred.
export function nativeProjectileTerminalEvent({lifeState,deathTimerSeconds,alreadyEmitted,wireFlag21c},skin){
  if(!Number.isInteger(lifeState)||lifeState<0||lifeState>5||!Number.isFinite(deathTimerSeconds)||deathTimerSeconds<0||
     typeof alreadyEmitted!=='boolean'||typeof wireFlag21c!=='boolean'||!skin||typeof skin!=='object')
    throw Error('Explicit scoped projectile terminal inputs required');
  const wait=[1,3,5].includes(lifeState)&&Math.fround(deathTimerSeconds)<=Math.fround(.1);
  if(lifeState===0||alreadyEmitted||wait)return {consumedAfter:alreadyEmitted,requestedRole:null,effectName:null,initialAngleDegrees:0};
  // 8644d8 / 86465c -> 864664 consumes the event without requesting a projectile FX.
  if(wireFlag21c&&(lifeState===1||lifeState===2||lifeState===4))
    return {consumedAfter:true,requestedRole:null,effectName:null,initialAngleDegrees:0,wireSuppressed:true};
  const requestedRole=({1:'MaxRangeReachedEffect',3:'HitEffectChar',5:'CancelEffect'})[lifeState]??'HitEffectEnv';
  const effectName=skin[requestedRole]||null;
  if(effectName!==null&&typeof effectName!=='string')throw Error('Original effect source name required');
  return {consumedAfter:true,requestedRole,effectName,initialAngleDegrees:0};
}

export function nativeProjectileTerminalPlan(object,event,manifest){
  const resource=manifest?.resources?.[object?.resourceId],binding=resource?.nativeCompiledTerminal;
  if(resource?.kind!=='projectile'||!binding?.triggerAndOriginVerified||!binding.wireFlag21cDefaultVerified||
      manifest.recordingBinding?.teamPolicy!=='native-non-br')throw Error('Projectile terminal event is outside the audited recording');
  if(!event.effectName)return null;
  const p=object.position;
  if(!Number.isInteger(object.teamIndex)||![p?.x,p?.y,p?.z].every(Number.isInteger))throw Error('Explicit projectile team and decoded reference position required');
  const blue=object.teamIndex===manifest.recordingBinding.viewTeam,variants=manifest.effectNameVariants[event.effectName];
  if(!variants)throw Error('Missing native compiled-effect name map');
  return {objectId:object.objectId,resourceId:object.resourceId,sourceRole:event.requestedRole,effectName:variants[blue?'blue':'red'],blue,
    logicPosition:[p.x,p.y,p.z],initialCatchupMs:0,nativeInitialAngleDegrees:0,initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,
    forceFollowParent:false,effectiveLoop:false,sourceSkinScaleApplied:false,afterProjectileRemoval:'continue natural effect lifetime',
    provenance:{nativeTriggerAndCallerInputsVerified:true,originalRenderClockRecovered:false,originalSeedRecovered:false,
      anchor:'decoded current-snapshot endpoint reference at selected event update',nativeTerrainHitExtraReconstructed:false}};
}

export function nativeProjectileTrailTransition({started,angleReady,hidden,handleActive,specialState,independentTargetedSource=false},skin){
  const hasSpecial=Boolean(skin?.SpecialTrailEffect||skin?.SpecialTrailEffect2);
  if(![started,angleReady,hidden,handleActive].every(x=>typeof x==='boolean')||!skin||
      hasSpecial&&(!Number.isInteger(specialState)||specialState<0||specialState>3)||
      skin.TargetedToSourceEffect&&!independentTargetedSource||![0,1].includes(Number(skin.TrailBehaviorType||0)))
    throw Error('Explicit projectile trail state required');
  const begin=!started&&angleReady&&!hidden,createEffectName=begin?(skin.TrailEffect||null):null;
  // 864914 gates BOTH calls on a nonempty primary source. The extra handle is
  // selected once at creation by projectile+204, independently of SC state +200.
  const secondaryRole=hasSpecial&&createEffectName&&({1:'SpecialTrailEffect',2:'SpecialTrailEffect2'})[specialState];
  const secondaryEffectName=secondaryRole?skin[secondaryRole]:null;
  return {startedAfter:started||begin,handleActiveAfter:!hidden&&(handleActive||Boolean(createEffectName)),
    createEffectName,gracefulStop:hidden&&handleActive,...(hasSpecial?{specialState}:{}),
    ...(secondaryEffectName?{secondaryEffectName,secondaryRole}:{})};
}

export function nativeProjectileTrailInitialAngle(object,resource,manifest){
  const rendering=resource?.nativeLocal?.rendering;
  if(![0,3].includes(rendering)||!resource?.nativeCompiledTrail?.angleSourceVerified)throw Error('Unverified projectile trail angle branch');
  const wire={...object.fxState?.decoded,...object.fxState?.wire},angle=rendering===3?0:wire.field_214;
  if(!Number.isInteger(angle)||angle<0||angle>=360||manifest.normalViewAngles?.length!==360)
    throw Error('Explicit current endpoint projectile angle required');
  // DoNotRotateClip affects only SC local rotation. Its omitted actor214/218
  // remain constructor0, which still projects to view214=180 for FX creation.
  return manifest.normalViewAngles[angle];
}

export function nativeProjectileTrailOwnerRemoved({handleActive}){
  if(typeof handleActive!=='boolean')throw Error('Explicit owned trail handle state required');
  return {handleActiveAfter:false,gracefulStop:handleActive};
}

export function nativeProjectileTrailPlan(object,transition,manifest,definitions){
  const resource=manifest?.resources?.[object?.resourceId],binding=resource?.nativeCompiledTrail;
  if(resource?.kind!=='projectile'||!binding?.triggerAndOriginVerified||manifest.recordingBinding?.teamPolicy!=='native-non-br')
    throw Error('Projectile trail is outside the audited recording');
  if(!transition.createEffectName)return null;
  const wire={...object.fxState?.decoded,...object.fxState?.wire},p=object.position;
  if(wire.flag_208!==false||wire.field_204!==undefined&&wire.field_204!==0&&wire.field_204!==transition.specialState||!Number.isInteger(object.teamIndex)||![p?.x,p?.y,p?.z].every(Number.isInteger))
    throw Error('Explicit current primary projectile trail inputs required');
  const blue=object.teamIndex===manifest.recordingBinding.viewTeam,variants=manifest.effectNameVariants[transition.createEffectName];
  if(!variants)throw Error('Missing native trail effect name map');
  const effectName=variants[blue?'blue':'red'],definition=definitions?.[effectName];
  if(!definition||definition['Follow Parent Angle']!==false||definition['Angle To Spawn Offset']!==false||definition['Effect Space']!==0)
    throw Error('Unverified projectile trail definition context');
  return {objectId:object.objectId,resourceId:object.resourceId,effectName,blue,logicPosition:[p.x,p.y,p.z],initialCatchupMs:0,
    nativeInitialAngleDegrees:nativeProjectileTrailInitialAngle(object,resource,manifest),initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,
    forceFollowParent:true,effectiveLoop:definition.Loop,sourceSkinScaleApplied:false,
    onHiddenOrOwnerRemoved:'stop clock future entries, force emitter duration .001 and loopfalse; retain live particles',
    afterParentRelease:'freeze each leaf at its last position; native scheduler no longer updates parent position',
    provenance:{nativeTriggerAndCallerInputsVerified:true,originalRenderClockRecovered:false,originalSeedRecovered:false,
      anchor:'decoded snapshot endpoint parent reference; native environment1519990 is an explicit separate input'}};
}
