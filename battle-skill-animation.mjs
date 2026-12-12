import {resolveNativeLocomotionVariant} from './battle-animation-variants.mjs';
import {resolveObservedFrogWeapon} from './battle-frog-skill-fx.mjs';
import {preparePrimaryTransformClips} from './battle-primary-transform.mjs';

// Assets 70.820.1, native registration c0b5ec/c110f8 and lookup c0afec.
// Source: private/charge-release-0475/skill-assets/skills.json and skill-variants.
// These are existing GLBs; the runtime manifest is supplemented without changing
// its input or rebuilding the shared model bank. Recoil lists are authored empty.
const BINDINGS = {
  29001094: {brawlerId:16000091,skinId:29001094,confName:"MorningstarDefault",geometry:"lumi_geo-27b3fd7f1731.glb.gz",
    skills:{"20000299":{"skin":"MorningstarWeaponDefault","attack":["MorningstarDefaultPrimary","MorningstarDefaultPrimary_transform","MorningstarDefaultPrimary_transform_2"],"recoil":[],"recoil2":[]},"20000300":{"skin":"MorningstarWeaponRecallDefault","attack":["MorningstarDefaultPrimary","MorningstarDefaultPrimary_transform","MorningstarDefaultPrimary_transform_2"],"recoil":[],"recoil2":[]},"20000301":{"skin":"MorningstarUltiDefault","attack":["MorningstarDefaultSecondary"],"recoil":[],"recoil2":[]}},
    clips:{
      "MorningstarDefaultPrimary":{"file":"lumi_attack-3fac48361cd0.glb.gz","source":"sc3d/lumi_attack.glb","sourceSha256":"fc5b5187b78cd39b270c0321eed10d3c84e6f0f04fed1e630edc121c5176e3b6","sha256":"7a48a8189c3fbf84c0f5d777dd776a3010956403765e1c7df0cd4fa66ff8bde6","decodedSha256":"3fac48361cd0e927b9019ca43fe2ae8401ad581ff0ad8d1592717faa2e74515c","animation":{"firstFrame":0,"lastFrame":11,"frameRate":30,"keyframeCount":12,"staticPose":false},"csvName":"MorningstarDefaultPrimary","sourceColumn":"AttackAnim","startFrame":0,"endFrame":11,"speed":1,"looping":false,"transitionInMs":50,"transitionOutMs":100,"priority":"hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
      "MorningstarDefaultPrimary_transform":{"file":"lumi_attack2-971f6e3a9059.glb.gz","source":"sc3d/lumi_attack2.glb","sourceSha256":"0be279aef6e8dbabf862f156cbc9968bd405ceec74ff6bff94897e3861de3d20","sha256":"0b942796f4c31d2147e0cfa1c8a291bcc75057a081d90379b85c3dbb50ad2451","decodedSha256":"971f6e3a90590b15f555992a42fd160d0d653be08ca3631d418e88c4e9b091a1","animation":{"firstFrame":0,"lastFrame":13,"frameRate":30,"keyframeCount":14,"staticPose":false},"csvName":"MorningstarDefaultPrimary_transform","sourceColumn":"AttackAnim","startFrame":0,"endFrame":-1,"speed":1,"looping":false,"transitionInMs":50,"transitionOutMs":50,"priority":"hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
      "MorningstarDefaultPrimary_transform_2":{"file":"lumi_attack3-1888417fb1a5.glb.gz","source":"sc3d/lumi_attack3.glb","sourceSha256":"d9fd9532ac6c3c22abac814031339d44c755159d9712e824c7b6b6dbe41fa955","sha256":"fe91e7b86e82d75e72bf61f7a8f735d233b528a2923c4dba03dc7345832dacc6","decodedSha256":"1888417fb1a5735c87ae1742510ab351e7a623272aed4a88ab48d954a543b3c1","animation":{"firstFrame":0,"lastFrame":16,"frameRate":30,"keyframeCount":17,"staticPose":false},"csvName":"MorningstarDefaultPrimary_transform_2","sourceColumn":"AttackAnim","startFrame":0,"endFrame":-1,"speed":0.4,"looping":false,"transitionInMs":100,"transitionOutMs":100,"priority":"hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
      "MorningstarDefaultSecondary":{"file":"lumi_super-2420d6a4b823.glb.gz","source":"sc3d/lumi_super.glb","sourceSha256":"32609bb07c3ad6e1c3bc73f4a0618351745c7a31bc5f58423871f8ffb2512f78","sha256":"d32a7f08526fe1547a3e644083a553e38e53228a88fb81b0e051340448363b2c","decodedSha256":"2420d6a4b82360423ebe4a3cb597e916e233660bda312ab434824b7f0b046565","animation":{"firstFrame":0,"lastFrame":39,"frameRate":30,"keyframeCount":40,"staticPose":false},"csvName":"MorningstarDefaultSecondary","sourceColumn":"AttackAnim","startFrame":0,"endFrame":39,"speed":1.2,"looping":false,"transitionInMs":50,"transitionOutMs":100,"priority":"hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
    }},
  29001883: {brawlerId:16000111,skinId:29001883,confName:"FrogWizardDefault",geometry:"thunderfrogs_geo-a775a84ccc29.glb.gz",
    skills:{"20000726":{"skin":"FrogWizardWeapon1Default","attack":["FrogWizardDefaultPrimary"],"recoil":[],"recoil2":[]},"20000727":{"skin":"FrogWizardWeapon2Default","attack":["FrogWizardDefaultPrimary_transform"],"recoil":[],"recoil2":[]},"20000728":{"skin":"FrogWizardUlti1Default","attack":["FrogWizardDefaultStomp"],"recoil":[],"recoil2":[]},"20000729":{"skin":"FrogWizardUlti2Default","attack":["FrogWizardDefaultStomp"],"recoil":[],"recoil2":[]},"20000730":{"skin":"FrogWizardUlti3Default","attack":["FrogWizardDefaultStomp"],"recoil":[],"recoil2":[]},"20000731":{"skin":"FrogWizardDoubleFrogGadgetDefault","attack":["FrogWizardDefaultPrimary_transform_2"],"recoil":[],"recoil2":[]}},
    clips:{
      "FrogWizardDefaultPrimary":{"file":"thunderfrogs_attack-78ea35416099.glb.gz","source":"sc3d/thunderfrogs_attack.glb","sourceSha256":"1742513286c8524f374f9112654b19225acea0007e939caa842fd001554ee260","sha256":"67d85817cfb36e64d54fc82369bebf61dc48f49c2b519a1351fbf9ab47c40e43","decodedSha256":"78ea35416099536404e438e92a14b81fc89e3f761b23b482d06ec82b11d50432","animation":{"firstFrame":0,"lastFrame":38,"frameRate":30,"keyframeCount":39,"staticPose":false},"csvName":"FrogWizardDefaultPrimary","sourceColumn":"AttackAnim","startFrame":0,"endFrame":11,"speed":1,"looping":false,"transitionInMs":50,"transitionOutMs":100,"priority":"hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
      "FrogWizardDefaultPrimary_transform":{"file":"thunderfrogs_attack2-a812969e9d85.glb.gz","source":"sc3d/thunderfrogs_attack2.glb","sourceSha256":"fa594f685768e38f6145aa2e9977591dd50e2da589b296b5cb5f85c220038c44","sha256":"dde656282d0a3ccb9680e70d2297df18626e50eeeeef4e105885ede109b1efc4","decodedSha256":"a812969e9d85693b6966fabdda1a98fd6b46be4bd27fb85abc28759b2165c22c","animation":{"firstFrame":0,"lastFrame":28,"frameRate":30,"keyframeCount":29,"staticPose":false},"csvName":"FrogWizardDefaultPrimary_transform","sourceColumn":"AttackAnim","startFrame":0,"endFrame":-1,"speed":1,"looping":false,"transitionInMs":50,"transitionOutMs":50,"priority":"hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
      "FrogWizardDefaultStomp":{"file":"thunderfrogs_stomp-10d448188a5d.glb.gz","source":"sc3d/thunderfrogs_stomp.glb","sourceSha256":"d9dee6f1e4637667222e0050f6f7968c54241ebf3b295d431018fdb4d929a704","sha256":"e80c0cc804eeb79f9a2b36ee56a4c5bd10848d0267b601a4a32dddaf6c56b7e2","decodedSha256":"10d448188a5de0ee893e28c92f8a0c022359c5ca01db28f77be8fc324d0aa49d","animation":{"firstFrame":0,"lastFrame":48,"frameRate":30,"keyframeCount":49,"staticPose":false},"csvName":"FrogWizardDefaultStomp","sourceColumn":"AttackAnim","startFrame":0,"endFrame":-1,"speed":0.8,"looping":false,"transitionInMs":1,"transitionOutMs":100,"priority":"Zee_hips_s#5+Zee_legScaleParent_s#5+hips_s#5+Zap_legScaleParent_s#5+Volt_hips_s#5+Volt_legScaleParent_s#5+Hat_0_s#5+GiantFrog_hips_s#5+GiantFrog_legScaleParent_s#5","faceFreezeFrame":-1},
      "FrogWizardDefaultPrimary_transform_2":{"file":"thunderfrogs_attack2-a812969e9d85.glb.gz","source":"sc3d/thunderfrogs_attack2.glb","sourceSha256":"fa594f685768e38f6145aa2e9977591dd50e2da589b296b5cb5f85c220038c44","sha256":"dde656282d0a3ccb9680e70d2297df18626e50eeeeef4e105885ede109b1efc4","decodedSha256":"a812969e9d85693b6966fabdda1a98fd6b46be4bd27fb85abc28759b2165c22c","animation":{"firstFrame":0,"lastFrame":28,"frameRate":30,"keyframeCount":29,"staticPose":false},"csvName":"FrogWizardDefaultPrimary_transform_2","sourceColumn":"AttackAnim","startFrame":0,"endFrame":-1,"speed":0.4,"looping":false,"transitionInMs":100,"transitionOutMs":100,"priority":"hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0","faceFreezeFrame":-1},
    }},
};
const prepared=new WeakMap();
const roleFor=name=>'skillAttack_'+name;
const idsOf=skill=>Array.isArray(skill?.skillDataCandidates)?[...new Set(skill.skillDataCandidates)]:
  Number.isInteger(skill?.skillDataId)?[skill.skillDataId]:[];
const sameGeneration=(a,b)=>(a?.generation??a?.source?.generation)===(b?.generation??b?.source?.generation);
const animationBinding=model=>BINDINGS[model?.skillAnimationBinding?.skinId];

/** Idempotent, immutable overlay for only the two exact initial model geometries. */
export function prepareSkillAnimationManifest(manifest){
  if(!manifest||manifest.assetVersion!=='70.820.1'||!manifest.models)return manifest;
  if(prepared.has(manifest))return prepared.get(manifest);
  let models=null;
  for(const [id,binding] of Object.entries(BINDINGS)){
    const model=manifest.models[id];
    if(model?.brawlerId!==binding.brawlerId||model.skinId!==binding.skinId||model.confName!==binding.confName||
        model.geo?.file!==binding.geometry||model.animationContext?.hasSkillOverrides)continue;
    const entries=Object.entries(binding.clips).map(([name,clip])=>[roleFor(name),clip]);
    // A different pre-existing binding belongs to its author and is not overwritten.
    if(entries.some(([role,clip])=>model.clips?.[role]&&
        JSON.stringify(model.clips[role])!==JSON.stringify(clip)))continue;
    models??={...manifest.models};
    models[id]={...model,clips:{...model.clips,...Object.fromEntries(entries)},
      skillAnimationBinding:{skinId:binding.skinId,assetVersion:'70.820.1',nativeVersion:'70.757'}};
  }
  // Transform-stage attack clips for every hero (battle-primary-transform.mjs).
  const result=preparePrimaryTransformClips(models?{...manifest,models}:manifest);
  prepared.set(manifest,result);prepared.set(result,result);
  return result;
}

function permittedSource(id,binding,skillData){
  const row=binding.skills[id],asset=skillData?.[id];
  return row&&asset&&asset.defaultSkin===row.skin&&asset.castingTime===0&&asset.attackAnimationSpeed===100&&
    asset.overchargedVersionId===null?{row,asset}:null;
}

/** Preserve a witnessed ordinary weapon only inside the same continuous attack.
 * The wire reference alone is never a witness. A new action, gap, gadget, owner
 * change or incomplete frame drops this evidence.
 */
export function advanceObservedSkillWeapon({frame,previousFrame,object,previous,spectator}){
  if(!spectator||object?.resourceId!==16000111||object.kind!=='character'||object.renderState?.characterType!==0||
      !frame||!previousFrame||frame.complete!==true||previousFrame.complete!==true||
      frame.tick!==previousFrame.tick+1||!sameGeneration(frame,previousFrame))return null;
  const raw=object.renderState,weapon=raw.skills?.[0],ids=idsOf(weapon);
  const gadgets=frame.gadgetState?.filter(row=>row.playerIndex===object.playerIndex);
  if(raw.flag_240===true||raw.flag_241===true||raw.flag_2df===true||![2,3].includes(raw.field_a8)||
      raw.hasFlags_240&&raw.flag_2de!==false||!ids.length||ids.some(id=>![20000726,20000727].includes(id))||
      gadgets?.length!==1||gadgets[0].active!==false||gadgets[0].useActive===true||
      !Number.isInteger(weapon?.field_10)||weapon.field_10<0)return null;
  const witness=resolveObservedFrogWeapon({frame,previousFrame,object});
  const owner={objectId:object.objectId,playerIndex:object.playerIndex,teamIndex:object.teamIndex,
    generation:frame.generation??frame.source?.generation};
  if(witness)return {...witness,...owner,lastTick:frame.tick,remainingMs:weapon.field_10};
  if(!previous||previous.lastTick!==frame.tick-1||previous.objectId!==owner.objectId||
      previous.playerIndex!==owner.playerIndex||previous.teamIndex!==owner.teamIndex||
      previous.generation!==owner.generation||!previousFrame.objects?.some(row=>row.objectId===object.objectId&&
        row.kind==='character'&&row.resourceId===object.resourceId&&row.playerIndex===object.playerIndex&&row.teamIndex===object.teamIndex)||
      !ids.includes(previous.skillDataId)||weapon.field_10>previous.remainingMs)return null;
  return {...previous,lastTick:frame.tick,remainingMs:weapon.field_10};
}

/** The numeric registration slot depends on load order. Select its authored name
 * instead of pretending that every skill override uses generic main 8 or 25.
 */
export function selectSkillSkinAnimation(object,model,skillData){
  const binding=animationBinding(model),state=object?.renderState;
  if(!binding||object.kind!=='character'||object.resourceId!==binding.brawlerId||
      object.skinOverride?.id!==binding.skinId||state?.characterType!==0||
      !Array.isArray(state.skills)||state.flag_241===true||state.flag_2df===true||
      state.field_424>0||object.heroForm||object.shadowClone)return null;
  // Keep accessory/casting priority in the existing selector.
  for(const skill of state.skills)if(skill&&(skill.flag_21===true||skill.field_10>0)){
    const ids=idsOf(skill);
    if(!ids.length||ids.some(id=>!permittedSource(id,binding,skillData)||
        ![1,2,3].includes(skillData[id].equipType)))return null;
  }
  const charge=state.flag_240===true;
  let slot,baseRole,startCatchupMs=0;
  if(charge){
    if(binding.brawlerId!==16000111||state.field_254!==2||state.field_250!==18||
        !Number.isInteger(state.field_2e8_wire)||state.field_2e8_wire<0||state.field_2e8_wire>255)return null;
    slot=1;baseRole='super';startCatchupMs=state.field_2e8_wire*50;
  }else{
    if(![2,3].includes(state.field_a8))return null;
    const ultimate=state.hasFlags_240?state.flag_2de:false;
    if(typeof ultimate!=='boolean')return null;
    slot=ultimate?1:0;baseRole=ultimate?'super':'attack';
  }
  const skill=state.skills[slot],candidates=idsOf(skill);
  if(!candidates.length)return null;
  const witness=!charge&&slot===0?object.skillAnimationWeaponEvidence:null;
  const ids=witness&&candidates.includes(witness.skillDataId)?[witness.skillDataId]:candidates;
  const idle=resolveNativeLocomotionVariant(object,model,skillData,'idle');
  const walk=resolveNativeLocomotionVariant(object,model,skillData,'walk');
  if(!idle.supported||!walk.supported)return null;
  const stage=idle.transformIndex,choices=[];
  for(const id of ids){
    const source=permittedSource(id,binding,skillData);
    if(!source||source.asset.equipType!==(slot===0?1:2)||
        charge&&source.asset.behaviorType!==2)return null;
    const names=source.row.attack;
    if(!names.length||source.row.recoil.length||source.row.recoil2.length)return null;
    choices.push(names[Math.min(stage,names.length-1)]);
  }
  if(choices.some(name=>name!==choices[0]))return null;
  const name=choices[0],role=roleFor(name),clip=model.clips?.[role];
  if(!clip||clip.csvName!==name||clip.sha256!==binding.clips[name]?.sha256)return null;
  return {role,animationBaseRole:baseRole,reason:'native-default-skill-attack',skillSkinAnimation:true,
    skillCandidateIds:candidates,effectiveSkillIds:[...ids],authoredClip:name,transformIndex:stage,
    skillLocomotion:{idleRole:idle.role,walkRole:walk.role},skillAnimationCharge:charge,startCatchupMs,
    ...(witness?{weaponEvidence:witness}:{}),
    registrationSlot:'dynamic skill-skin registration; numeric slot unobserved',
    phase:charge?'received-charge-catchup; subsequent observed clock':'observed-main-transition; original phase unavailable'};
}

/** Use the existing renderer's elapsed-seconds clock. Only the native charge
 * consumer has a received start offset; ordinary skill duration is not an age.
 */
export function skillAnimationElapsed(selection,previous,frame,frozen=false){
  if(!selection?.skillSkinAnimation)return undefined;
  const generation=frame.generation??frame.source?.generation;
  // Offline history retains other actor state across partial snapshots; that
  // cannot establish continuous skill phase on the next complete observation.
  const adjacent=previous?.tick===frame.tick-1&&previous?.generation===generation&&frame.complete!==false&&previous.skillAnimationComplete!==false;
  const same=adjacent&&previous?.selection?.skillSkinAnimation&&previous.role===selection.role&&
    previous.selection.skillAnimationCharge===selection.skillAnimationCharge&&
    (!selection.skillAnimationCharge||selection.startCatchupMs>=previous.selection.startCatchupMs)&&
    (!selection.weaponEvidence||selection.weaponEvidence.tick===previous.selection.weaponEvidence?.tick);
  if(!same)return selection.startCatchupMs/1000;
  if(frozen||previous.frozen)return previous.elapsed;
  return previous.elapsed+Math.max(0,frame.timeMs-previous.timeMs)/1000;
}

