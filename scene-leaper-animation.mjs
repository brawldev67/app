import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep} from './scene-character-animation.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
const f=Math.fround,RESOURCE=16000075,SKIN=29000738;
const CLIPS={
 attack:{nativeId:8,file:'mico_attack-0ebbaac56c61.glb.gz',csvName:'LeaperDefaultAttack',sourceColumn:'PrimarySkillAnim',source:'sc3d/mico_attack.glb',sourceSha256:'07accc40f0fa83a96f6546df2a452b28e1d4dada6e90388d9f39825eece37967',sha256:'395de3f446f52119c8f6ca8813b7cfa10c7fad6d4f152578f7612c4b0fb9cae5',startFrame:0,endFrame:30,speed:1,looping:false,priority:'3',animation:{firstFrame:0,lastFrame:27,frameRate:30,keyframeCount:28,staticPose:false},csv:{StartFrame:'',EndFrame:'30',Speed:'',Looping:'',FadingTimeMs:'250'}},
 super:{nativeId:25,file:'mico_super-bf870325d300.glb.gz',csvName:'LeaperDefaultUltiAttack',sourceColumn:'SecondarySkillAnim',source:'sc3d/mico_super.glb',sourceSha256:'49677384f460155891acd1740ac70497c12ee176d5ade31487ea7c4d9c2bc991',sha256:'872f805638084fd94054cc9c08ca739a474239638d6f1768f91b8a72c2dbb063',startFrame:1,endFrame:235,speed:1,looping:true,priority:'hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0',animation:{firstFrame:0,lastFrame:215,frameRate:30,keyframeCount:216,staticPose:false},csv:{StartFrame:'1',EndFrame:'235',Speed:'',Looping:'true',FadingTimeMs:''}}
};
CLIPS.superOvercharged={...CLIPS.super,nativeId:26,sourceColumn:'OverchargedSecondarySkillAnim'};
function sourceClip(model,role){const a=model?.clips?.[role],b=CLIPS[role];if(!a||!b)return null;
 if(!['file','csvName','sourceColumn','source','sourceSha256','sha256','startFrame','endFrame','speed','looping','priority'].every(k=>a[k]===b[k])||!Object.keys(b.animation).every(k=>a.animation?.[k]===b.animation[k]))return null;return b;}
function sourceModel(object,model){return object?.kind==='character'&&object.resourceId===RESOURCE&&object.skinOverride?.id===SKIN&&!object.heroForm&&!object.shadowClone&&
 model?.brawlerId===RESOURCE&&model.skinId===SKIN&&model.confName==='LeaperDefault'&&model.geo?.file==='mico_geo-23d9847dc8ef.glb.gz'&&
 model.geo.sha256==='675eb1632ea73a324fd7368449ab79914d1d32252f0d7878e49c9cb8ec92a48d'&&
 model.clips?.idle?.csvName==='LeaperDefaultIdle'&&model.clips.idle.sha256==='c6161c1388bb703d22aa59db71d7def24d5b99299e63afb675ea2c1dc9cd1054'&&
 model.animationContext?.characterType===0&&model.animationContext.uniqueProperty===21&&model.animationContext.weaponSkillId===20000231&&model.animationContext.hasSkillOverrides===false&&object.renderState?.characterType===0;}
function exactSkill(skill,id,data,equip,behavior,casting){const ids=skill?.skillDataCandidates??(Number.isInteger(skill?.skillDataId)?[skill.skillDataId]:[]),asset=data?.[id];
 return ids.length>0&&ids.every(v=>v===id)&&Number.isInteger(skill.field_10)&&skill.field_10>=0&&typeof skill.flag_21==='boolean'&&typeof skill.flag_22==='boolean'&&typeof skill.flag_26==='boolean'&&
 asset?.equipType===equip&&asset.behaviorType===behavior&&asset.castingTime===casting&&asset.defaultSkin===''&&asset.attackAnimationSpeed===100&&asset.overchargedVersionId===null;}
/** Exact initial Leaper requests only. Missing observations remain unknown. */
export function selectLeaperAnimation(object,model,data){
 if(!sourceModel(object,model)||object.statusEffectState?.stasis!==false)return null;const s=object.renderState,slots=s.skills;
 const noGadget=s.hasFlags_240===false?s.flag_240===false:s.hasFlags_240===true&&s.flag_2df===false;
 if(!noGadget||s.flag_241!==false||typeof s.flag_346!=='boolean'||
 nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||!Array.isArray(slots)||
 !exactSkill(slots[0],20000231,data,1,2,0)||!exactSkill(slots[1],20000232,data,2,19,1000)||
 slots.slice(2).some(x=>x&&(x.field_10!==0||x.flag_21!==false)))return null;
 const weapon=slots[0],ultimate=slots[1];let role,elapsedMs=0,durationMs=0,phase;
 if(s.flag_240===true){
  if(s.hasFlags_240!==true||s.field_a8!==1||s.field_250!==18||s.field_254!==1||!Number.isInteger(s.field_2e8_wire)||s.field_2e8_wire<0||s.field_2e8_wire>255||
      weapon.field_10!==0||weapon.flag_21!==false||ultimate.field_10!==0||ultimate.flag_21!==false)return null;
  role='attack';elapsedMs=s.field_2e8_wire*50;phase='charge';
 }else{
  if(s.flag_240!==false||![0,1].includes(s.field_a8)||weapon.field_10!==0||weapon.flag_21!==false||
      ultimate.field_14!==6000||ultimate.field_10<1||ultimate.field_10>ultimate.field_14||typeof (s.flag_347??s.flag_346)!=='boolean')return null;
  role=(s.flag_347??s.flag_346)?'superOvercharged':'super';phase=ultimate.flag_21?'casting':'flight';
  if(phase==='flight'){durationMs=ultimate.field_14;elapsedMs=ultimate.field_14-ultimate.field_10;}
 }
 const clip=sourceClip(model,role);if(!clip)return null;
 return {role,nativeId:clip.nativeId,nativeMainId:clip.nativeId,reason:'native-Leaper-'+phase,leaperNativeMain:true,leaperPhase:phase,
   skillCandidateIds:[role==='attack'?20000231:20000232],effectiveSkillIds:[role==='attack'?20000231:20000232],
   startCatchupMs:elapsedMs,durationMs,speedOverride:0,renderAttackFlag:false,nextWalkModel1e1:role==='attack'?object.playerIndex===-1:false};
}
function step(layer,seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>60)throw Error('Bounded Leaper animation delta required');let next={...layer},left=seconds;while(left>1e-12){const dt=Math.min(1/60,left);next=nativeCharacterAnimationStep(next,dt);left-=dt;}return next;}
function elapsed(layer){return Math.max(0,(layer.frame-layer.startFrame)/(layer.fps));}
function validObservation(frame,object,model,assetVersion,generation){return assetVersion==='70.820.1'&&sourceModel(object,model)&&Number.isInteger(object.health)&&object.health>0&&
 [object.objectId,object.playerIndex,object.teamIndex,frame?.tick].every(Number.isSafeInteger)&&frame.complete===true&&frame.preview!==true&&Number.isFinite(frame.timeMs)&&frame.timeMs>=0&&
 (typeof generation==='number'&&Number.isFinite(generation)||typeof generation==='string'&&generation.length>0)&&
 (object.statusEffectState?.stasis===false||object.statusEffectState?.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false);}
function observationIdentity(object){return [object.objectId,object.resourceId,object.playerIndex,object.teamIndex,object.skinOverride.id].join(':');}
function continuousObservation(previous,frame,object,generation){return previous?.complete===true&&previous.tick===frame.tick-1&&previous.generation===generation&&previous.identity===observationIdentity(object)&&
 Number.isFinite(previous.timeMs)&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000;}
export function leaperObservedHyperLatch({frame,object,model,previous,generation,assetVersion}){
 if(assetVersion!=='70.820.1'||!sourceModel(object,model))return Boolean(previous?.hyperLatch||object.renderState?.flag_346);
 const known=validObservation(frame,object,model,assetVersion,generation)&&continuousObservation(previous?.leaperClock,frame,object,generation);
 return Boolean((known?previous?.hyperLatch:false)||object.renderState?.flag_346);
}
/** Only the displayed main's source clock. Fade weights/recoil/original phase are not inferred. */
export function advanceLeaperAnimationClock({frame,object,model,selection,previous,generation,assetVersion}){
 if(!validObservation(frame,object,model,assetVersion,generation))return null;
 const identity=observationIdentity(object),continuous=continuousObservation(previous,frame,object,generation);
 const old=continuous?previous:null,frozen=object.statusEffectState?.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
 if(frozen&&!old)return null;
 const base={identity,generation,tick:frame.tick,timeMs:frame.timeMs,complete:true,frozen,active:false,nativeId:1,speeds:{...(old?.speeds??{})}};
 if(frozen)return {...old,...base,active:old.active,nativeId:old.nativeId,role:old.role,layer:old.layer?{...old.layer}:undefined,elapsedSeconds:old.elapsedSeconds,rate:old.rate};
 if(!selection?.leaperNativeMain){
  if(!['idle','walk'].includes(selection?.role))return null;
  return base;
 }
 const clip=sourceClip(model,selection.role);if(!clip||selection.nativeId!==clip.nativeId||!Number.isInteger(selection.startCatchupMs)||!Number.isInteger(selection.durationMs))return null;
 let layer;
 if(old?.active&&old.nativeId===selection.nativeId&&old.role===selection.role){layer=step(old.layer,old.frozen?0:(frame.timeMs-old.timeMs)/1000);}
 else{
  layer=nativeNewCharacterAnimationLayer(clip);layer={...layer,weight:1,fadeFrom:1,fadeTo:1,fadeProgress:1,fadeRate:1,speed:old?.speeds?.[selection.nativeId]??layer.speed};
  if(selection.durationMs>0){const seconds=f(f(selection.durationMs)*f(.001)),span=(layer.endFrame+Number(layer.looping)-layer.startFrame)&65535;layer.speed=layer.fps>0?f(f(span)/f(layer.fps*seconds)):0;}
  if(selection.startCatchupMs>0)layer=nativeCharacterAnimationStep(layer,f(f(selection.startCatchupMs)*f(.001)));
 }
 base.speeds[selection.nativeId]=layer.speed;
 return {...base,active:true,nativeId:selection.nativeId,role:selection.role,layer,elapsedSeconds:elapsed(layer),rate:layer.speed};
}
export function leaperClockPayload(clock){return clock?.active?{nativeId:clock.nativeId,role:clock.role,layer:{...clock.layer},sourceSpeed:1,phase:'native-source-clock-on-observed-reference'}:null;}
export function sampleLeaperAnimationClock(clock,extraSeconds=0){
 if(!clock||!CLIPS[clock.role]||clock.nativeId!==CLIPS[clock.role].nativeId||clock.sourceSpeed!==1||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
 const layer=step(clock.layer,extraSeconds);return {frame:layer.frame,elapsedSeconds:elapsed(layer),rate:layer.speed};
}
