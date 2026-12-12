import {continuousAnimationReference} from './scene-animation-reference.mjs';

// v70.757 c0a9ec..c0aa38 requests PrimarySkillAnim for a positive field394
// and the declared WeaponSkill's HoldToBuildUpDamage pattern (17). The earlier
// model+244/+248 hold state is not received. This is an explicit source display
// reference, never a reconstruction of that main selection or device phase.
const source={
  geo:{source:'sc3d/angelo_geo.glb',sourceSha256:'2350bf545d98af1c09b250a4b92cfc515e7443af358e3b8d0d1e3affc5965845',sha256:'b20f20be0a1ffacd8c61279a20241fc743fe4ba2cbd216acfb8b87ab200264c4'},
  attack:{source:'sc3d/angelo_attack_loop.glb',sourceSha256:'7e043c9e623abc31a30e65f6b1778b4b8dc28f58d79fc59acfb9acf575a6dec2',sha256:'7e06e07790dd8f74eb7fa2e21f0d7e33879622d19b33d2d60e2b030e5bc5629d',csvName:'InsectManDefaultAttack',sourceColumn:'PrimarySkillAnim',startFrame:1,endFrame:17,speed:1,looping:true}
};
const matches=(actual,expected)=>actual&&Object.entries(expected).every(([key,value])=>actual[key]===value);
const knownGeneration=value=>Number.isSafeInteger(value)||typeof value==='string'&&value.length>0;

export function advanceAngeloHeldAttack({frame,object,model,selection,previous,assetVersion,animationReference,gadgetMain}){
  const state=object?.renderState,context=model?.animationContext,reference=animationReference;
  if(assetVersion!=='70.820.1'||object?.kind!=='character'||object.resourceId!==16000079||
      object.skinOverride?.id!==29000776||model?.skinId!==29000776||model.brawlerId!==16000079||
      model.confName!=='InsectManDefault'||context?.characterType!==0||context.uniqueProperty!==54||
      context.weaponSkillId!==20000245||context.hasSkillOverrides||state?.characterType!==0||
      object.heroForm||object.shadowClone||!(object.health>0)||object.bodyComplete===false||
      !matches(model.geo,source.geo)||!matches(model.clips?.attack,source.attack)||
      model.clips.attack.animation?.frameRate!==30||model.clips.attack.animation?.keyframeCount!==18||
      frame?.complete!==true||frame.preview===true||!reference||reference.complete!==true||reference.preview||
      !Number.isSafeInteger(reference.tick)||!Number.isFinite(reference.timeMs)||reference.timeMs<0||
      !knownGeneration(reference.generation)||frame.tick!==reference.tick||frame.timeMs!==reference.timeMs)return null;
  const continuous=previous?.active===true&&continuousAnimationReference(previous.observation,reference);
  const frozen=object.statusEffectState?.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
  if(frozen){
    if(!continuous||selection?.reason!=='native-stasis-keeps-prior-pose'||selection.role||
        selection.nativeId!=null||selection.nativeMainId!=null)return null;
    return {...previous,observation:reference,frozen:true};
  }
  if(object.statusEffectState?.stasis!==false||selection?.role!==null||selection.nativeId!=null||
      selection.nativeMainId!=null||selection.missingNativeLayer||
      selection.reason!=='active-overlay-outside-main-state'||gadgetMain||
      frame.gadgetState?.some(row=>row.playerIndex===object.playerIndex&&row.active===true)||
      state.field_a8!==1||state.flag_240!==false||state.flag_241!==false||
      !(state.flag_2df===false||state.hasFlags_240===false&&state.flag_2df!==true)||state.hasField_424!==false||
      !Number.isSafeInteger(state.field_394)||state.field_394<=0||typeof state.flag_346!=='boolean'||
      typeof object.isMoving!=='boolean'||!Array.isArray(state.skills)||!state.skills.length||
      state.skills.some(skill=>skill&&(!Number.isSafeInteger(skill.field_10)||skill.field_10>0||skill.flag_21!==false)))return null;
  const elapsedSeconds=continuous?previous.elapsedSeconds+(previous.frozen?0:(reference.timeMs-previous.observation.timeMs)/1000):0;
  return {active:true,observation:reference,elapsedSeconds,frozen:false,heldValue:state.field_394,
    referenceStartTick:continuous?previous.referenceStartTick:reference.tick};
}

export function angeloHeldAttackPayload(state){
  if(!state?.active)return null;
  return {kind:'observed-Angelo-held-primary-source',sourceRole:'attack',sourceColumn:'PrimarySkillAnim',
    sourceName:'InsectManDefaultAttack',declaredWeaponSkillId:20000245,receivedHoldValue:state.heldValue,
    elapsedSeconds:state.elapsedSeconds,referenceStartTick:state.referenceStartTick,observedTick:state.observation.tick,
    frozen:state.frozen,clockBasis:'first eligible received frame starts a display reference; consecutive received time deltas only',
    nativeSkillCurrentResolved:false,nativeMainResolved:false,nativeModelHoldRecovered:false,originalPhaseRecovered:false};
}
