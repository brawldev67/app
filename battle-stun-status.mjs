import {nativeFullInvisible} from './battle-visibility.mjs';

// Rows of status_effects_skin.csv (70.820.1) with LoopedEffect=stunned
// and LoopedEffectRemoveType=end. Row 129 is Emz's Friendzoner wall stun.
const sources=new Set([110,111,112,113,114,115,116,117,118,119,120,121,122,
  124,125,126,127,128,129,130,177,256,277,332,387,401,452,501]);

export function stunStatus(row){
  return sources.has(row?.statusEffectIndex)&&Number.isInteger(row.field_00)&&row.field_00>=0&&typeof row.flag_10==='boolean';
}

// Original v70 Pvp_Base data: Type6/+301=false, no charge skill or SecondaryPet.
// f0dae0/f0dd54 initialize the type flags; f9f678 clears charge in the constructor.
const PVP_BASE_SOURCES=new Set([16000123,16000164,16000212,16000226,16000262,16000263,16000273,16000481]);

// CharacterView 876ef0 passes fa3d50 into the status manager as its suppress flag.
// For these original sources at current type6, status rendering may use the
// source constructor default when charge is absent. This display fallback does
// not recover wire state or arbitrary override/snapshot history; input stays
// missing and nativeFullInvisible without the fallback remains unknown.
// Explicit received flags win. A different resource with type6 is not a base.
export function stunOwnerVisible(object,model){
  const raw=object.characterFx?.renderState??object.characterFx?.raw??{},state=object.renderState??{};
  const characterType=state.characterType??raw.characterType;
  const base=characterType===6&&PVP_BASE_SOURCES.has(object.resourceId);
  const flag240=state.flag_240??raw.flag_240??(base?false:undefined);
  // Saves made before 2026-11-22 lack the projected flag_3ae. Every heist save that has it
  // (68 rounds, 11/22-23) received false for these safes, so old saves use that (provisional).
  const flag3ae=raw.flag_3ae??state.flag_3ae??(base?false:undefined);
  if(flag3ae!==false||nativeFullInvisible({...object.statusEffectState,
    flag240,field250:state.field_250??raw.field_250,field258:state.field_258??raw.field_258})!==false)return false;
  if(model?.animationContext?.uniqueProperty!==21)return true;
  // fa2bbc checks the FlyJump skill's remaining/total timer and flag_21.
  const skills=state.skills??object.characterFx?.state?.skills;
  if(!Array.isArray(skills))return false;
  return !skills.some(skill=>skill?.field_10>0&&
    (skill.skillDataId===20000232||skill.skillDataCandidates?.includes(20000232))&&
    skill.flag_21!==true&&(!Number.isInteger(skill.field_14)||skill.field_14>=skill.field_10));
}

// Initial-appearance LoopedEffect from status_effects_skin.csv (70.820.1).
// Cosmetic variants resolve to the default row of their exact Logic status.
const poison = new Set([21,139,141,143,144,145,146,147,148,153,162,163,315,316,317,318,319,366,390,392,393,396,508,510]);
export function characterLoopStatus(row) {
  if (!Number.isInteger(row?.field_00) || row.field_00 < 0 || typeof row.flag_10 !== 'boolean') return null;
  if (poison.has(row.statusEffectIndex)) return 'poisoned_001';
  if (stunStatus(row)) return 'stunned';
  return null;
}
export function observedCharacterStatusLoop(event) {
  return event.eventKind === 'character-status-loop' && Number.isInteger(event.statusInstance) &&
    characterLoopStatus({field_00:event.statusInstance, flag_10:true, statusEffectIndex:event.statusEffectIndex}) === event.effectName &&
    event.liveLifecycle === 'observed-status-until-end' && event.effectiveLoop === true;
}

export function observedStunLoop(event) {
  return event?.effectName === 'stunned' && observedCharacterStatusLoop(event);
}
