// FrogWizard's six Skill.DefaultSkin entries, assets 70.820.1 / libg 70.757.
// f79fcc falls back to Skill.DefaultSkin; 87fb08 selects the primary channel and
// 880494 selects charge loops. This does not resolve the decoder's current pointer.
export const FROG_WIZARD=16000111;
const OWNER=Object.freeze({brawlerId:FROG_WIZARD,skinId:29001883,attackStartEffectOffset:35,confName:'FrogWizardDefault'});
const PRIMARY=Object.freeze({20000726:'frogs_def_atk_muzzle',20000727:'frogs_def_atk_2_muzzle',
  20000728:'',20000729:'',20000730:'',20000731:'frogs_def_gadget_muzzle'});
const WEAPON_BY_PROJECTILE=Object.freeze({6002153:20000726,6002154:20000727});
const SUPERS=new Set([20000728,20000729,20000730]);
const candidateIds=skill=>Number.isInteger(skill?.skillDataId)?[skill.skillDataId]
  :Array.isArray(skill?.skillDataCandidates)?[...new Set(skill.skillDataCandidates)]:[];
const skillsOf=object=>object.renderState?.skills??object.characterFx?.state?.skills;

export function frogAttackOwner(resourceId,sources){
  return resourceId===FROG_WIZARD&&sources.assetVersion==='70.820.1'&&sources.nativeVersion==='70.757'?OWNER:null;
}

export function frogPrimarySource(skillId){
  if(skillId===null)return '';
  if(!Object.hasOwn(PRIMARY,skillId))throw Error('frog-skill-default-skin-unverified');
  return PRIMARY[skillId];
}

/** Display-only evidence for the two ambiguous normal weapons. Never rewrite skillDataId.
 * A retained projectile, another player, a gadget, or a gap cannot witness a shot. */
export function resolveObservedFrogWeapon({frame,previousFrame,object}={}){
  if(object?.resourceId!==FROG_WIZARD||object.kind!=='character'||object.renderState?.characterType!==0||
      !frame||!previousFrame||frame.complete!==true||previousFrame.complete!==true||
      frame.tick!==previousFrame.tick+1||frame.generation!==previousFrame.generation)return null;
  const raw=object.characterFx?.renderState??object.characterFx?.raw??object.renderState;
  if(![2,3].includes(raw?.field_a8)||!Number.isInteger(raw.field_d0)||raw.field_d0>=1)return null;
  const skills=skillsOf(object),active=Array.isArray(skills)?skills.find(skill=>skill&&skill.field_10>0):null;
  const ids=candidateIds(active);
  if(!ids.length||ids.some(id=>id!==20000726&&id!==20000727))return null;
  const gadget=frame.gadgetState?.find(row=>row.playerIndex===object.playerIndex);
  if(gadget?.active!==false||gadget.useActive===true)return null;
  const previousIds=new Set((previousFrame.objects??[]).map(row=>row.objectId));
  const shots=(frame.objects??[]).filter(row=>row.kind==='projectile'&&Object.hasOwn(WEAPON_BY_PROJECTILE,row.resourceId)&&
    row.playerIndex===object.playerIndex&&row.teamIndex===object.teamIndex&&Number.isInteger(row.objectId)&&
    !previousIds.has(row.objectId));
  if(shots.length!==1)return null;
  const shot=shots[0],skillDataId=WEAPON_BY_PROJECTILE[shot.resourceId];
  if(!ids.includes(skillDataId))return null;
  return {skillDataId,tick:frame.tick,projectileResourceId:shot.resourceId,projectileObjectIds:[shot.objectId],basis:'new-owner-projectile'};
}

export const isFrogChargeSkill=id=>SUPERS.has(id);
export const isDefaultFrogWizard=object=>object?.kind==='character'&&object.resourceId===FROG_WIZARD&&
  object.renderState?.characterType===0&&object.skinOverride?.id===OWNER.skinId;

/** 881994 starts the loop once; losing a resolved skill ID during the same charge
 * does not unregister it. Callers discard memo on gaps, owner changes and seeks. */
export function frogChargeLoop(object,previous=null){
  const state=object.renderState??{};
  if(!isDefaultFrogWizard(object)||!(object.health>0)||
      state.flag_240!==true||state.field_254!==2)return null;
  if(previous)return previous;
  // All candidates must be verified Charge / equip=2 SkillSkins with the same
  // loop. Do not narrow a mixed current-pointer candidate set by reference_08.
  const candidates=(Array.isArray(state.skills)?state.skills:[]).filter(skill=>{
    const ids=candidateIds(skill);return ids.length&&ids.every(id=>SUPERS.has(id));
  });
  if(candidates.length!==1)return null;
  const skill=candidates[0],characterHC=state.flag_346,skillHC=skill.flag_22;
  const overcharged=characterHC===true||skillHC===true?true
    :characterHC===false&&skillHC===false?false:null;
  if(overcharged===null)return null;
  return {name:overcharged?'frogs_def_oc_ulti_trail':'frogs_def_ulti_trail',
    skillCandidateIds:candidateIds(skill),overcharged,basis:'default-skin-charge-loop-invariant'};
}
