const sources=new Map([
  [20000492,{name:'ShotgungirlGadgetSkillReload',effectName:'gadget_max_dash'}],
  [20000493,{name:'ShotgungirlGadgetSkillReloadBuddy',effectName:'shelly_def_buddy_gadget_dash'}],
]);

// v70 fa2d58 selects Charge/Equip5 for actor254=21 (f7a188). The four
// observed Buddy pulses are586..592,939..945,1598..1604,2066..2072.
export function shellyDashState(object,skillData){
  if(object?.resourceId!==16000000||object.kind!=='character')return {applicable:false};
  const raw=object.renderState??object.raw;
  if(typeof raw?.flag_240!=='boolean')return {applicable:true,known:false,reason:'charge-state-unavailable'};
  if(!raw.flag_240)return {applicable:true,known:true,charging:false};
  if(raw.characterType!==0||raw.field_a8!==1||raw.flag_241!==false||raw.flag_2df!==false
      ||raw.field_250!==4||raw.field_254!==21||!Number.isInteger(raw.field_2e8_wire))
    return {applicable:true,known:false,reason:'outside-Shelly-bonus-charge-branch'};
  const skills=object.renderState?.skills??object.state?.skills??raw.skills;
  if(!Array.isArray(skills))return {applicable:true,known:false,reason:'charge-skills-unavailable'};
  for(const skill of skills){
    if(!skill)continue;
    const ids=skill.skillDataCandidates??(Number.isInteger(skill.skillDataId)?[skill.skillDataId]:[]);
    const records=ids.map(id=>skillData?.[id]);
    if(!ids.length||records.some(value=>!value))return {applicable:true,known:false,reason:'charge-skill-source-unavailable'};
    const matches=records.map(value=>value.behaviorType===2&&value.equipType===5);
    if(matches.some(value=>value!==matches[0]))return {applicable:true,known:false,reason:'charge-skill-candidates-differ'};
    if(!matches[0])continue;
    const effects=ids.map(id=>sources.get(id));
    if(effects.some((value,index)=>!value||value.name!==records[index].name||records[index].defaultSkin
        ||records[index].overchargedVersionId)||effects.some(value=>value.effectName!==effects[0].effectName))
      return {applicable:true,known:false,reason:'outside-Shelly-dash-source'};
    return {applicable:true,known:true,charging:true,skillIds:[...ids],effectName:effects[0].effectName,
      elapsedMs:raw.field_2e8_wire*50,nativeMainId:28};
  }
  return {applicable:true,known:false,reason:'bonus-charge-skill-not-found'};
}
