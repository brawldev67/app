// Current70.757 Rico SplitterShotBuddy pulses: native c088a4..c08a3c.
// Only the four observed exact inputs are added; other gadget paths stay unknown.
export function nativeRecordedRicoGadgetMainInputs(x,sourceSkills){
  const unavailable=reason=>({supported:false,reason});
  if(x?.resourceId!==16000004||x?.skinId!==29000026)return unavailable('outside-recorded-Rico-source');
  if(x.actorState!==3||x.hasFlags240!==false||x.flag240!==false||x.flag241!==false||x.flag2df!==false||x.characterOvercharged!==false||
      x.field394!==0||x.field424!==0||!Array.isArray(x.skills)||x.skills.length!==4||x.skills[2]!==null)
    return unavailable('outside-recorded-Rico-gadget-state');
  const matches=(skill,id,time,period,cooldown,flag26)=>skill?.skillDataId===id&&skill.field_10===time&&skill.field_14===period&&skill.field_18===cooldown&&
    skill.flag_21===false&&skill.flag_22===false&&skill.flag_26===flag26;
  if(!matches(x.skills[0],20000008,0,0,0,true)||!matches(x.skills[1],20000009,0,0,0,false)||!matches(x.skills[3],20000673,50,150,300,true))
    return unavailable('outside-recorded-Rico-gadget-skill-state');
  const gadget=sourceSkills?.[20000673];
  if(gadget?.name!=='TrickshotDudeGadgetSkillSplitterShotBuddy'||gadget.equipType!==5||gadget.behaviorType!==0||gadget.castingTime!==0||
      gadget.defaultSkin!==''||gadget.attackAnimationSpeed!==0||gadget.lowHealthSpeedupPercent!==0)
    return unavailable('Rico-gadget-source-mismatch');
  return {supported:true,renderAttackFlag:true,elapsedMs:0,durationMs:0,speedOverride:0};
}
