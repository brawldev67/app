import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';

const same=(value,binding)=>value&&Object.entries(binding).every(([key,wanted])=>JSON.stringify(value[key])===JSON.stringify(wanted));
const identity=o=>[o.objectId,o.resourceId,o.playerIndex,o.teamIndex,o.skinOverride.id].join(':');
function source(object,model,assetVersion,skillData){
  return assetVersion==='70.820.1'&&object?.kind==='character'&&object.resourceId===16000011&&object.skinOverride?.id===29000018&&
    !object.heroForm&&!object.shadowClone&&object.bodyComplete!==false&&object.renderState?.characterType===0&&model?.brawlerId===16000011&&model.skinId===29000018&&
    model.confName==='UndertakerDefault'&&same(model.animationContext,SOURCE.context)&&same(model.geo,SOURCE.geo)&&
    Object.entries(SOURCE.clips).every(([role,binding])=>same(model.clips?.[role],binding))&&
    Object.entries(SOURCE.skills).every(([id,binding])=>same(skillData?.[id],binding));
}
function gadgetStart(object,skillData){
  const s=object.renderState,skills=s.skills,g=skills?.[3];
  if(s.field_a8!==3||!Array.isArray(skills)||skills.length!==4||skills[2]!==null||s.flag_346!==false||
      !g||!Number.isSafeInteger(g.skillDataId)||!Object.hasOwn(GADGET_SKILLS,g.skillDataId)||!same(skillData?.[g.skillDataId],GADGET_SKILLS[g.skillDataId])||g.skillDataCandidates||g.field_10<1||g.field_10>150||!Number.isInteger(g.field_10)||
      g.field_14!==150||g.flag_21!==false||g.flag_22!==false||g.flag_26!==true||
      skills[0]?.skillDataId!==20000023||skills[1]?.skillDataId!==20000024||skills[0].skillDataCandidates||skills[1].skillDataCandidates||
      skills.some((skill,index)=>skill&&(skill.flag_21!==false||!Number.isInteger(skill.field_10)||index!==3&&skill.field_10!==0))||
      !Number.isInteger(object.attackAngle)||object.attackAngle<0||object.attackAngle>=360)return false;
  return true;
}
function advance(layer,seconds){
  if(!layer)return null;
  let next={...layer},left=seconds;
  while(left>1e-12){const dt=Math.min(1/60,left);next=nativeCharacterAnimationStep(next,dt);left-=dt;}
  return next.fadeTo===0&&next.weight===0?null:next;
}
/** Explicit received initial Mortis Attack gadgets; missing layer24 is never replaced by layer16. */
export function advanceMortisGadgetRecoil({frame,object,model,previous,assetVersion,generation,spectator,skillData,gadgetMain=null,mortisMain5=null}){
  const raw=characterFxRenderState(object),s=object?.renderState,status=object?.statusEffectState;
  if(!source(object,model,assetVersion,skillData)||spectator!==true||frame?.complete!==true||frame.preview===true||
      !Number.isSafeInteger(frame.tick)||!Number.isFinite(frame.timeMs)||frame.timeMs<0||
      ![object.objectId,object.playerIndex,object.teamIndex].every(Number.isSafeInteger)||!(Number.isInteger(object.health)&&object.health>0)||
      !((typeof generation==='number'&&Number.isFinite(generation))||(typeof generation==='string'&&generation.length>0))||
      !raw||raw.field_a8!==s.field_a8||!Number.isInteger(raw.field_a8)||!Number.isInteger(raw.field_d0)||raw.field_d0<0||raw.field_d0>63||
      typeof status?.stasis!=='boolean'||typeof status.stasisUpdateAnimation!=='boolean')return null;
  const key=identity(object),continuous=previous?.identity===key&&previous.generation===generation&&previous.tick===frame.tick-1&&
    frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000,old=continuous?previous:null;
  const frozen=status.stasis===true&&status.stasisUpdateAnimation===false,common={identity:key,generation,tick:frame.tick,timeMs:frame.timeMs,frozen};
  if(frozen)return old?{...old,...common,side:undefined,resetTick:null,fired:false,layer:old.layer?{...old.layer}:null}:null;
  // A received false presence bit executes the native reset. Missing presence is not zero.
  const flag2de=s.hasFlags_240===false?false:s.hasFlags_240===true?s.flag_2de:undefined;
  const flag2df=s.hasFlags_240===false?false:s.hasFlags_240===true?s.flag_2df:undefined;
  if(gadgetMain||mortisMain5?.active||s.flag_240!==false||s.flag_241!==false||flag2df!==false||flag2de!==false||
      s.flag_346!==false||nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0)return null;
  const dt=old&&!old.frozen?(frame.timeMs-old.timeMs)/1000:0;
  let layer=advance(old?.layer,dt),latch=old?.latch,viewMs=old?.viewMs??-1,modelMs=old?.modelMs??1000000;
  let side=old?.side,resetTick=old?.resetTick??null,recoilSideResetTick=old?.recoilSideResetTick,observedShotTick=old?.observedShotTick,observedShotTimeMs=old?.observedShotTimeMs,observedAttackAngleDegrees=old?.observedAttackAngleDegrees,observedSkillDataId=old?.observedSkillDataId,fired=false;
  if(raw.field_a8===0||raw.field_a8===4){side=0;resetTick=frame.tick;}
  if(latch===undefined&&raw.field_d0>=1)latch=false;
  if(typeof latch==='boolean'){
    const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
      alreadyTriggered:latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
    latch=gate.triggeredAfter;
    viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewMs,immediateFire:gate.immediateEffectRequested,deltaSeconds:dt}).elapsedMs;
    const edge=nativeCharacterRecoilEdge({viewElapsedMs:viewMs,previousModelElapsedMs:modelMs,controllerAvailable:true});modelMs=edge.modelElapsedAfter;
    if(gate.immediateEffectRequested){
      if(!flag2de&&gadgetStart(object,skillData)&&edge.recoilDue&&side===0&&Number.isSafeInteger(resetTick)&&resetTick<frame.tick){
        // Native c09120 always resets the selected source layer to weight0 before its authored fade.
        layer=nativeCharacterAnimationFade(nativeNewCharacterAnimationLayer({animation:SOURCE.clips.recoil.animation,csv:SOURCE.csv}),'in',-1);
        observedShotTick=frame.tick;observedShotTimeMs=frame.timeMs;observedAttackAngleDegrees=object.attackAngle;observedSkillDataId=s.skills[3].skillDataId;recoilSideResetTick=resetTick;fired=true;
      }else{side=undefined;resetTick=null;layer=null;}
    }
  }
  return {...common,layer,latch,viewMs,modelMs,side,resetTick,recoilSideResetTick,observedShotTick,observedShotTimeMs,observedAttackAngleDegrees,observedSkillDataId,fired};
}
export function mortisGadgetRecoilPayload(clock){
  return clock?.layer&&Number.isSafeInteger(clock.observedSkillDataId)&&Object.hasOwn(GADGET_SKILLS,clock.observedSkillDataId)?{resourceId:16000011,skinId:29000018,sourceRole:'recoil',layer:{...clock.layer},frozen:clock.frozen,
    observedShotTick:clock.observedShotTick,observedShotTimeMs:clock.observedShotTimeMs,observedAttackAngleDegrees:clock.observedAttackAngleDegrees,
    sourceTrigger:{kind:'gadget-skill',skillId:clock.observedSkillDataId,skillSlot:3},recoilSideBasis:'observed-actor-state-reset',recoilSideResetTick:clock.recoilSideResetTick,
    basicSourceClipReference:true,originalDispatchHistoryRecovered:false,phase:'received-Mortis-gadget-recoil-source-reference',
    sourceAttackLocksAttackAngle:true,aimPolicy:'existing-orientation-reference; source snap and aim blend are not applied'}:null;
}
export function sampleMortisGadgetRecoil(clock,extraSeconds=0){
  if(clock?.resourceId!==16000011||clock.skinId!==29000018||clock.sourceRole!=='recoil'||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
  const layer=advance(clock.layer,clock.frozen?0:extraSeconds);
  return layer?{role:'recoil',layer,elapsedSeconds:(layer.frame-layer.startFrame)/(layer.fps*layer.speed)}:null;
}

const SOURCE={
  "context": {
    "characterType": 0,
    "uniqueProperty": 3,
    "hasSkillOverrides": false,
    "weaponSkillId": 20000023
  },
  "geo": {
    "file": "mortis_redux_geo-4bb58233a444.glb.gz",
    "source": "sc3d/mortis_redux_geo.glb",
    "sourceSha256": "98e82a3b33eb446da0051ebb8a23948301af21dfdbbb515499c7fc7efd642421",
    "sha256": "f928d9f56efd64ff663e72a62e19429af9d02d965ba2e4250a5f148dcac48ad1",
    "decodedSha256": "4bb58233a444347607c57bb892d37f367dee83652815195db307b9f299fed91b"
  },
  "clips": {
    "idle": {
      "file": "mortis_idle-a9d845a6db41.glb.gz",
      "source": "sc3d/mortis_idle.glb",
      "sourceSha256": "cffa8dbaf285c9b48d9eafdac3f073d23f35f37ed809cc7dc30bb17afbbd9bb4",
      "sha256": "b2522a87ac273208f505e372206f5c26eb345b96f79de22fdd97a188069bb2e7",
      "decodedSha256": "a9d845a6db416913769601340a9668fef6a194667b76243350932aa0c4c1a66d",
      "csvName": "UndertakerIdle",
      "sourceColumn": "IdleAnim",
      "startFrame": 1,
      "endFrame": 32,
      "speed": 1,
      "looping": true,
      "priority": "",
      "animation": {
        "firstFrame": 0,
        "lastFrame": 31,
        "frameRate": 30,
        "keyframeCount": 32,
        "staticPose": false
      }
    },
    "walk": {
      "file": "mortis_walk-489be1e93d10.glb.gz",
      "source": "sc3d/mortis_walk.glb",
      "sourceSha256": "0f8494c412ff0a6a41ae0a6f2a04e1967e720360cca76743013bcbad1079f14a",
      "sha256": "9f06bb5c109bb603a7f7bb2d95b5900f9192104e5c76d7e409c52c4a3a81ac1f",
      "decodedSha256": "489be1e93d10cea77c9230259ab673d40b85ef792b5915f71016bb558bd9a225",
      "csvName": "UndertakerWalk",
      "sourceColumn": "WalkAnim",
      "startFrame": 1,
      "endFrame": 32,
      "speed": 1.5,
      "looping": true,
      "priority": "1",
      "animation": {
        "firstFrame": 0,
        "lastFrame": 32,
        "frameRate": 30,
        "keyframeCount": 33,
        "staticPose": false
      }
    },
    "recoil": {
      "file": "mortis_attack-cac76ce857b0.glb.gz",
      "source": "sc3d/mortis_attack.glb",
      "sourceSha256": "ed9878653514369e4c664fc9473144699dfa7bd8ca8bbb0c2ff3a85cd765ff45",
      "sha256": "18645148106285cedd2d3caaad975f4c37b9305f9033ef380e46f12d732ccf4b",
      "decodedSha256": "cac76ce857b06554ba23b35eba018582c8a951bd43214fd03a5bcff41abf3f39",
      "csvName": "UndertakerRecoil1",
      "sourceColumn": "PrimarySkillRecoilAnim",
      "startFrame": 3,
      "endFrame": 30,
      "speed": 1,
      "looping": false,
      "priority": "4",
      "animation": {
        "firstFrame": 0,
        "lastFrame": 26,
        "frameRate": 30,
        "keyframeCount": 27,
        "staticPose": false
      }
    }
  },
  "skills": {
    "20000023": {
      "name": "UndertakerWeapon",
      "castingTime": 0,
      "equipType": 1,
      "behaviorType": 2,
      "overchargedVersionId": 20000443,
      "defaultSkin": "",
      "attackAnimationSpeed": 100
    },
    "20000024": {
      "name": "UndertakerUlti",
      "castingTime": 0,
      "equipType": 2,
      "behaviorType": 0,
      "overchargedVersionId": null,
      "defaultSkin": "",
      "attackAnimationSpeed": 100
    },
    "20000443": {
      "name": "UndertakerOverchargedWeapon",
      "castingTime": 0,
      "equipType": 1,
      "behaviorType": 2,
      "overchargedVersionId": null,
      "defaultSkin": "",
      "attackAnimationSpeed": 100
    },
    "20000489": {
      "name": "UndertakerGadgetSkillComboSpinnerBuddy",
      "castingTime": 0,
      "equipType": 5,
      "behaviorType": 0,
      "overchargedVersionId": null,
      "defaultSkin": "",
      "attackAnimationSpeed": 100
    }
  },
  "csv": {
    "StartFrame": "3",
    "EndFrame": "30",
    "Speed": "",
    "FadingTimeMs": "250",
    "Looping": ""
  }
};

// These exact zero-cast Attack bindings share the primary source dispatch; Charge gadgets 490/491 do not.
const GADGET_SKILLS={
  20000489:SOURCE.skills[20000489],
  "20000488": {
    "name": "UndertakerGadgetSkillComboSpinner",
    "castingTime": 0,
    "equipType": 5,
    "behaviorType": 0,
    "overchargedVersionId": null,
    "defaultSkin": "",
    "attackAnimationSpeed": 100
  },
  "20000494": {
    "name": "UndertakerGadgetSkillBats",
    "castingTime": 0,
    "equipType": 5,
    "behaviorType": 0,
    "overchargedVersionId": null,
    "defaultSkin": "",
    "attackAnimationSpeed": 100
  },
  "20000495": {
    "name": "UndertakerGadgetSkillBatsBuddy",
    "castingTime": 0,
    "equipType": 5,
    "behaviorType": 0,
    "overchargedVersionId": null,
    "defaultSkin": "",
    "attackAnimationSpeed": 100
  }
};
