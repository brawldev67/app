import {nativeCharacterAnimationFade,nativeCharacterAnimationStep,nativeNewCharacterAnimationLayer} from './scene-character-animation.mjs';

// FrogWizard's type-53 view copies component+30 into +58. Its only transform
// layer is stage three's 3037: 57 source frames, authored range 0..32 at 30 fps.
const frogStage=value=>Number.isInteger(value)&&value>=0&&value<=3;
const frogExitSource={animation:{keyframeCount:57,frameRate:30},csv:{StartFrame:0,EndFrame:32,FadingTimeMs:1,Looping:'false'}};
const newFrogExit=()=>nativeCharacterAnimationFade(nativeNewCharacterAnimationLayer(frogExitSource),'in',-1);
function advanceFrogExit(layer,deltaMs){
  if(!layer||deltaMs<=0)return layer;
  // The full non-looping layer plus its fade is shorter than 1.1 seconds.
  let remaining=Math.min(deltaMs,1100)/1000;
  while(remaining>0&&layer){
    const step=Math.min(remaining,1/60);
    layer=nativeCharacterAnimationStep(layer,step);
    if(layer.fadeTo===0&&layer.weight===0)layer=null;
    remaining-=step;
  }
  return layer;
}
const frogExitHolding=layer=>layer?.fadeTo>0&&layer.frame<layer.endFrame;
export function advanceFrogWizardForm(object,prior,timeMs){
  const requested=object?.renderState?.frogWizardForm;
  if(object?.resourceId!==16000111||object.renderState?.characterType!==0||!frogStage(requested)||!Number.isFinite(timeMs))return null;
  const frozen=object.statusEffectState?.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
  if(!prior||timeMs<prior.timeMs)return {stage:requested,pending:null,layer:null,timeMs,frozen};
  if(frozen)return {...prior,timeMs,frozen};
  let {stage,pending}=prior,layer=advanceFrogExit(prior.layer,prior.frozen?0:timeMs-prior.timeMs);
  if(pending!==null){
    if(requested===stage)pending=null;
    else if(requested===pending&&frogExitHolding(layer))return {stage,pending,layer,timeMs,frozen};
    else {stage=pending;pending=null;}
  }
  if(requested!==stage){
    // c07f38 uses the old stage for TransformAnimOnExit. c064b8 changes
    // only Idle/Walk/Reload, so 3037 keeps playing if the target changes.
    if(stage===3){pending=requested;layer=newFrogExit();}
    else stage=requested;
  }
  return {stage,pending,layer,timeMs,frozen};
}

export function frogWizardPresentationObject(frame,object){
  const exit=object?.frogWizardExit;
  if(!exit||object.resourceId!==16000111)return object;
  const elapsed=object.animationClockFrozen?0:Math.max(0,(frame.presentationTimeMs??frame.timeMs)-frame.timeMs);
  const layer=advanceFrogExit(exit.layer,elapsed);
  const scope={...exit,layer};
  if(exit.pending===null||frogExitHolding(layer))return {...object,frogWizardExit:scope};
  scope.stage=exit.pending;scope.pending=null;
  const base=object.animationEvidence?.animationBaseRole;
  if(base!=='idle'&&base!=='walk')return {...object,frogWizardExit:scope};
  const untilEnd=(exit.layer.endFrame-exit.layer.frame)*1000/(exit.layer.fps*exit.layer.speed);
  const nativeId=(base==='idle'?1:2)+1000*scope.stage;
  return {...object,frogWizardExit:scope,animationRole:base+'Variant'+scope.stage,
    animationElapsedSeconds:Math.max(0,elapsed-untilEnd)/1000,
    animationEvidence:{...object.animationEvidence,sourceVariantIndex:scope.stage,nativeId,transformIndex:scope.stage,
      pendingTransformNativeId:undefined,pendingForm:undefined}};
}

// A skill slot other than the weapon that is received as several candidates plus tag 1f5
// (Sirius's Super: ShadowdemonUltiCommand <-> ShadowdemonUltiSummon) is the tag 1f5 skill.
// ffbaf8..ffbb7c copies tag 1f5 (+08) to the current pointer (+00) whenever +20 is clear.
// The vision skill constructor ffb88c clears +20, and a scan of every byte store to +20 in
// code that reaches the skill array finds one setter, c35408 in the local input handler
// c35270, and it writes the weapon slot (fa2f58 returns skill[0]); c4215c clears it. So on
// a spectator stream +20 of every other slot is always clear and +00 equals tag 1f5.
function receivedSkillPointer(slot) {
  const choices=slot?.skillDataCandidates,id=slot?.reference_08?.id;
  if(!Array.isArray(choices)||!choices.includes(id))return slot;
  if(slot.flag_20!==undefined&&slot.flag_20!==false)return slot;
  const received={...slot,skillDataId:id};
  delete received.skillDataCandidates;
  return received;
}

// Every Hero: a weapon with SecondarySkill rows (Nori's slash/throws, Star Nova's
// transformed slash, Kenji, Mina) is received as several candidates plus tag 1f5.
export function spectatorWeaponForAnimation(object,model,skillData) {
  const state=object?.renderState;
  if(!Array.isArray(state?.skills))return object;
  const slots=state.skills.map((slot,index)=>index===0?slot:receivedSkillPointer(slot));
  if(slots.some((slot,index)=>slot!==state.skills[index]))object={...object,renderState:{...state,skills:slots}};
  if(!model||model.brawlerId!==object?.resourceId||
      object.skinOverride?.id!==model.skinId||state?.characterType!==0||typeof state.flag_346!=='boolean'||
      model.animationContext?.hasSkillOverrides)return object;
  const weapon=slots[0],choices=weapon?.skillDataCandidates,id=weapon?.reference_08?.id;
  if((weapon?.flag_20!==undefined&&weapon.flag_20!==false)||!Array.isArray(choices)||!choices.includes(id))return object;
  // Weapons with a Skill.DefaultSkin (Lumi, FrogWizard) keep their own skill-skin selectors.
  if(choices.some(key=>skillData?.[key]?.defaultSkin))return object;
  // ffbaf8..ffbb7c copies tag 1f5 to the effective pointer while +20 is clear.
  // c35390..c35408 sets the prediction lock for a local type-12 skill change.
  for(const slot of slots)if(slot){
    const ids=slot.skillDataCandidates??[slot.skillDataId];
    if(typeof slot.flag_22!=='boolean'||!Array.isArray(ids)||!ids.length)return object;
    for(const key of ids){
      const base=skillData?.[key];
      if(!base||base.behaviorType===12)return object;
      if((state.flag_346||slot.flag_22)&&base.overchargedVersionId!==null){
        const over=skillData[base.overchargedVersionId];
        if(!over||over.behaviorType===12)return object;
      }
    }
  }
  const received={...weapon,skillDataId:id};
  delete received.skillDataCandidates;
  return {...object,renderState:{...state,skills:[received,...slots.slice(1)]}};
}
export {receivedSkillPointer};

// v70 registration: c06994/c06e00..6f20; primary list c06f74..71d8.
// This resolves a registered source only after the observed SkillData candidates
// agree. It does not infer a transform state or choose an unknown first clip.
export function hasObservedCrabPowerLevel(object,model){
  const state=object?.renderState,context=model?.animationContext;
  if(object?.resourceId!==16000083||model?.brawlerId!==16000083||model.skinId!==29000919||
      model.confName!=='CrabDefault'||context?.uniqueProperty!==0||state?.characterType!==0)return false;
  // PowerLevelsType 2 supplies the attack slot in the ordinary view. The
  // default Crab skills have no transform behaviour, transform clip or mount.
  return Number.isInteger(state.field_358)&&state.field_358>=0&&state.field_358<=2&&
    (state.field_39c??0)===0&&state.flag_346===false;
}

export function resolveNativePrimaryVariant(model,resolved,object){
  const binding=model?.animationVariantContext,unique=model?.animationContext?.uniqueProperty;
  const unavailable=reason=>({supported:false,reason});
  const levelAttack=hasObservedCrabPowerLevel(object,model);
  if(binding?.format!=='bsinfo-v70-animation-variants'||binding.nativeVersion!=='70.757'||(!levelAttack&&![31,53,66].includes(unique)))
    return unavailable('native-primary-variant-context-unavailable');
  if(!resolved?.effectiveIds?.length||!Array.isArray(binding.primarySkillIds))return unavailable('native-primary-variant-skill-unavailable');
  const indices=resolved.effectiveIds.map(id=>binding.primarySkillIds.indexOf(id));
  if(indices.some(index=>index<0||index>2)||(!levelAttack&&indices.some(index=>index!==indices[0])))return unavailable('native-primary-variant-candidates-differ');
  // c0b2f8..c0b324 reads the observed power level for Crab, independently
  // of which registered weapon SkillData is active.
  const index=levelAttack?object.renderState.field_358:indices[0],nativeId=8+index,key=binding.nativeIdToRole?.[nativeId],clip=model.clips?.[key];
  if(binding.primaryTransformNames?.[index]?.length)return unavailable('native-primary-variant-transform-unavailable');
  if(!clip||clip.nativeAnimationId!==nativeId||clip.variantIndex!==index||clip.sourceColumn!=='PrimarySkillAnim')
    return unavailable('native-primary-variant-source-unavailable');
  return {supported:true,role:key,nativeId,animationBaseRole:'attack',sourceVariantIndex:index,
    variantSelectionSource:levelAttack?'native Crab PowerLevelsType 2 at c0b2f8..c0b324':'native SkillData identity at c0b210..c0b2dc; registered IDs8/9/10',
    variantTransformPolicy:'no authored transformed source for this slot; native lookup falls back to the same base ID'};
}

// fa1fb0/fa2a6c inspect each active skill's effective (ffbb94) data. Different
// skill IDs can agree on this predicate, e.g. MorningstarWeapon and its recall.
function activeTransformSkill(skill,state,skillData){
  if(skill===null||Number.isInteger(skill?.field_10)&&skill.field_10<=0)return false;
  const ids=skill?.skillDataCandidates??(Number.isInteger(skill?.skillDataId)?[skill.skillDataId]:[]);
  if(!Array.isArray(ids)||!ids.length)return undefined;
  const possibilities=new Set();
  function inspect(row){
    possibilities.add(Number.isInteger(row?.behaviorType)?row.behaviorType===7||row.behaviorType===14:undefined);
  }
  for(const id of ids){
    const base=skillData?.[id];
    if(!base){inspect(undefined);continue;}
    const hyper=skill.flag_22===true||state.flag_346===true;
    const noHyper=skill.flag_22===false&&state.flag_346===false;
    const auto=base.equipType===2||base.equipType===3;
    const noSwap=Number.isInteger(base.equipType)&&!auto&&skill.flag_26===false;
    if(noHyper||noSwap||base.overchargedVersionId===null){inspect(base);continue;}
    if(!hyper||!auto&&skill.flag_26!==true)inspect(base);
    inspect(skillData?.[base.overchargedVersionId]);
  }
  if(possibilities.size!==1)return undefined;
  const [value]=possibilities;
  if(value===false)return false;
  return value===true&&Number.isInteger(skill.field_10)?skill.field_10>0:undefined;
}

// Every hero with transform-stage Idle/Walk clips (the prebuild's attach_transform_locomotion).
// c06340: stage = max(field_39c, condition), the condition being field_358==3, an active
// transform skill (fa1fb0/fa2a6c), or a mounted MountUp component (fa39e0: type 20 flag30).
// fa4010 (unique 13 only) and TransformWhenOvercharged (+728 with +347) are not received.
export function nativeTransformStage(object,model,skillData){
  const state=object?.renderState,binding=model?.animationVariantContext;
  if(!state||!binding?.transformLocomotion)return null;
  const field=Number.isInteger(state.field_39c)&&state.field_39c>=0?state.field_39c:0;
  let condition=state.field_358===3||state.mountUp===true;
  if(!condition&&Array.isArray(state.skills))
    condition=state.skills.some(skill=>skill&&activeTransformSkill(skill,state,skillData)===true);
  if(!condition&&binding.mountUpComponent&&typeof state.mountUp!=='boolean'){
    // 暫定: saves made before the MountUp flag was projected. The mounted hero's weapon
    // (tag 1f5) is its SecondarySkill (Star Nova 579) only while mounted.
    const weapon=state.skills?.[0]?.reference_08?.id,base=model.animationContext?.weaponSkillId;
    if(Number.isInteger(weapon)&&Number.isInteger(base))condition=weapon!==base;
  }
  return Math.max(field,condition?1:0);
}

// c0aedc looks up id+1000*stage, then the same role at successively lower stages.
export function resolveTransformLocomotion(object,model,skillData,baseRole){
  const stage=nativeTransformStage(object,model,skillData);
  if(!stage)return null;
  const baseId=baseRole==='idle'?1:2,binding=model.animationVariantContext;
  for(let index=stage;index>=1;index--){
    const nativeId=baseId+1000*index,role=binding.nativeIdToRole?.[nativeId],clip=model.clips?.[role];
    if(clip?.nativeAnimationId===nativeId&&clip.animationBaseRole===baseRole)
      return {role,nativeId,nativeMainId:object.renderState?.field_a8===4?5:1,animationBaseRole:baseRole,
        sourceVariantIndex:index,transformIndex:stage,requestedNativeId:baseId+1000*stage,reason:'native-transform-locomotion'};
  }
  return null;
}

// c06340 takes max(field_39c, a boolean transform condition) before dispatching
// view listeners. MorningstarDefault disables TransformWhenOvercharged (+728)
// and has no TransformAnim (animation ID 37) to defer the stage update at c07f38.
export function resolveNativeLocomotionVariant(object,model,skillData,baseRole,context={}){
  const unavailable=reason=>({supported:false,reason});
  const baseId=baseRole==='idle'?1:baseRole==='walk'?2:undefined;
  if(!baseId)return unavailable('native-locomotion-role-unavailable');
  const binding=model?.animationVariantContext,state=object?.renderState;
  if(model?.brawlerId===16000111&&model.skinId===29001883&&model.confName==='FrogWizardDefault'
      &&model.animationContext?.uniqueProperty===92&&binding?.format==='bsinfo-v70-animation-variants'&&binding.nativeVersion==='70.757'
      &&object?.kind==='character'&&object.resourceId===model.brawlerId&&state?.characterType===0
      &&(object.skinOverride?.id===undefined||object.skinOverride.id===model.skinId)){
    if(!frogStage(state.frogWizardForm))return unavailable('native-frog-component-stage-unavailable');
    const form=object.frogWizardFormClock,stage=form?.stage??state.frogWizardForm,nativeId=baseId+1000*stage;
    const role=binding.nativeIdToRole?.[nativeId],clip=model.clips?.[role];
    if(!frogStage(stage)||!clip||clip.nativeAnimationId!==nativeId||clip.variantIndex!==stage||
        clip.sourceColumn!==(baseRole==='idle'?'IdleAnim':'WalkAnim'))return unavailable('native-locomotion-variant-source-unavailable');
    return {supported:true,role,nativeId,animationBaseRole:baseRole,sourceVariantIndex:stage,transformIndex:stage,
      requestedNativeId:baseId+1000*state.frogWizardForm,reason:'native-frog-component-form',
      ...(form?.pending!=null?{pendingTransformNativeId:3037,pendingForm:form.pending}:{})};
  }
  if(binding?.format!=='bsinfo-v70-animation-variants'||binding.nativeVersion!=='70.757'
      ||model.brawlerId!==16000091||model.skinId!==29001094||model.confName!=='MorningstarDefault'
      ||model.animationContext?.uniqueProperty!==47||object?.kind!=='character'||object.resourceId!==model.brawlerId
      ||state?.characterType!==0||object.skinOverride?.id!==undefined&&object.skinOverride.id!==model.skinId)
    return unavailable('native-locomotion-variant-context-unavailable');
  const field=state.field_39c;
  if(!Number.isInteger(field)||field<0||field>3)return unavailable('native-locomotion-field39c-unavailable');
  // +88 is the common component list. The StatusEffectData list at +108 cannot
  // answer this query. The only type20/53/55 sources in 70.820.1 are exclusive
  // to DragonRider/MagicalGirl, FrogWizard and Tracker. Morningstar has none.
  const components=context?.componentEntries??object.raw?.base?.componentUpdates?.entries??[];
  if(!Array.isArray(components)||components.some(entry=>!Number.isInteger(entry?.type)))
    return unavailable('native-locomotion-components-unavailable');
  let stage=field;
  if(components.some(entry=>entry.type===53||entry.type===55)){
    // The only subscribers (891840 and 893d6c) write component-owned stages at
    // 893c88/8947d8, overriding even a larger field_39c.
    if(!Number.isInteger(context?.viewTransformStage)||context.viewTransformStage<0||context.viewTransformStage>3)
      return unavailable('native-locomotion-view-transform-unavailable');
    stage=context.viewTransformStage;
  }else if(field===0){
    // f9f5d8 initializes +358 to zero. Its wire updates require PowerLevelsType
    // 1/2 or unique1; Morningstar uses neither. fa4010 is exclusive to unique13.
    const mount=components.find(entry=>entry.type===20);
    if(state.field_358===3||mount?.flag_30===true)stage=1;
    else{
      const skills=state.skills;
      const gates=Array.isArray(skills)?skills.map(skill=>activeTransformSkill(skill,state,skillData)):[];
      if(gates.includes(true))stage=1;
      else if(!Array.isArray(skills)||!skills[0]||!skills[1]||gates.includes(undefined)
          ||mount&&mount.flag_30!==false||state.field_358!==undefined&&!Number.isInteger(state.field_358))
        return unavailable('native-locomotion-transform-input-unavailable');
    }
  }
  // MorningstarDefault authors exactly three IdleAnim and WalkAnim entries.
  // c0aedc searches the requested ID, then the same role in successively lower stages.
  const sourceVariantIndex=Math.min(stage,2),nativeId=baseId+1000*sourceVariantIndex;
  const role=binding.nativeIdToRole?.[nativeId],clip=model.clips?.[role];
  if(!clip||clip.nativeAnimationId!==nativeId||clip.variantIndex!==sourceVariantIndex
      ||clip.sourceColumn!==(baseRole==='idle'?'IdleAnim':'WalkAnim'))return unavailable('native-locomotion-variant-source-unavailable');
  return {supported:true,role,nativeId,animationBaseRole:baseRole,sourceVariantIndex,transformIndex:stage,
    requestedNativeId:baseId+1000*stage,reason:'native-morningstar-locomotion-variant'};
}
