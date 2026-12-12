// Current immediate-character FX gate only. Source selection and the runtime
// scheduled-burst mode are separate dependencies; raw d0 keeps its name.
export function nativeCharacterImmediateEffectGate({visualReady,health,actorState,rawFieldD0,alreadyTriggered,scheduledEffectMode,stasis,stasisUpdateAnimation}){
  if(![visualReady,alreadyTriggered,scheduledEffectMode,stasis,stasisUpdateAnimation].every(v=>typeof v==='boolean')||
    ![health,actorState,rawFieldD0].every(Number.isInteger))throw Error('Complete native character FX predicate inputs required');
  const skippedAnimation=!visualReady||stasis&&!stasisUpdateAnimation;
  const sourceLookupRequested=!skippedAnimation&&health>0&&[2,3].includes(actorState)&&rawFieldD0<1&&!alreadyTriggered;
  return {skippedAnimation,sourceLookupRequested,immediateEffectRequested:sourceLookupRequested&&!scheduledEffectMode,
    triggeredAfter:skippedAnimation?alreadyTriggered:rawFieldD0>=1?false:alreadyTriggered||sourceLookupRequested};
}

// fa2f78/fa2fc0 select the first non-null main-skill slot with +10 > 0.
// The effective SkillData getter consumes the CURRENT +26 after decoding;
// the decoder's earlier selection itself uses the previous +26.
export function nativeCharacterActiveSkill({skills,characterOvercharged},skillDataById){
  if(!Array.isArray(skills)||typeof characterOvercharged!=='boolean')throw Error('Native main skill slots and character flag346 required');
  for(let index=0;index<skills.length;index++){
    const s=skills[index];
    if(s==null)continue;
    if(!Number.isInteger(s.field_10))throw Error('Skill +10 required');
    if(s.field_10<=0)continue;
    if(!Number.isInteger(s.skillDataId)||![s.flag_22,s.flag_26].every(v=>typeof v==='boolean'))throw Error('Current active skill state required');
    const data=skillDataById?.[s.skillDataId];
    if(!data||!Number.isInteger(data.equipType)||!Object.hasOwn(data,'overchargedVersionId'))throw Error('Verified active SkillData context required');
    const overchargeEligible=[2,3].includes(data.equipType)||s.flag_26;
    const selected=(s.flag_22||characterOvercharged)&&overchargeEligible&&data.overchargedVersionId!==null?data.overchargedVersionId:s.skillDataId;
    return {activeIndex:index,skillDataId:selected,alternateSkillEffect:s.flag_22&&overchargeEligible};
  }
  return {activeIndex:null,skillDataId:null,alternateSkillEffect:false};
}

// Finite current-native selector table for this exact recording/roster. Unknown
// combinations stay unsupported; no guessed weapon/ulti/gadget fallback.
export function nativeCharacterImmediateSources(input,sourceProof){
  const keys=['playerIndex','brawlerId','skinId','skillDataId','characterOvercharged','alternateSkillEffect'];
  if(!input||!Array.isArray(sourceProof?.selectionCases)||keys.some(k=>!Object.hasOwn(input,k)))throw Error('Complete native character source input required');
  const row=sourceProof.selectionCases.find(r=>keys.every(k=>r.input[k]===input[k]));
  if(!row)throw Error('Character immediate-FX source combination has no current native case');
  return {primary:{...row.primary},secondary:{...row.secondary}};
}

// Hero branch87ef80: the authored offset is divided by36, not100. Integer
// native sine and truncation are essential near quadrant boundaries.
export function nativeCharacterMuzzleOrigin({logicPosition,angleDegrees,attackStartEffectOffset},originProof){
  if(!Array.isArray(logicPosition)||logicPosition.length!==3||!logicPosition.every(Number.isInteger)||
    !Number.isInteger(angleDegrees)||!Number.isInteger(attackStartEffectOffset)||
    !Array.isArray(originProof?.integerSine360)||originProof.integerSine360.length!==360)throw Error('Verified native muzzle inputs and sine table required');
  const f=Math.fround,mod=n=>((n%360)+360)%360;
  const radius=Math.trunc(f(f(Math.imul(attackStartEffectOffset,300))/36));
  const dx=Math.trunc(Math.imul(originProof.integerSine360[mod(angleDegrees+90)],radius)/1024);
  const dy=Math.trunc(Math.imul(originProof.integerSine360[mod(angleDegrees)],radius)/1024);
  return {logicPosition:[(logicPosition[0]+dx)|0,(logicPosition[1]+dy)|0,logicPosition[2]],
    offsetLogic:[dx,dy],initialAngleDegrees:angleDegrees};
}

// This requires an explicitly supplied model+1e4 value. Packet attackAngle or
// viewer group yaw is not silently substituted for the native model angle.
export function nativeCharacterParentAngle({hasParentModel,parentModelAngle}){
  if(typeof hasParentModel!=='boolean'||hasParentModel&&!Number.isFinite(parentModelAngle))throw Error('Explicit native/reference parent model angle required');
  return hasParentModel?Math.fround(180-Math.fround(parentModelAngle)):0;
}

export function nativeParticleFollowAngle({parentAngle,previousIntegerAngle}){
  if(!Number.isFinite(parentAngle)||!Number.isInteger(previousIntegerAngle))throw Error('Native current float angle and previous rounded angle required');
  const angle=Math.fround(parentAngle),rounded=(angle<0?-Math.floor(-angle+.5):Math.floor(angle+.5))|0;
  return {angleDegrees:angle,integerAngle:rounded,deltaDegrees:(rounded-previousIntegerAngle)|0};
}

export function nativeParticleSpawnOffsetAtAngle(originalSpawnPointOffset,angleDegrees){
  if(!Array.isArray(originalSpawnPointOffset)||originalSpawnPointOffset.length!==3||!originalSpawnPointOffset.every(Number.isFinite)||!Number.isFinite(angleDegrees))throw Error('Finite original spawn offset and current angle required');
  const f=Math.fround,[x,y,z]=originalSpawnPointOffset.map(f),radians=f(f(angleDegrees)*f(.01745329238474369));
  const sin=f(Math.sin(radians)),cos=f(Math.cos(radians));
  return [f(cos*x+f(-sin*y)),f(sin*x+f(cos*y)),z];
}

export function nativeCharacterParentRelease(input){
  const {hasActor,effectiveFollowParent}=input??{};
  if(![hasActor,effectiveFollowParent].every(v=>typeof v==='boolean'))throw Error('Explicit Character parent existence and follow state required');
  let predicate=false;
  if(hasActor){
    const {uniqueProperty,health,baseField48,flag3ae,chargeFlag240,chargeType250,chargeAux258,
      invisibilityLevel,hideCharacterVisuals,viewRetainsDeadVisual}=input;
    if(![0,3,79,87].includes(uniqueProperty)||![health,baseField48,invisibilityLevel].every(Number.isInteger)||
      ![flag3ae,chargeFlag240,hideCharacterVisuals,viewRetainsDeadVisual].every(v=>typeof v==='boolean')||
      chargeFlag240&&!Number.isInteger(chargeType250)||chargeFlag240&&chargeType250===24&&!Number.isInteger(chargeAux258))
      throw Error('Complete six-roster native parent release context required');
    predicate=flag3ae||chargeFlag240&&chargeType250===24&&chargeAux258===23||invisibilityLevel===3||hideCharacterVisuals||
      health<=0&&!viewRetainsDeadVisual||baseField48<5;
  }
  return {parentPredicate:predicate,visibleAfterRelease:!effectiveFollowParent||!predicate,effectiveFollowParentAfter:false,parentAfter:null};
}

// One update only: the caller owns the per-lifetime latch and declares the
// reference scheduler/asset-ready context. No event is inferred from proximity.
export function nativeCharacterImmediatePlan(object,context,profile){
  const binding=profile?.players?.find(p=>p.playerIndex===object?.playerIndex&&p.brawlerId===object?.resourceId&&p.skinId===object?.skinOverride?.id);
  if(!binding||profile.recordingBinding?.teamPolicy!=='native-non-br')throw Error('Character is outside the proven Ball roster binding');
  const raw=object.raw;
  const gate=nativeCharacterImmediateEffectGate({...context,health:object.health,actorState:raw?.field_a8,rawFieldD0:raw?.field_d0});
  if(!gate.immediateEffectRequested)return {gate,requests:[]};
  const active=nativeCharacterActiveSkill({skills:object.state?.skills,characterOvercharged:raw.flag_346},profile.sourceProof.skillDataById);
  const sources=nativeCharacterImmediateSources({playerIndex:object.playerIndex,brawlerId:object.resourceId,skinId:object.skinOverride.id,
    skillDataId:active.skillDataId,characterOvercharged:raw.flag_346,alternateSkillEffect:active.alternateSkillEffect},profile.sourceProof);
  if(!sources.primary.name)return {gate,active,sources,requests:[]};
  const p=object.position,origin=nativeCharacterMuzzleOrigin({logicPosition:[p?.x,p?.y,p?.z],angleDegrees:object.attackAngle,
    attackStartEffectOffset:binding.attackStartEffectOffset},profile.originProof);
  if(!Number.isInteger(object.teamIndex))throw Error('Recorded native team required');
  const blue=object.teamIndex===profile.recordingBinding.viewTeam,requests=[];
  for(const role of ['primary','secondary']){
    const source=sources[role];if(!source.name)continue;
    const variants=profile.effectNameVariants?.[source.name],name=variants?.[blue?'blue':'red'],definition=profile.effects?.[name];
    if(!definition||definition.Loop!==false||definition['Use Forced Z']!==false||definition['Ignore Initial Angle']!==false||definition['Effect Space']!==0)
      throw Error('Unverified character compiled-effect definition');
    requests.push({objectId:object.objectId,resourceId:object.resourceId,playerIndex:object.playerIndex,sourceRole:role,sourceField:source.sourceField,
      sourceEffectName:source.name,effectName:name,blue,logicPosition:origin.logicPosition,initialCatchupMs:0,
      nativeInitialAngleDegrees:origin.initialAngleDegrees,initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,
      forceFollowParent:false,effectiveLoop:false,sourceSkinScaleApplied:false,
      requiresParentAngleReference:definition['Follow Parent Angle'],rotateOriginalSpawnOffset:definition['Angle To Spawn Offset'],
      onOwnerRemoved:'nativeCharacterParentRelease; retain last leaf position/angle, hide only when its native predicate requests',
      provenance:{nativeGateSourceAndMuzzleVerified:true,originalRenderClockRecovered:false,originalSeedRecovered:false,
        schedulerMode:'explicit caller context',anchor:'decoded current-snapshot endpoint plus native muzzle offset',
        parentAngle:definition['Follow Parent Angle']?'explicit model+1e4 reference required':'not followed'}});
  }
  return {gate,active,sources,requests};
}
