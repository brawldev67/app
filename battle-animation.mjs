import {hasBoundOrdinarySourceFallback,animationReferenceObservation,continuousAnimationReference} from "./scene-animation-reference.mjs";
// Evidence: private/battle-assets-20261116/native/FINDINGS.md.
// This selects only the proven ordinary main-clip branches. It does not emulate
// the complete native layered Animator or claim recovery of the original phase.
import {nativeMortisChargeAnimationInputs,nativeCharacterField424Observation,advanceMortisMissingMain} from './scene-mortis-animation.mjs';
import {shellyDashState} from './scene-shelly-dash.mjs';
import {advanceFrogWizardForm,hasObservedCrabPowerLevel,resolveNativeLocomotionVariant,resolveNativePrimaryVariant,resolveTransformLocomotion,spectatorWeaponForAnimation} from './battle-animation-variants.mjs';
import {advanceObservedPrimaryRecoil,isInitialLuchador} from './battle-katana-animation.mjs';
import {advanceTrackerStance,trackerLocomotion} from './battle-tracker-stance.mjs';
import {prepareSkillAnimationManifest,selectSkillSkinAnimation,advanceObservedSkillWeapon,skillAnimationElapsed} from './battle-skill-animation.mjs';
import {selectLeaperAnimation,advanceLeaperAnimationClock,leaperClockPayload,leaperObservedHyperLatch} from './scene-leaper-animation.mjs';
import {selectSpecialPrimaryAnimation,advanceSpecialPrimaryClock,specialPrimaryClockPayload} from './scene-special-primary-animation.mjs';
import {selectCommonSuperAnimation,advanceCommonSuperClock,commonSuperClockPayload} from './scene-common-super-animation.mjs';
import {advanceOrdinaryPrimaryAnimation,ordinaryPrimaryAnimationPayload} from './scene-ordinary-primary-animation.mjs';
import {advanceEquivalentPrimaryAnimation,equivalentPrimaryAnimationPayload} from './scene-equivalent-primary-animation.mjs';
import {advanceSourcePrimaryRecoil,sourcePrimaryRecoilPayload,sourcePrimaryRecoilBaseRole} from './scene-observed-primary-recoil.mjs';
import {advanceChesterUltimateRecoil,chesterUltimateRecoilPayload} from './scene-chester-ultimate-recoil.mjs';
import {advanceMortisGadgetRecoil,mortisGadgetRecoilPayload} from './scene-mortis-gadget-recoil.mjs';
import {advanceAngeloHeldAttack,angeloHeldAttackPayload} from './scene-angelo-held-attack.mjs';
import {advanceSurgeStageVisibility,surgeStageVisibilityPayload} from './scene-surge-stage-visibility.mjs';
import {HOLD_MAIN_SKILLS} from './battle-hold-aim-skills.mjs';
import {transformPrimarySelection} from './battle-primary-transform.mjs';
const specialProperties = new Set([13, 21, 31, 53, 66, 77, 79, 81, 91]);
// v70.757 main slot while a received charge runs with equip 1 or 2 (mailbox 0475,
// private/charge-slot-matrix-0472). The selector ignores ChargeType (field_250): it reads the
// character's registered skills. WeaponSkill BehaviorType Charge -> 8 (attack helper); else an
// UltimateSkill of BehaviorType Charge -> 25 (26 with the hyper latch); else 28
// (SecondarySkillRecoilAnim2). Every 70.820.1 Hero has an UltimateSkill, so idle (1) never applies.
// Ids are characters.csv rows whose WeaponSkill/UltimateSkill row in skills.csv says Charge.
const CHARGE_WEAPON_HEROES = new Set([16000011, 16000075, 16000085, 16000094, 16000095]);
const CHARGE_ULTIMATE_HEROES = new Set([16000002, 16000010, 16000012, 16000015, 16000018, 16000038, 16000039, 16000043,
  16000045, 16000054, 16000058, 16000076, 16000078, 16000082, 16000084, 16000086, 16000090, 16000096, 16000104,
  16000105, 16000107, 16000111, 16000275, 16000375]);
function nativeChargeMainSlot(resourceId, state, skillData) {
  if (CHARGE_WEAPON_HEROES.has(resourceId)) return 8;
  if (CHARGE_ULTIMATE_HEROES.has(resourceId)) return (state.flag_347 ?? state.flag_346) ? 26 : 25;
  // The same flying body selected 25 while its Super was casting (Skill.flag_21, CastingTime 500).
  const castingSuper = state.skills.some(skill => skill?.flag_21 === true
    && resolveAnimationSkill(skill, state, skillData)?.asset.castingTime > 0
    && resolveAnimationSkill(skill, state, skillData)?.asset.equipType === 2);
  return castingSuper ? 25 : 28;
}
const unavailable = reason => ({role: null, reason});
const relevantFields = ['equipType', 'behaviorType', 'castingTime', 'defaultSkin', 'attackAnimationSpeed'];
// The 70.757 selector uses the equipped accessory's +3c latch and AnimationIndex.
// A default model binds the exact card/Accessory source to its installed clip.
export function observedGadgetBinding(frame, object, player, model, spectator) {
  const gadgetId = player?.equipment?.gadget?.id;
  const index = model.gadgetAnimationIndices?.[gadgetId];
  if (!Number.isInteger(index) || index < 1 || !spectator || object.skinOverride?.id !== model.skinId ||
      player?.brawlerId !== object.resourceId || object.heroForm || object.shadowClone ||
      player.skinId !== model.skinId || player.teamIndex !== object.teamIndex ||
      frame.complete !== true || frame.preview ||
      object.renderState?.characterType !== 0 || !(object.health > 0)) return null;
  const rows = frame.gadgetState?.filter(row => row.playerIndex === object.playerIndex);
  return rows?.length === 1 && typeof rows[0].active === 'boolean' ? {gadgetId,index,received:rows[0]} : null;
}
export function observedGadgetMain(gadget, model) {
  if (!gadget?.received.active) return null;
  const {gadgetId,index}=gadget;
  const role = index === 2 ? 'gadgetActive2' : 'gadgetActive', nativeId = index === 2 ? 32 : 30;
  return model.clips[role]?.nativeAnimationId === nativeId ?
    {role, nativeId, nativeMainId:nativeId, reason:'native-equipped-gadget-main', gadgetId} : null;
}
// c0b108, UniqueProperty 77 (Gladiator), attack states 2/3: the main is 8 when the weapon slot's SkillData
// (ffbb94 with hyper 0) is the WeaponSkill (CharacterData+0x328), else 1008. 1008 is the PrimarySkillAnim
// '_transform' clip that c06e00 registers (DamianDefaultAttack_transform, damian_attack03), played while the
// FirePunch SecondarySkill is in the slot. The +0x2a8 transform stage and an active gadget do not change it.
// The two Gladiator weapons have no OverchargedVersion, so the received ID is the hyper-0 SkillData.
function gladiatorPrimaryMain(state,model,context){
  const weapon=state.skills?.[0];
  const ids=weapon?(weapon.skillDataCandidates??(Number.isInteger(weapon.skillDataId)?[weapon.skillDataId]:[])):[];
  if(!ids.length||!Number.isInteger(context.weaponSkillId))return {supported:false,reason:'native-Gladiator-weapon-identity-unavailable'};
  const primary=ids.map(id=>id===context.weaponSkillId);
  if(!primary.every(value=>value===primary[0]))return {supported:false,reason:'candidate-weapon-identity-differs'};
  const evidence={skillCandidateIds:[...ids],effectiveSkillIds:[...new Set(ids)]};
  if(primary[0])return model.clips.attack?{supported:true,role:'attack',nativeId:8,nativeMainId:8,...evidence,reason:'native-Gladiator-weapon-main'}
    :{supported:false,reason:'native-Gladiator-attack-source-unavailable'};
  const role=model.animationVariantContext?.nativeIdToRole?.[1008],clip=model.clips?.[role];
  if(clip?.nativeAnimationId!==1008||clip.animationBaseRole!=='attack'||clip.sourceColumn!=='PrimarySkillAnim')
    return {supported:false,reason:'native-Gladiator-transform-source-unavailable'};
  return {supported:true,role,nativeId:8,nativeMainId:8,requestedNativeId:1008,sourceVariantIndex:1,...evidence,
    reason:'native-Gladiator-secondary-weapon-main'};
}
export function selectLocomotionAnimation(object,model,skillData) {
  const role=object.isMoving===true?'walk':'idle';
  const tracker=trackerLocomotion(object,model,role);
  if(tracker)return tracker.supported?tracker:unavailable(tracker.reason);
  if(!model.clips[role]&&model.clipVariants?.[role]?.length){
    const variant=resolveNativeLocomotionVariant(object,model,skillData,role);
    return variant.supported?variant:unavailable(variant.reason);
  }
  const transform=resolveTransformLocomotion(object,model,skillData,role);
  if(transform)return transform;
  return {role,nativeId:role==='walk'?2:1,nativeMainId:object.renderState?.field_a8===4?5:1,
    reason:role==='walk'?'observed-locomotion-layer':'native-idle-default'};
}
export function resolveAnimationSkill(skill, state, skillData) {
  const candidateIds = skill.skillDataCandidates ?? (Number.isInteger(skill.skillDataId) ? [skill.skillDataId] : []);
  if (!candidateIds.length) return null;
  const effectiveIds = candidateIds.map(id => {
    const asset = skillData?.[id];
    return asset?.overchargedVersionId && (skill.flag_22 || state.flag_346)
      && ([2, 3].includes(asset.equipType) || skill.flag_26) ? asset.overchargedVersionId : id;
  });
  const candidates = effectiveIds.map(id => skillData?.[id]);
  if (candidates.some(asset => !asset) || !candidates.every(asset => relevantFields.every(field => asset[field] === candidates[0][field]))) return null;
  return {asset: candidates[0], candidateIds: [...candidateIds], effectiveIds: [...new Set(effectiveIds)]};
}

export function selectNativeAnimation(object, model, skillData, spectator=false, gadgetMain=null) {
  // Main 8 at a transform stage plays the stage's attack clip (c0aedc), see battle-primary-transform.mjs.
  return transformPrimarySelection(selectNativeMain(object, model, skillData, spectator, gadgetMain), object, model, skillData);
}
function selectNativeMain(object, model, skillData, spectator, gadgetMain) {
  if(spectator)object=spectatorWeaponForAnimation(object,model,skillData);
  const state = object.renderState, context = model?.animationContext;
  if (!state || !context) return unavailable('native-context-unavailable');
  const sourceClone=state.characterType===31&&object.shadowClone?.owner===16000102
    &&context.uniqueProperty===(object.shadowClone.uniqueProperty??0);
  if ((state.characterType !== 0&&!sourceClone) || context.characterType !== 0) return unavailable('non-hero-selector');
  const commonSuper=gadgetMain?null:selectCommonSuperAnimation(object,model,skillData);
  if(commonSuper)return commonSuper;
  // In c07000..c0e000 the power level +358 reaches the main selection only at c0b2f8..c0b324, and only for
  // PowerLevelsType 2 (Crab). For PowerLevelsType 1 (Surge, the only such hero in 70.820.1) the level drives the
  // stage visibility (c08038..c080c0 -> c01d78) and the walk rate (c086a0..c086c8), not the selected main.
  const surgeLevel=object.resourceId===16000038&&model.brawlerId===16000038&&state.characterType===0&&
    Number.isInteger(state.field_358)&&state.field_358>=1&&state.field_358<=3;
  if (context.hasSkillOverrides || (state.field_358 > 0 && !hasObservedCrabPowerLevel(object,model) && !surgeLevel)) return unavailable('skill-overlay-or-transform-family');
  if (!Number.isInteger(state.field_a8) || !Array.isArray(state.skills)) return unavailable('native-state-unavailable');
  // c088c0..c088e8 tests field424 before pushback or the charge helpers. Keep
  // missing reception distinct from an observed reset; otherwise the generic
  // charge fallback can turn a rejected Mortis input into an unsupported attack.
  if(!sourceClone&&state.flag_240===true&&object.resourceId===16000011&&model.brawlerId===16000011&&
      [29000018,29000227].includes(object.skinOverride?.id)){
    const field424=nativeCharacterField424Observation({hasField424:state.hasField_424,field424:state.field_424});
    if(field424===null)return unavailable('native-Mortis-field424-unobserved');
    // The native request is 5 and its DeployAnim is empty. Keep that selection
    // separate from the source-layer fade reference supplied by observed history.
    if(field424>0)return {...unavailable('native-Mortis-field424-main-unavailable'),nativeMainId:5,field424Observation:field424};
  }
  // c09484..c0951c overrides the already selected locomotion/attack state
  // while Carl's Ww skill is active. Its authored hips and cart tracks spin.
  if(!sourceClone&&object.resourceId===16000025&&model.brawlerId===16000025){
    // fa3f10 accepts the casting flag only on a skill with positive CastingTime.
    const active=state.skills.find(skill=>skill&&(skill.field_10>0||
      skill.flag_21===true&&resolveAnimationSkill(skill,state,skillData)?.asset.castingTime>0));
    const source=active&&resolveAnimationSkill(active,state,skillData);
    if(source?.asset.behaviorType===8&&source.asset.equipType===2&&source.effectiveIds.every(id=>id===20000069)){
      const hc=state.flag_347??state.flag_346,role=hc?'superOvercharged':'super';
      if(typeof hc==='boolean'&&model.clips[role])
        return {role,nativeId:hc?26:25,nativeMainId:hc?26:25,reason:'native-active-whirlwind',
          skillCandidateIds:source.candidateIds,effectiveSkillIds:source.effectiveIds};
    }
  }
  if (state.flag_241) {
    if (model.clips.pushback) return {role: 'pushback', nativeId: 4, reason: 'native-pushback-branch'};
    // Main 4 is PushbackAnim. With an empty column (e.g. AttractorDefault), c0be24 case 4 finds no clip and starts
    // nothing; it only fades the previous attack-type main. The idle/walk loops stay, so the locomotion reference is drawn.
    return {role: null, nativeId: 4, reason: 'native-pushback-source-empty',
      presentation: 'locomotion reference; no clip is invented'};
  }
  const leaper=selectLeaperAnimation(object,model,skillData);
  if(leaper)return leaper;
  const specialPrimary=selectSpecialPrimaryAnimation(object,model,skillData);
  if(specialPrimary)return specialPrimary;
  const skillSkin=selectSkillSkinAnimation(object,model,skillData);
  if(skillSkin)return skillSkin;
  if(state.flag_240&&object.resourceId===16000011&&[29000018,29000227].includes(object.skinOverride?.id)){
    const charge=nativeMortisChargeAnimationInputs({resourceId:object.resourceId,skinId:object.skinOverride.id,playerIndex:object.playerIndex,
      actorState:state.field_a8,flag240:state.flag_240,flag241:state.flag_241,flag2df:state.flag_2df,characterOvercharged:sourceClone?state.flag_346??false:state.flag_346,
      field250:state.field_250,field254:state.field_254,field2e8Wire:state.field_2e8_wire,
      field424:sourceClone?0:nativeCharacterField424Observation({hasField424:state.hasField_424,field424:state.field_424}),skills:state.skills},skillData);
    if(charge.supported)return {role:'attack',nativeId:charge.mainAnimationId,reason:'native-Mortis-primary-charge',nativeChargeBranch:true,
      startCatchupMs:charge.elapsedMs,durationMs:charge.durationMs,speedOverride:charge.speedOverride,renderAttackFlag:charge.renderAttackFlag,
      nextWalkModel1e1:charge.model1e1,phase:'wire-consumer-catchup-on-main-transition; subsequent clock remains reference'};
  }
  if(!sourceClone&&state.flag_240&&object.resourceId===16000000&&model.skinId===29000000){
    const dash=shellyDashState(object,skillData);
    if(dash.known&&dash.charging&&!model.clips.superRecoil2)return {role:null,nativeId:28,nativeMainId:28,
      missingNativeLayer:true,reason:'native-Shelly-charge-layer28-source-empty',nativeElapsedMs:dash.elapsedMs,
      presentation:'continue existing base-pose reference; no authored dash clip is invented'};
  }
  const receivedDash=spectator&&state.flag_240===true&&state.flag_241===false&&state.flag_2df===false&&
    state.flag_346===false&&state.hasField_424===false&&object.skinOverride?.id===model.skinId&&object.resourceId===model.brawlerId;
  if(receivedDash&&model.skinId===29000968&&context.uniqueProperty===31&&state.field_250===4&&state.field_254===1&&
      state.field_a8===1&&Number.isInteger(state.field_2e8_wire)&&state.field_2e8_wire>=0&&state.field_2e8_wire<=255&&
      state.skills.every(s=>!s||s.field_10===0&&s.flag_21===false)){
    const primary=resolveAnimationSkill(state.skills[0]??{},state,skillData);
    if(primary?.effectiveIds.every(id=>id===20000271)&&primary.asset.behaviorType===2){
      const layer=resolveNativePrimaryVariant(model,primary,object);
      if(layer.supported)return {...layer,nativeMainId:layer.nativeId,nativeChargeBranch:true,reason:'native-samurai-dash',
        skillCandidateIds:primary.candidateIds,effectiveSkillIds:primary.effectiveIds,startCatchupMs:state.field_2e8_wire*50,
        durationMs:0,speedOverride:0,renderAttackFlag:false,nextWalkModel1e1:object.playerIndex===-1};
    }
  }
  const dancerDash=receivedDash&&model.skinId===29001291&&context.uniqueProperty===66&&state.field_250===5&&state.field_254===6;
  // Ordinary charge branch for every Hero. c07638 (0xc08ed0) compares actor+0x254 only with 6, and with 21
  // only for UniqueProperty 91/79 together with an equip-5 skill (c0b3ec), so a gadget charge (equip 21,
  // e.g. FutureGirlEscapeGadgetSkill) of any other Hero takes the same slot as equip 1 and 2.
  const chargeEquip=state.field_254===1||state.field_254===2||state.field_254===21&&![79,91].includes(context.uniqueProperty);
  const chargeSlot=!sourceClone&&state.flag_240===true&&state.flag_241!==true&&state.flag_2df!==true&&model.brawlerId===object.resourceId
    &&chargeEquip?nativeChargeMainSlot(object.resourceId,state,skillData):undefined;
  if(chargeSlot){
    const role=chargeSlot===8?'attack':chargeSlot===26?'superOvercharged':chargeSlot===25?'super':'superRecoil2';
    const evidence={reason:'native-charge-main-slot',chargeType:state.field_250,chargeEquip:state.field_254};
    if(chargeSlot===8&&model.clipVariants?.attack){
      const variant=resolveNativePrimaryVariant(model,resolveAnimationSkill(state.skills[0]??{},state,skillData),object);
      if(variant.supported)return {...variant,nativeMainId:variant.nativeId,...evidence};
    }
    if(model.clips[role])return {role,nativeId:chargeSlot,nativeMainId:chargeSlot,...evidence};
    if(chargeSlot===26&&model.clips.super)return {role:'super',nativeId:25,nativeMainId:25,...evidence};
    // Main 28 is SecondarySkillRecoilAnim2. With an empty column c0be24 finds no clip and starts nothing; it fades an
    // attack-type previous main (mask 0x55600ff38) and leaves the idle/walk loops, so the locomotion reference is drawn.
    if(chargeSlot===28)return {...unavailable('native-charge-layer28-source-empty'),chargeType:state.field_250,chargeEquip:state.field_254,
      sourceEmptyNativeMainId:28,presentation:'locomotion reference; no clip is invented'};
  }
  if (state.flag_240&&!dancerDash || state.flag_2df) return unavailable('charge-or-gadget-overlay');
  const skills = state.skills.filter(Boolean).map(skill => ({...skill, resolved: resolveAnimationSkill(skill, state, skillData)}));
  if (skills.some(skill => (skill.flag_21 || skill.field_10 > 0) && !skill.resolved)) return unavailable('skill-candidates-differ-or-unavailable');
  const casting = skills.find(skill => skill.flag_21 && skill.resolved?.asset.castingTime > 0);
  const active = skills.find(skill => skill.flag_21 || skill.field_10 > 0);
  if(dancerDash&&!active&&(state.field_a8===0||state.field_a8===1))
    return {role:'idle',nativeId:1,nativeMainId:1,reason:'native-dancer-dash-idle'};
  const specialAction=specialProperties.has(context.uniqueProperty)&&(active||![0,1,4].includes(state.field_a8));
  const primaryVariant=()=>resolveNativePrimaryVariant(model,resolveAnimationSkill(state.skills[0]??{},state,skillData),object);
  if (active?.resolved.asset.defaultSkin) return unavailable('skill-skin-override');
  const secondary = () => (state.flag_347 ?? state.flag_346) && model.clips.superOvercharged ? 'superOvercharged' : 'super';
  const skillEvidence = skill => skill?.resolved ? {skillCandidateIds: skill.resolved.candidateIds, effectiveSkillIds: skill.resolved.effectiveIds,
    candidateAnimationPredicatesAgree: true} : {};
  if (casting) {
    const equip = casting.resolved.asset.equipType;
    if (![1, 2, 3].includes(equip)) return unavailable('casting-overlay');
    const primaryBranches = casting.resolved.effectiveIds.map(id => equip === 1 || id === context.weaponSkillId);
    if (!primaryBranches.every(value => value === primaryBranches[0])) return unavailable('candidate-weapon-identity-differs');
    const primary = primaryBranches[0], role = primary ? 'attack' : secondary();
    if(primary&&model.clipVariants?.attack){const variant=primaryVariant();
      return variant.supported?{...variant,...skillEvidence(casting),reason:'native-casting-weapon-variant'}:unavailable(variant.reason);}
    if(specialAction)return unavailable('special-character-action');
    return {role, nativeId: primary ? 8 : role === 'superOvercharged' ? 26 : 25,
      ...skillEvidence(casting), reason: 'native-casting-skill'};
  }
  if ((state.field_a8 & ~1) === 2) {
    const ulti = state.hasFlags_240 ? state.flag_2de : false;
    if (typeof ulti !== 'boolean') return unavailable('ultimate-flag-unavailable');
    const role = ulti ? secondary() : 'attack';
    if(!ulti&&model.clipVariants?.attack){const variant=primaryVariant();
      return variant.supported?{...variant,...skillEvidence(active),reason:'native-active-weapon-variant'}:unavailable(variant.reason);}
    if(!ulti&&!sourceClone&&context.uniqueProperty===77&&object.resourceId===model.brawlerId){
      const gladiator=gladiatorPrimaryMain(state,model,context);
      return gladiator.supported?gladiator:unavailable(gladiator.reason);
    }
    if(specialAction){
      if(dancerDash&&ulti&&active?.resolved?.effectiveIds.every(id=>id===20000359)&&model.clips.super&&state.flag_347!==true)
        return {role:'super',nativeId:25,nativeMainId:25,...skillEvidence(active),reason:'native-dancer-active-super'};
      if(spectator&&!ulti&&isInitialLuchador(object,model)&&context.weaponSkillId===20000021&&state.skills[0]?.field_10>0
          &&active===skills[0]&&active.resolved.effectiveIds.every(id=>id===20000021))
        return {role:'attack',nativeId:8,nativeMainId:8,...skillEvidence(active),reason:'native-luchador-primary'};
      // Nori's slash and both ranged weapons enter the same primary layer.
      // The source tests their identity separately when requesting recoil.
      const noriPrimary=!ulti&&object.resourceId===16000107&&model.brawlerId===16000107&&model.skinId===29001640
        &&model.confName==='KatanaKidDefault'&&context.uniqueProperty===81&&model.clips.attack?.csvName==='KatanaKidAttack'
        &&state.skills[0]?.field_10>0&&active===skills[0]&&active.resolved.effectiveIds.every(id=>[20000640,20000641,20000642].includes(id));
      if(!noriPrimary)return unavailable('special-character-action');
      return {role:'attack',nativeId:8,nativeMainId:8,...skillEvidence(active),reason:'native-katana-kid-primary'};
    }
    return {role, nativeId: ulti ? role === 'superOvercharged' ? 26 : 25 : 8,
      ...skillEvidence(active), reason: 'native-active-state'};
  }
  // 77 (Gladiator, c0b108) and 81 (Katana Kid, c0b8ec recoil) are read only for attack states 2/3;
  // c07638 compares neither, so outside those states a weapon timer takes the ordinary path below.
  if(specialAction&&!([77,81].includes(context.uniqueProperty)&&[0,1,4].includes(state.field_a8)))
    return unavailable('special-character-action');
  // c0a9ec keeps the ordinary main pose for FishTank's pattern 15. A Berry
  // clone can already have primary time remaining one tick before attack state.
  const cloneWalk=sourceClone&&state.field_a8===1&&!(state.field_424>0)
    &&(context.uniqueProperty===14&&!active&&state.field_394>0
       ||[3,10,11,24,30,45,60].includes(context.uniqueProperty)&&active&&(!active.flag_21||context.uniqueProperty===3&&active.field_10===0)&&active.resolved.asset.castingTime===0
       &&active.resolved.effectiveIds.every(id=>id===context.weaponSkillId));
  if(cloneWalk)return selectLocomotionAnimation(object,model,skillData);
  // Outside states 2/3 the selector does not read the running skill timer (fa3f10) except for an equip-5
  // skill with SkillData+270 (c08c1c, requests walk), so a weapon or Super still counting down after the
  // attack state ended selects as if no skill were active (emulated c088a4..c08a3c: main 1).
  const timerOnly=active&&!(state.field_424>0)&&[0,1,4].includes(state.field_a8)&&
    skills.every(skill=>!(skill.flag_21||skill.field_10>0)||[1,2,3].includes(skill.resolved?.asset.equipType));
  if ((active && !timerOnly) || state.field_424 > 0) return unavailable('active-overlay-outside-main-state');
  if (state.field_394 > 0) {
    // c0a994 (gadget main) runs first; c0a9ec..c0aa38 then requests main 8 (PrimarySkillAnim) while the hold
    // counter +394 is at least 1 and the current weapon has AttackPattern 17/26 or UseHoldAim (HOLD_MAIN_SKILLS):
    // Nori's hold-to-charge stance, Angelo, Tracker. No skill IDs in the selection: a weapon swap during the hold
    // (Nori Ranged -> FullChargeRanged) does not restart the looping main.
    if (state.field_a8 === 1 && gadgetMain && !sourceClone && state.hasField_424===false) return gadgetMain;
    const weapon = resolveAnimationSkill(state.skills?.[0] ?? {}, state, skillData);
    if (model.clips.attack && weapon?.effectiveIds.length && weapon.effectiveIds.every(id => HOLD_MAIN_SKILLS.has(id)))
      return {role: 'attack', nativeId: 8, nativeMainId: 8, reason: 'native-held-weapon-main'};
    return unavailable('active-overlay-outside-main-state');
  }
  if (state.field_a8 === 4 && model.clips.deploy) return {role: 'deploy', nativeId: 5, reason: 'native-deploy'};
  if (![0, 1, 4].includes(state.field_a8)) return unavailable('native-state-not-supported');
  // c0a994..c0a9e8 is reached only after the earlier interrupt/main branches.
  if (state.field_a8 === 1 && gadgetMain && !sourceClone && state.hasField_424===false) return gadgetMain;
  return selectLocomotionAnimation(object,model,skillData);
}

// Crab's two power thresholds in characters.csv 70.820.1 are 5 and 24.
// The constructor initializes stage and progress to 0. A changed progress
// reaches fa1b5c/fa1b60; unchanged progress preserves the previous stage.
export class CrabAnimationPowerLevels {
  constructor(scope,manifest){
    this.spectator=scope.observerContext?.ownPlayerIndex===-1;
    this.enabled=manifest.assetVersion==='70.820.1'&&scope.roster.some(p=>p.brawlerId===16000083||p.skinId===29000919);
    // Older PC timelines identify their single recorded battle in the source envelope.
    this.scope=scope.generation??scope.source?.generation??scope.source?.recordingSha256;
    this.actors=new Map();
  }
  append(frame){
    if(!this.enabled)return;
    const generation=frame.generation??frame.source?.generation??this.scope;
    const complete=frame.complete===true&&!frame.preview&&Array.isArray(frame.objects)&&Number.isSafeInteger(frame.tick)&&generation!=null;
    const adjacent=complete&&this.tick===frame.tick-1&&generation===this.generation;
    const previous=this.actors,current=new Map();
    this.actors=current;this.tick=complete?frame.tick:undefined;this.generation=generation;
    if(!complete)return;
    for(const object of frame.objects){
      if(!Number.isSafeInteger(object.objectId))continue;
      const id=object.objectId;
      // An object with unresolved data cannot establish that this ID was absent.
      if(!Number.isInteger(object.resourceId)){current.set(id,null);continue;}
      if(object.kind!=='character'||object.resourceId!==16000083)continue;
      const prior=adjacent?previous.get(id):undefined,same=prior!=null;
      const created=adjacent&&!previous.has(id),raw=object.renderState,progress=raw?.field_35c;
      if(raw?.characterType!==0||!Number.isInteger(progress)||progress<0||progress>31){
        current.set(id,{same});continue;
      }
      const real=raw.field_358,was=created?0:prior?.progress;
      let grade;
      if(Number.isInteger(real)&&real>=0&&real<=2)grade=real;
      else if(real==null&&Number.isInteger(was)){
        grade=created?0:prior?.grade;
        if(progress!==was&&progress>=5)grade=progress>=24?2:1;
      }
      current.set(id,{progress,grade,same,derived:real==null&&grade!==undefined});
    }
  }
  continuous(object){
    return !this.enabled||this.generation==null||object.resourceId!==16000083||this.actors.get(object.objectId)?.same===true;
  }
  select(object,model,skills,gadgetMain=null){
    const actor=this.enabled&&object.resourceId===16000083?this.actors.get(object.objectId):null;
    if(!actor?.derived)return selectNativeAnimation(object,model,skills,this.spectator,gadgetMain);
    const observed={...object,renderState:{...object.renderState,field_358:actor.grade}};
    if(!hasObservedCrabPowerLevel(observed,model))return selectNativeAnimation(object,model,skills);
    return {...selectNativeAnimation(observed,model,skills),powerLevel:actor.grade,
      powerLevelSource:'native progress transition within a continuous actor lifetime'};
  }
}

export function applyNativeAnimations(timeline, manifest) {
  manifest=prepareSkillAnimationManifest(manifest);
  const roster = new Map(timeline.roster.map(row => [row.playerIndex, row])), history = new Map();
  const levels = new CrabAnimationPowerLevels(timeline,manifest);
  const counts = {roles: {}, unavailable: {}};
  let previousFrame=null;
  const frames = timeline.frames.map((frame,referenceFrameIndex) => {
    levels.append(frame);
    const objects=frame.objects?.map(object => {
    const player = roster.get(object.playerIndex), model = player && manifest.models[String(player.skinId)];
    if (!model?.animationContext || !object.renderState || object.kind !== 'character' || object.resourceId !== model.brawlerId) return object;
    const animationReference=animationReferenceObservation(frame,object,frame.generation??frame.source?.generation??timeline.generation??timeline.source?.generation,referenceFrameIndex);
    const prior=history.get(object.objectId);
    const previous=levels.continuous(object)&&continuousAnimationReference(prior?.animationReference,animationReference)?prior:undefined, hyperLatch = leaperObservedHyperLatch({frame,object,model,previous,
      assetVersion:manifest.assetVersion,generation:frame.generation??frame.source?.generation??timeline.generation??timeline.source?.generation});
    const frozen = object.statusEffectState?.stasis === true && object.statusEffectState.stasisUpdateAnimation === false;
    const generation=frame.generation??frame.source?.generation;
    const priorForm=previous?.tick===frame.tick-1&&previous?.generation===generation&&frame.complete!==false?previous.frogForm:null;
    const frogForm=advanceFrogWizardForm(object,priorForm,frame.timeMs);
    const trackerPrior=previous?.tick===frame.tick-1&&previous?.generation===generation&&frame.complete!==false?previous.trackerStance:null;
    const trackerStance=advanceTrackerStance(object,model,trackerPrior,frame.timeMs);
    const skillWeapon=advanceObservedSkillWeapon({frame,previousFrame,object,previous:previous?.skillWeapon,spectator:levels.spectator});
    const observed={...object,renderState:{...object.renderState,flag_347:hyperLatch},...(frogForm?{frogWizardFormClock:frogForm}:{}),...(trackerStance?{trackerStanceClock:trackerStance}:{}),...(skillWeapon?{skillAnimationWeaponEvidence:skillWeapon}:{})};
    const gadgetMain=observedGadgetMain(observedGadgetBinding(frame,object,player,model,levels.spectator),model);
    let selection = frozen ? previous ? {...previous.selection, reason: 'native-stasis-keeps-prior-pose'} : unavailable('stasis-no-prior-pose')
      : levels.select(observed,model,manifest.animationSkills,gadgetMain);
    if((frogForm||trackerStance)&&!frozen&&!model.clips[selection.role]){
      const base=selectLocomotionAnimation(observed,model,manifest.animationSkills);
      if(base.role)selection={...base,basicSourceClipReference:true,nativeSelectorUnavailable:selection.reason};
    }
    const mortisMain5=advanceMortisMissingMain({frame,object:observed,model,selection,previous:previous?.mortisMain5,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation});
    const leaperClock=advanceLeaperAnimationClock({frame,object:observed,model,selection,previous:previous?.leaperClock,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation});
    if(selection.leaperNativeMain&&!leaperClock?.active)selection=unavailable('native-Leaper-clock-context-unobserved');
    const specialPrimaryClock=advanceSpecialPrimaryClock({frame,object:observed,model,selection,previous:previous?.specialPrimaryClock,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation});
    if(selection.specialPrimarySource&&!specialPrimaryClock?.active)selection=unavailable('special-primary-observation-unavailable');
    const commonSuperClock=advanceCommonSuperClock({frame,object:observed,model,selection,previous:previous?.commonSuperClock,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation});
    if(selection.commonSuperSource&&!commonSuperClock?.active)selection=unavailable('common-super-observation-unavailable');
    const sourceRecoil=advanceSourcePrimaryRecoil({frame,object:observed,model,previous:previous?.sourceRecoil,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation,
      spectator:levels.spectator,skillData:manifest.animationSkills,gadgetMain});
    const sourceRecoilPayload=sourcePrimaryRecoilPayload(sourceRecoil);
    const ordinaryPrimary=advanceOrdinaryPrimaryAnimation({frame,object:observed,model,selection,previous:previous?.ordinaryPrimary,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation,spectator:levels.spectator,skillData:manifest.animationSkills,gadgetMain});
    const ordinaryPrimaryPayload=ordinaryPrimaryAnimationPayload(ordinaryPrimary);
    const equivalentPrimary=advanceEquivalentPrimaryAnimation({frame,object:observed,model,selection,previous:previous?.equivalentPrimary,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation,spectator:levels.spectator,skillData:manifest.animationSkills,gadgetMain});
    const equivalentPrimaryPayload=equivalentPrimaryAnimationPayload(equivalentPrimary);
    const sourceSecondary=advanceChesterUltimateRecoil({frame,object:observed,model,primaryBefore:previous?.sourceRecoil,primaryAfter:sourceRecoil,
      previous:previous?.sourceSecondary,assetVersion:manifest.assetVersion,skillData:manifest.animationSkills,gadgetMain});
    const sourceSecondaryPayload=chesterUltimateRecoilPayload(sourceSecondary);
    const mortisGadget=advanceMortisGadgetRecoil({frame,object:observed,model,previous:previous?.mortisGadget,assetVersion:manifest.assetVersion,
      generation:frame.generation??frame.source?.generation??timeline.generation??timeline.source?.generation,spectator:levels.spectator,skillData:manifest.animationSkills,gadgetMain,mortisMain5});
    const mortisGadgetPayload=mortisGadgetRecoilPayload(mortisGadget);
    const angeloHeld=advanceAngeloHeldAttack({frame,object:observed,model,selection,previous:previous?.angeloHeld,
      assetVersion:manifest.assetVersion,animationReference,gadgetMain});
    const angeloHeldPayload=angeloHeldAttackPayload(angeloHeld);
    const surgeVisibility=advanceSurgeStageVisibility({frame,object:observed,model,previous:previous?.surgeVisibility,
      assetVersion:manifest.assetVersion,generation:generation??timeline.generation??timeline.source?.generation});
    const priorRecoil=previous?.tick===frame.tick-1&&previous?.generation===generation&&frame.complete!==false?previous.recoil:null;
    const recoil=advanceObservedPrimaryRecoil(object,model,selection,priorRecoil,frame.timeMs,timeline.observerContext?.ownPlayerIndex===-1,frame.complete!==false&&!frame.preview);
    // A known form can provide its source Idle/Walk without resolving an
    // ambiguous skill. Preserve the native selection and label this separately.
    const selectedRole = selection.role && model.clips[selection.role] ? selection.role : null;
    const sourcePrimaryRole=commonSuperClock?.active?selection.sourceRole:specialPrimaryClock?.active?selection.sourceRole:angeloHeld?.active?'attack':null;
    const presentationIdentity = [object.objectId, object.resourceId, object.playerIndex, object.teamIndex, object.skinOverride?.id].join(':');
    const presentationGeneration = generation ?? timeline.generation ?? timeline.source?.generation;
    const heldPresentation = frozen && previous?.presentationBase && previous.presentationComplete === true &&
      frame.complete === true && frame.preview !== true && Number.isInteger(frame.tick) &&
      previous.presentationTick === frame.tick - 1 && presentationGeneration != null &&
      previous.presentationGeneration === presentationGeneration && previous.presentationIdentity === presentationIdentity &&
      Number.isFinite(frame.timeMs) && Number.isFinite(previous.timeMs) && frame.timeMs >= previous.timeMs &&
      model.clips[previous.role];
    let role = mortisMain5?.active ? mortisMain5.displayRole : heldPresentation ? previous.role : sourcePrimaryRole ?? selectedRole;
    let presentationBase = heldPresentation ? previous.presentationBase : null;
    const presentationUnavailable = heldPresentation ? previous.presentationUnavailable : selection.reason;
    if (!role && !frozen && !selection.missingNativeLayer &&
        (model.clipVariants?.idle?.length || model.clipVariants?.walk?.length ||
          hasBoundOrdinarySourceFallback(observed,model,selection,manifest.assetVersion) ||
          (sourceRecoil?.layer && object.resourceId===16000063 && selection.reason==='skill-candidates-differ-or-unavailable'))) {
      const base = selectLocomotionAnimation(observed, model, manifest.animationSkills);
      if (base.role && model.clips[base.role]) {role = base.role; presentationBase = base;}
    }
    const recoilBaseRole=sourcePrimaryRecoilBaseRole(sourceRecoil);
    if(!role&&!frozen&&!selection.missingNativeLayer&&recoilBaseRole&&model.clips[recoilBaseRole]){
      role=recoilBaseRole;presentationBase={role:recoilBaseRole};
    }
    if (!selectedRole) counts.unavailable[selection.reason] = (counts.unavailable[selection.reason] ?? 0) + 1;
    if (role) counts.roles[role] = (counts.roles[role] ?? 0) + 1;
    const same = selection.nativeChargeBranch?previous?.role===role&&(previous?.selection.nativeMainId??previous?.selection.nativeId)===selection.nativeId:
      previous?.role === role && JSON.stringify(previous?.selection.effectiveSkillIds) === JSON.stringify(selection.effectiveSkillIds);
    const elapsed = angeloHeld?.active?angeloHeld.elapsedSeconds:selection.commonSuperSource?(commonSuperClock?.active?commonSuperClock.elapsedSeconds:0):selection.specialPrimarySource?(specialPrimaryClock?.active?specialPrimaryClock.elapsedSeconds:0):selection.leaperNativeMain?(leaperClock?.active?leaperClock.elapsedSeconds:0):
      skillAnimationElapsed(selection,previous,frame,frozen) ?? (same ? previous.elapsed + (previous.frozen ? 0 : Math.max(0, frame.timeMs - previous.timeMs) / 1000) : selection.nativeChargeBranch?selection.startCatchupMs/1000:0);
    const delta = previous ? (previous.frozen ? 0 : Math.max(0, frame.timeMs - previous.timeMs) / 1000) : 0;
    const walking = frozen && previous ? previous.walking : object.isMoving === true && !object.renderState.flag_240 && !object.renderState.flag_241 &&
      !(selection.leaperNativeMain&&selection.nextWalkModel1e1===false);
    const walkElapsed = walking && previous?.walking ? previous.walkElapsed + delta : 0;
    const displayElapsed=role==='walk'&&(specialPrimaryClock?.continueWalk||commonSuperClock?.continueWalk||ordinaryPrimary?.mainKnown||equivalentPrimary?.mainKnown)?walkElapsed:elapsed;
    const idleElapsed = (previous?.idleElapsed ?? 0) + delta;
    const heading = frozen && previous ? previous.heading : object.moveHeadingRadians;
    history.set(object.objectId, {animationReference,role, selection, elapsed:displayElapsed, timeMs: frame.timeMs, hyperLatch, frozen, heading, walking, walkElapsed, idleElapsed,
      ...(mortisMain5?{mortisMain5}:{}),...(leaperClock?{leaperClock}:{}),...(specialPrimaryClock?{specialPrimaryClock}:{}),...(commonSuperClock?{commonSuperClock}:{}),...(sourceRecoil?{sourceRecoil}:{}),...(ordinaryPrimary?{ordinaryPrimary}:{}),...(equivalentPrimary?{equivalentPrimary}:{}),...(sourceSecondary?{sourceSecondary}:{}),...(angeloHeld?{angeloHeld}:{}),...(mortisGadget?{mortisGadget}:{}),...(surgeVisibility?{surgeVisibility}:{}),
      ...(presentationBase ? {presentationBase, presentationUnavailable, presentationIdentity, presentationGeneration,
        presentationTick: frame.tick, presentationComplete: frame.complete === true && frame.preview !== true} : {}),
      ...(selection.skillSkinAnimation||skillWeapon?{skillWeapon,tick:frame.tick,generation,skillAnimationComplete:frame.complete!==false}:{}),
      ...(frogForm?{frogForm,tick:frame.tick,generation}:{}),...(trackerStance&&frame.complete!==false?{trackerStance,tick:frame.tick,generation}:{}),...(recoil?{recoil,tick:frame.tick,generation}:{})});
    return {...object, animationRole: role, animationElapsedSeconds: role ? displayElapsed : undefined, animationClockFrozen: frozen,
      ...(mortisMain5?.active?{mortisMissingMain:mortisMain5}:{}),...(leaperClock?.active?{leaperMainClock:leaperClockPayload(leaperClock)}:{}),
      ...(specialPrimaryClock?.active?{specialPrimarySourceClock:specialPrimaryClockPayload(specialPrimaryClock)}:{}),
      ...(commonSuperClock?.active?{commonSuperSourceClock:commonSuperClockPayload(commonSuperClock)}:{}),
      ...(sourceRecoilPayload?{sourcePrimaryRecoil:sourceRecoilPayload}:{}),
      ...(ordinaryPrimaryPayload?{ordinaryPrimarySourceClock:ordinaryPrimaryPayload}:{}),
      ...(equivalentPrimaryPayload?{equivalentPrimarySourceClock:equivalentPrimaryPayload}:{}),
      ...(sourceSecondaryPayload?{sourceSecondaryRecoil:sourceSecondaryPayload}:{}),
      ...(angeloHeldPayload?{angeloHeldAttackSource:angeloHeldPayload}:{}),
      ...(mortisGadgetPayload?{sourceMortisGadgetRecoil:mortisGadgetPayload}:{}),
      ...(surgeVisibility||Object.hasOwn(object,'surgeSourceVisibility')?{surgeSourceVisibility:surgeStageVisibilityPayload(surgeVisibility)}:{}),
      ...(recoil?.mainActive||recoil?.mainLayer?{luchadorAttackLayer:recoil.mainLayer}:{}),
      ...(recoil&&Object.keys(recoil.layers).length?{[object.resourceId===16000107?'noriRecoil':'primaryVariantRecoil']:recoil.layers}:{}),
      ...(trackerStance?{trackerStanceClock:trackerStance}:{}),
      ...(frogForm?.layer?{frogWizardExit:{stage:frogForm.stage,pending:frogForm.pending,layer:frogForm.layer}}:{}),
      ...(role ? {locomotionRole: walking ? 'walk' : 'idle', locomotionElapsedSeconds: walkElapsed, idleElapsedSeconds: idleElapsed,
        locomotionWeight: walking ? 1 : 0, locomotionWeightBasis: 'observed-moving-full-weight-reference'} : {}),
      animationEvidence: {...selection, phase: 'observed-transition-not-original-phase', nativeBlendingReproduced: false,
        ...(mortisMain5?.active?{mortisMain5Reference:true}:{}),
        ...(angeloHeldPayload?{basicSourceClipReference:true,nativeSelectorUnavailable:selection.reason,heldAttackSourceReference:true}:{}),
        ...(presentationBase ? {basicSourceClipReference: true, nativeSelectorUnavailable: presentationUnavailable,
          ...(presentationBase.animationBaseRole ? {animationBaseRole: presentationBase.animationBaseRole,
            sourceVariantIndex: presentationBase.sourceVariantIndex, locomotionNativeId: presentationBase.nativeId,
            ...(presentationBase.pendingTransformNativeId ? {pendingTransformNativeId: presentationBase.pendingTransformNativeId,
              pendingForm: presentationBase.pendingForm} : {})} : {})} : {})},
      ...(Number.isFinite(heading) ? {headingRadians: heading, headingEvidence: 'native-base-facing-without-turn-smoothing'} : {})};
    });
    previousFrame=frame.complete===false?null:frame;
    return {...frame,objects};
  });
  return {...timeline, frames, animationSelection: {...counts, originalPhaseRecovered: false, nativeBlendingReproduced: false}};
}
