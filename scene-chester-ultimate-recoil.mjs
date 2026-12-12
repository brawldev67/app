// Chester secondary recoil is a distinct layer even though it shares the primary GLB.
// Native70.757: observed state0/4 resets view+b64; side0 + flag2de requests27.
// Side1 requests28, for which JesterDefault has no source. Never substitute27 for28.
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep,nativeCharacterPrimaryRecoilStart,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';

const BRAWLER=16000063,SKIN=29000595;
const CLIP={
  file:'chester_attack-9de0b9f80b1c.glb.gz',source:'sc3d/chester_attack.glb',
  sourceSha256:'014f423808a3ad2946b5cb92c7b04f170ca085ceb8f5c81963e84c239ee4b1ec',
  sha256:'2a1f877b06348090bbb6ab33092dfa4f43657cfc1db39923dd5266beb06aa773',
  csvName:'JesterDefaultRecoil',sourceColumn:'SecondarySkillRecoilAnim',
  startFrame:28,endFrame:42,speed:1,looping:false,priority:'hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0',
};
const ANIMATION={firstFrame:0,lastFrame:42,frameRate:30,keyframeCount:43,staticPose:false};
const CSV={StartFrame:'28',EndFrame:'42',Speed:'',FadingTimeMs:'10',Looping:''};
const NAMES={
  20000190:'JesterWeapon',20000191:'JesterOverchargedWeapon',20000192:'JesterUltiExploding',
  20000193:'JesterUltiStunning',20000194:'JesterUltiPoisoning',20000195:'JesterUltiDamageArea',
  20000196:'JesterUltiHeal',20000198:'JesterGadgetSkillBoxBuddy',20000298:'JesterOverchargedUlti',
};
const same=(value,binding)=>value&&Object.entries(binding).every(([key,wanted])=>value[key]===wanted);
const idsOf=s=>s?.skillDataCandidates??(Number.isInteger(s?.skillDataId)?[s.skillDataId]:[]);
function sourceReady(object,model,assetVersion,primary){
  // The existing primary clock independently validates this exact geometry, idle/walk and primary sources.
  return assetVersion==='70.820.1'&&object?.kind==='character'&&!object.heroForm&&!object.shadowClone&&
    object.resourceId===BRAWLER&&object.skinOverride?.id===SKIN&&model?.brawlerId===BRAWLER&&model.skinId===SKIN&&model.confName==='JesterDefault'&&
    primary?.resourceId===BRAWLER&&primary.skinId===SKIN&&primary.sourceReference===true&&primary.complete===true&&
    same(model.clips?.superRecoil,CLIP)&&same(model.clips.superRecoil.animation,ANIMATION);
}
function metadataReady(data){
  return Object.entries(NAMES).every(([id,name])=>same(data?.[id],{name,castingTime:0,equipType:Number(id)<=20000191?1:Number(id)===20000198?5:Number(id)===20000298?3:2,
    behaviorType:Number(id)===20000196?15:0,overchargedVersionId:Number(id)===20000190?20000191:null,defaultSkin:'',attackAnimationSpeed:100}));
}
function secondaryTrigger(object,data){
  const s=object.renderState,skills=s.skills,allowed=[[20000190],[20000192,20000193,20000194,20000195,20000196],[20000298],[20000198]];
  if(s.field_a8!==3||s.hasFlags_240!==true||s.flag_2de!==true||s.flag_2df!==false||!Array.isArray(skills)||skills.length!==4||!metadataReady(data))return null;
  for(let index=0;index<4;index++){
    const skill=skills[index],ids=idsOf(skill);
    if(!skill||!Array.isArray(ids)||!ids.length||ids.some(id=>!allowed[index].includes(id))||
        !Number.isInteger(skill.field_10)||skill.field_10<0||!Number.isInteger(skill.field_14)||skill.field_14<0||
        skill.flag_21!==false||typeof skill.flag_22!=='boolean'||typeof skill.flag_26!=='boolean')return null;
  }
  const slot=s.flag_346?2:1,active=skills[slot];
  if(active.field_10<1||active.field_10>150||active.field_14!==150||active.flag_22!==s.flag_346||active.flag_26!==false||
      skills.some((skill,index)=>index!==slot&&skill.field_10!==0))return null;
  return {kind:'ultimate-skill',skillSlot:slot,skillCandidateIds:[...idsOf(active)],
    ...(Number.isInteger(active.skillDataId)?{receivedSkillId:active.skillDataId}:{}),nativeCurrentResolved:false};
}
function advance(layer,seconds){
  if(!layer)return null;
  let next={...layer},left=seconds;
  while(left>1e-12){const dt=Math.min(1/60,left);next=nativeCharacterAnimationStep(next,dt);left-=dt;}
  return next.fadeTo===0&&next.weight===0?null:next;
}
const sameFrame=(clock,frame,identity,generation,offset=0)=>clock?.complete===true&&clock.tick===frame.tick+offset&&
  clock.identity===identity&&clock.generation===generation;

/** Observe an independent superRecoil source layer without changing primary/BoxBuddy state or native main. */
export function advanceChesterUltimateRecoil({frame,object,model,primaryBefore,primaryAfter,previous,assetVersion,skillData,gadgetMain=null}){
  if(!sourceReady(object,model,assetVersion,primaryAfter)||frame?.complete!==true||frame.preview===true||
      !Number.isSafeInteger(frame.tick)||!Number.isFinite(frame.timeMs)||frame.timeMs<0||!(object.health>0))return null;
  const identity=primaryAfter.identity,generation=primaryAfter.generation;
  if(!sameFrame(primaryAfter,frame,identity,generation)||primaryAfter.timeMs!==frame.timeMs)return null;
  const continuous=clock=>sameFrame(clock,frame,identity,generation,-1)&&Number.isFinite(clock.timeMs)&&
    frame.timeMs>=clock.timeMs&&frame.timeMs-clock.timeMs<=1000;
  const prior=continuous(primaryBefore)?primaryBefore:null,old=continuous(previous)?previous:null;
  const common={resourceId:BRAWLER,skinId:SKIN,identity,generation,tick:frame.tick,timeMs:frame.timeMs,complete:true,frozen:primaryAfter.frozen};
  if(primaryAfter.frozen)return old?{...old,...common,fired:false,layer:old.layer?{...old.layer}:null}:null;
  const s=object.renderState,raw=characterFxRenderState(object);
  if(gadgetMain||!raw||raw.field_a8!==s.field_a8||!Number.isInteger(raw.field_d0)||raw.field_d0<0||raw.field_d0>63||
      s.flag_240!==false||s.flag_241!==false||s.flag_2df===true||typeof s.flag_346!=='boolean'||
      nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||
      (s.field_394!==undefined&&s.field_394!==0))return {...common,layer:null,fired:false};
  let layer=advance(old?.layer,old&&!old.frozen?(frame.timeMs-old.timeMs)/1000:0);
  let observedShotTick=old?.observedShotTick,observedShotTimeMs=old?.observedShotTimeMs,sourceTrigger=old?.sourceTrigger,recoilSideResetTick=old?.recoilSideResetTick;
  let fired=false;
  if(prior&&typeof prior.latch==='boolean'){
    const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
      alreadyTriggered:prior.latch,scheduledEffectMode:false,stasis:object.statusEffectState.stasis,stasisUpdateAnimation:object.statusEffectState.stasisUpdateAnimation});
    if(gate.immediateEffectRequested){
      const trigger=secondaryTrigger(object,skillData),edge=nativeCharacterRecoilEdge({viewElapsedMs:primaryAfter.viewMs,
        previousModelElapsedMs:prior.modelMs,controllerAvailable:true});
      if(trigger&&edge.recoilDue&&prior.hand===0&&Number.isSafeInteger(prior.handResetTick)&&prior.handResetTick<frame.tick){
        // Native27 uses this same reset/fade kernel; UltiLocksAttackAngle is false for this exact source.
        layer=nativeCharacterPrimaryRecoilStart(nativeNewCharacterAnimationLayer({animation:ANIMATION,csv:CSV}),
          {attackLocksAttackAngle:false,previousAimReference:[0,0]}).state;
        observedShotTick=frame.tick;observedShotTimeMs=frame.timeMs;sourceTrigger=trigger;recoilSideResetTick=prior.handResetTick;fired=true;
      }else if(!primaryAfter.fired){
        // A different unresolved dispatch cannot keep an unproven secondary pose alive.
        layer=null;sourceTrigger=undefined;recoilSideResetTick=undefined;
      }
    }
  }
  return {...common,layer,fired,observedShotTick,observedShotTimeMs,sourceTrigger,recoilSideResetTick};
}
export function chesterUltimateRecoilPayload(clock){
  return clock?.layer?{resourceId:BRAWLER,skinId:SKIN,sourceRole:'superRecoil',frozen:clock.frozen,layer:{...clock.layer},
    observedShotTick:clock.observedShotTick,observedShotTimeMs:clock.observedShotTimeMs,sourceTrigger:clock.sourceTrigger,
    recoilSideBasis:'observed-actor-state-reset',recoilSideResetTick:clock.recoilSideResetTick,
    basicSourceClipReference:true,originalDispatchHistoryRecovered:false,
    phase:'received-secondary-recoil-source-reference',aimPolicy:'existing-orientation-reference; native snap/blend not reconstructed'}:null;
}
export function sampleChesterUltimateRecoil(clock,extraSeconds=0){
  if(clock?.resourceId!==BRAWLER||clock.skinId!==SKIN||clock.sourceRole!=='superRecoil'||
      !Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
  const layer=advance(clock.layer,clock.frozen?0:extraSeconds);
  return layer?{role:'superRecoil',layer,elapsedSeconds:(layer.frame-layer.startFrame)/(layer.fps*layer.speed)}:null;
}
