import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,nativeCharacterAnimationMainTransition} from './scene-character-animation.mjs';

// The recorded Mortis Charge2 primary branch, executed in current c088a4.
// Default18 and recorded HatGold227 use the same Mortis source clips and
// WeaponSkill20000023 without a SkinConf skill override.
// This extends only the previously excluded dash predicate; ordinary/main
// history, rendering cadence, walk weights and original phase stay explicit.
export function nativeCharacterField424Observation(x){
  if(typeof x?.hasField424!=='boolean')return null;
  if(!x.hasField424)return 0;
  return Number.isInteger(x.field424)&&x.field424>=0&&x.field424<=511?x.field424:null;
}
export function nativeMortisChargeAnimationInputs(x,sourceSkills){
  if(x?.resourceId!==16000011||![29000018,29000227].includes(x?.skinId))return {supported:false,reason:'outside-source-scope'};
  if(![x.actorState,x.playerIndex,x.field250,x.field254,x.field2e8Wire,x.field424].every(Number.isInteger)||
      ![x.flag240,x.flag241,x.flag2df,x.characterOvercharged].every(v=>typeof v==='boolean')||!Array.isArray(x.skills))
    return {supported:false,reason:'missing-explicit-state'};
  if(!x.flag240||x.actorState!==1||x.flag241||x.flag2df||x.characterOvercharged||x.field254!==1||x.field424!==0||
      x.field2e8Wire<0||x.field2e8Wire>255)return {supported:false,reason:'outside-recorded-charge-branch'};
  for(const skill of x.skills){
    if(skill===null)continue;
    if(!skill||!Number.isInteger(skill.skillDataId)||!Number.isInteger(skill.field_10)||
        ![skill.flag_21,skill.flag_22,skill.flag_24,skill.flag_26].every(v=>typeof v==='boolean'))
      return {supported:false,reason:'missing-skill-state'};
    const source=sourceSkills?.[skill.skillDataId];
    if(!source||source.defaultSkin||skill.flag_22||skill.flag_21||skill.field_10!==0)return {supported:false,reason:'unsupported-active-or-override-skill'};
  }
  const primary=x.skills[0],source=sourceSkills?.[primary?.skillDataId];
  if(primary?.skillDataId!==20000023||source?.behaviorType!==2||source?.equipType!==1)
    return {supported:false,reason:'source-primary-charge-mismatch'};
  return {supported:true,mainAnimationId:8,renderAttackFlag:false,durationMs:0,elapsedMs:x.field2e8Wire*50,speedOverride:0,
    model1e1:x.playerIndex===-1};
}

// Empty Mortis DeployAnim: c0be24 fades the old attack8 even when new layer5
// is absent. c09c8c still caches5; repeated5 must not restart that fade.
export function nativeMortisMissingMainTransition(layers,{oldId,newId,elapsedMs,durationMs,speedOverride}){
  if(![[8,5],[5,8],[5,1],[1,5]].some(([a,b])=>a===oldId&&b===newId)||
      !Number.isInteger(elapsedMs)||elapsedMs<0||elapsedMs>12750||durationMs!==0||speedOverride!==0||
      newId!==8&&elapsedMs!==0||layers?.[5]!==undefined||![1,8].every(id=>layers?.[id]&&typeof layers[id]==='object'))
    throw Error('Only source-missing Mortis main5 transitions with explicit charge timing are verified');
  if(newId===8)return nativeCharacterAnimationMainTransition(layers,{oldId:1,newId:8,elapsedMs,durationMs,speedOverride});
  const next=Object.fromEntries(Object.entries(layers).map(([id,layer])=>[id,{...layer}]));
  if(oldId===8)next[8]=nativeCharacterAnimationFade(next[8],'out',-1);
  return next;
}

// Native70.757 CSV fields and asset70.820.1 source/prepared hashes were checked
// for Default18 and HatGold227. FadingTimeMs is not manifest TransitionInMs.
const mortisSources={
  idle:{source:'sc3d/mortis_idle.glb',sourceSha256:'cffa8dbaf285c9b48d9eafdac3f073d23f35f37ed809cc7dc30bb17afbbd9bb4',
    sha256:'b2522a87ac273208f505e372206f5c26eb345b96f79de22fdd97a188069bb2e7',
    decodedSha256:'a9d845a6db416913769601340a9668fef6a194667b76243350932aa0c4c1a66d',
    csvName:'UndertakerIdle',sourceColumn:'IdleAnim',startFrame:1,endFrame:32,speed:1,looping:true,priority:'',
    firstFrame:0,lastFrame:31,keyframeCount:32,frameRate:30,fadeMs:200},
  attack:{source:'sc3d/mortis_attack.glb',sourceSha256:'ed9878653514369e4c664fc9473144699dfa7bd8ca8bbb0c2ff3a85cd765ff45',
    sha256:'18645148106285cedd2d3caaad975f4c37b9305f9033ef380e46f12d732ccf4b',
    decodedSha256:'cac76ce857b06554ba23b35eba018582c8a951bd43214fd03a5bcff41abf3f39',
    csvName:'UndertakerAttack',sourceColumn:'PrimarySkillAnim',startFrame:3,endFrame:30,speed:1,looping:false,priority:'3',
    firstFrame:0,lastFrame:26,keyframeCount:27,frameRate:30,fadeMs:250}
};
const mortisConfs=new Map([[29000018,'UndertakerDefault'],[29000227,'UndertakerHatGold']]);
function mortisMissingMainSource(model,assetVersion){
  const context=model?.animationContext;
  if(assetVersion!=='70.820.1'||model?.brawlerId!==16000011||mortisConfs.get(model.skinId)!==model.confName||
      !mortisConfs.has(model.skinId)||context?.characterType!==0||context.uniqueProperty!==3||context.hasSkillOverrides!==false||
      context.weaponSkillId!==20000023||!model.clips||Object.hasOwn(model.clips,'deploy'))return false;
  for(const [role,source]of Object.entries(mortisSources)){
    const clip=model.clips[role];
    if(!clip||!['source','sourceSha256','sha256','decodedSha256','csvName','sourceColumn','startFrame','endFrame','speed','looping','priority']
        .every(key=>clip[key]===source[key])||!['firstFrame','lastFrame','keyframeCount','frameRate'].every(key=>clip.animation?.[key]===source[key])||clip.animation.staticPose===true)return false;
  }
  return true;
}
function mortisSourceLayer(model,role){
  const clip=model.clips[role],source=mortisSources[role];
  return nativeNewCharacterAnimationLayer({animation:clip.animation,csv:{StartFrame:clip.startFrame,EndFrame:clip.endFrame,Speed:0,
    Looping:clip.looping,FadingTimeMs:source.fadeMs}});
}
function stepMortisLayers(layers,seconds){
  return Object.fromEntries(Object.entries(layers).map(([id,layer])=>[id,nativeCharacterAnimationStep(layer,seconds)]));
}

// This is a deterministic presentation reference, not recovered device history.
// Track charge8 silently; expose layers only after an observed adjacent8->5.
// No native layer5, missingNativeLayer shortcut or invented attack is emitted.
export function advanceMortisMissingMain({frame,object,model,selection,previous,assetVersion,generation}){
  if(object?.resourceId!==16000011||object.skinOverride?.id!==model?.skinId||object.shadowClone||object.heroForm||
      !mortisMissingMainSource(model,assetVersion)||object.renderState?.characterType!==0||!(Number.isInteger(object.health)&&object.health>0)||
      ![object.objectId,object.playerIndex,object.teamIndex,frame?.tick].every(Number.isSafeInteger)||
      frame.complete!==true||frame.preview===true||!Number.isFinite(frame.timeMs)||frame.timeMs<0||
      !(typeof generation==='number'&&Number.isFinite(generation)||typeof generation==='string'&&generation.length>0))return null;
  const identity=[object.objectId,object.resourceId,object.playerIndex,object.teamIndex,model.skinId].join(':');
  const continuous=previous?.identity===identity&&previous.generation===generation&&previous.tick===frame.tick-1&&
    Number.isFinite(previous.timeMs)&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000;
  const prior=continuous?previous:null,status=object.statusEffectState;
  const frozen=status?.stasis===true&&status.stasisUpdateAnimation===false;
  if(frozen)return prior?.active?{...prior,tick:frame.tick,timeMs:frame.timeMs,frozen:true}:null;
  if(status?.stasis!==false)return null;
  const raw=object.renderState;
  // tag96=false executes fa0618's DWORD reset at2dc, including byte2df.
  // A missing projection presence bit still does not establish that reset.
  const flag2df=raw.hasFlags_240===false?false:raw.hasFlags_240===true?raw.flag_2df:undefined;
  if(raw.flag_241!==false||flag2df!==false||raw.flag_346!==false||!Array.isArray(raw.skills)||
      raw.hasFlags_240===false&&raw.flag_240!==false)return null;
  const field424=nativeCharacterField424Observation({hasField424:raw.hasField_424,field424:raw.field_424});
  const requested=selection?.nativeMainId??selection?.nativeId;
  let mainId;
  if(requested===8&&selection.nativeChargeBranch===true&&selection.reason==='native-Mortis-primary-charge'&&raw.flag_240===true&&field424===0)mainId=8;
  else if(requested===5&&selection.reason==='native-Mortis-field424-main-unavailable'&&raw.flag_240===true&&field424>0&&
      selection.field424Observation===field424)mainId=5;
  else if(requested===1&&['idle','walk'].includes(selection?.role)&&raw.flag_240===false&&field424===0)mainId=1;
  else return null;
  if(mainId!==5&&!model.clips[selection.role])return null;
  if(mainId===5&&!(prior?.mainId===8||prior?.active))return null;
  if(mainId===8&&(!Number.isInteger(selection.startCatchupMs)||selection.startCatchupMs<0||selection.startCatchupMs>12750||
      selection.durationMs!==0||selection.speedOverride!==0))return null;
  let layers=prior?.layers??{1:nativeCharacterAnimationFade(mortisSourceLayer(model,'idle'),'in',0),8:mortisSourceLayer(model,'attack')};
  const oldId=prior?.mainId??1,seconds=prior&&!prior.frozen?(frame.timeMs-prior.timeMs)/1000:0;
  const steps=Math.max(1,Math.ceil(seconds*60)),dt=seconds/steps;
  // As in the existing reference timeline, dispatch the new observation before
  // its final substep. Intermediate substeps still belong to the prior request.
  for(let index=1;index<steps;index++)layers=stepMortisLayers(layers,dt);
  if(oldId!==mainId){
    const transition={oldId,newId:mainId,elapsedMs:mainId===8?selection.startCatchupMs:0,durationMs:0,speedOverride:0};
    layers=oldId===5||mainId===5?nativeMortisMissingMainTransition(layers,transition):nativeCharacterAnimationMainTransition(layers,transition);
  }
  layers=stepMortisLayers(layers,dt);
  let active=Boolean(prior?.active||mainId===5);
  if(mainId===1&&layers[8].weight===0&&layers[8].fadeTo===0)active=false;
  return {identity,generation,tick:frame.tick,timeMs:frame.timeMs,mainId,layers,active,frozen:false,
    displayRole:mainId===5?'idle':selection.role,enteredAtTick:mainId===5&&!prior?.active?frame.tick:prior?.enteredAtTick};
}

export function mortisMissingMainLayersAt(reference,deltaSeconds=0){
  if(!reference?.active||!Number.isFinite(deltaSeconds)||deltaSeconds<0)return null;
  let layers=reference.layers,remaining=reference.frozen?0:Math.min(2,deltaSeconds);
  while(remaining>0){const dt=Math.min(1/60,remaining);layers=stepMortisLayers(layers,dt);remaining-=dt;}
  return {idle:layers[1],attack:layers[8],nativeMainId:reference.mainId,
    phase:'observed-Mortis-main5-reference; original device phase unavailable'};
}

