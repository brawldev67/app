// Native 70.757 87fb08 -> 88043c/f79f84 or 8802dc/f79f8c; assets 70.820.1.
// Explicit BoxBuddy only. Hidden flag348/alternate do not change either HC group.
// The HC source is authored empty; an unknown HC state cannot choose the normal FX.
const CHESTER=16000063,SKIN=29000595,BOX_BUDDY=20000198;

export function chesterBoxBuddyPrimarySource(object,skillId,overcharged,sources){
  const state=object?.renderState,skills=state?.skills,slot=skills?.[3];
  if(skillId!==BOX_BUDDY||object?.kind!=='character'||object.resourceId!==CHESTER||
      object.skinOverride?.id!==SKIN||object.heroForm||object.shadowClone||state?.characterType!==0||
      typeof state.flag_346!=='boolean'||state.flag_346!==overcharged||!Array.isArray(skills)||
      slot?.skillDataId!==BOX_BUDDY||!(slot.field_10>0)||skills.find(s=>s?.field_10>0)!==slot||
      slot.skillDataCandidates!=null&&(!Array.isArray(slot.skillDataCandidates)||
        slot.skillDataCandidates.length!==1||slot.skillDataCandidates[0]!==BOX_BUDDY))return null;
  const owner=sources?.owners?.[CHESTER],skill=sources?.skillDataById?.[BOX_BUDDY];
  if(sources?.assetVersion!=='70.820.1'||sources.nativeVersion!=='70.757'||
      owner?.brawlerId!==CHESTER||owner.skinId!==SKIN||owner.confName!=='JesterDefault'||
      owner.uniqueProperty!==11||owner.attackStartEffectOffset!==50||
      skill?.name!=='JesterGadgetSkillBoxBuddy'||skill.equipType!==5||skill.behaviorType!==0||
      skill.castingTime!==0||skill.defaultSkin!==''||skill.attackAnimationSpeed!==100||
      skill.overchargedVersionId!==null)throw Error('chester-boxbuddy-source-binding-unavailable');
  return overcharged?'':'chester_def_atk';
}
