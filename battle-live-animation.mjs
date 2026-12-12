import {CHARACTER_ANIMATION_REFERENCE as REFERENCE} from './battle-character-animation-timeline.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,
  nativeCharacterAnimationMainTransition,nativePennyRicoMainAnimationInputs} from './scene-character-animation.mjs';
import {nativeCharacterWalkBaseScale,nativeCharacterWalkVelocityStep,nativeCharacterWalkLayerUpdate} from './scene-character-walk.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeRecordedRicoGadgetMainInputs} from './scene-rico-gadget-animation.mjs';
import {nativeRecordedEmptyDeployInputs,nativeMissingDeployTransition,recordedEmptyDeploySource} from './scene-empty-deploy-animation.mjs';
import {nativeRecordedSuperMainInputs,nativeSuperMainTransition} from './scene-hero-super-animation.mjs';
import {nativeRecordedPushbackMainInputs,nativeNewPushbackAnimationLayer,nativePushbackMainTransition} from './scene-hero-pushback-animation.mjs';
import {prepareLiveAmberAnimation,isDefaultAmber,amberMainInputs,amberMainTransition,newAmberRecoil,advanceAmberRecoil} from './battle-live-amber-animation.mjs';

const f=Math.fround,keyOf=o=>`${o.resourceId}:${o.skinOverride?.id}`;
const unsupported=reason=>({supported:false,reason});
function selectionInputs(object,profile){
  const raw=object.renderState,evidence=object.animationEvidence;
  if(!raw||!evidence||evidence.basicSourceClipReference||object.statusEffectState?.stasis!==false)return unsupported('missing-or-stasis-context');
  const id=evidence.nativeMainId??evidence.nativeId;
  if(profile.liveAmber&&isDefaultAmber(object))return amberMainInputs(object,id);
  const inputs={resourceId:object.resourceId,skinId:object.skinOverride?.id,health:object.health,actorState:raw.field_a8,
    hasFlags240:raw.hasFlags_240,flag240:raw.flag_240,flag241:raw.flag_241,
    flag2df:raw.hasFlags_240===false?REFERENCE.absentFlag2df:raw.flag_2df,ownUltimate:raw.flag_2de,
    characterOvercharged:raw.flag_346,hasField424:raw.hasField_424,
    field424:nativeCharacterField424Observation({hasField424:raw.hasField_424,field424:raw.field_424}),
    field394:raw.field_394??REFERENCE.field394,skills:raw.skills};
  if(id===4){const binding=profile.pushbackAnimationOverlay?.sourceBindings?.[inputs.skinId];
    if(binding)return nativeRecordedPushbackMainInputs(inputs,binding,profile.sourceSkills);}
  if(id===25){const binding=profile.superAnimationOverlay?.sourceBindings?.[inputs.skinId];
    if(binding)return nativeRecordedSuperMainInputs(inputs,binding,profile.sourceSkills);}
  if(id===5)return nativeRecordedEmptyDeployInputs(inputs,recordedEmptyDeploySource(profile,inputs.skinId));
  if(evidence.nativeChargeBranch)return {supported:true,nativeMainId:id,renderAttackFlag:evidence.renderAttackFlag,
    elapsedMs:evidence.startCatchupMs,durationMs:evidence.durationMs,speedOverride:evidence.speedOverride,nextWalkModel1e1:evidence.nextWalkModel1e1};
  if([16000019,16000004].includes(object.resourceId)){
    const gadget=nativeRecordedRicoGadgetMainInputs(inputs,profile.sourceSkills);
    const result=gadget.supported?gadget:nativePennyRicoMainAnimationInputs(inputs,profile.sourceSkills);
    return {...result,...(result.supported&&![1,8,16].includes(id)?unsupported('main-id-outside-clock-scope'):{}),nativeMainId:id,nextWalkModel1e1:true};
  }
  return id===1?{supported:true,nativeMainId:1,renderAttackFlag:false,elapsedMs:0,durationMs:0,speedOverride:0,nextWalkModel1e1:true}
    :unsupported('live-main-transition-context-unavailable');
}

// Uses source-bound clip data and the already-audited native layer kernels.
// No profile recordingBinding or saved recoil/event list is consumed.
export class LiveNativeAnimationState{
  static async create(animation,manifest,scene){
    await prepareLiveAmberAnimation(animation,scene,manifest);
    return new LiveNativeAnimationState(animation,manifest);
  }
  constructor(animation,manifest){
    this.animation=animation;this.profile=animation.enabled?animation.profile:null;this.active=new Map();this.sources=new Map();
    this.history={status:'native-layer-kernels-with-live-reference-history',lifetimes:[],byTick:new Map(),frameTimes:new Map(),
      referenceContext:{...REFERENCE,clock:'received adjacent observations with bounded 1/60 subdivisions; no future frame required',
        recoil:'not connected: source projectile/fire-event producer required; saved recording event lists are not used'}};
    this.diagnostics={status:this.profile?'ready':'source-profile-unavailable',observations:0,updates:0,sourceBoundSkins:[],fallbackReasons:{},
      originalPhaseRecovered:false,originalRenderHistoryRecovered:false,recoilEventsConnected:false,recordingEventsUsed:false};
    if(this.profile)for(const clip of this.profile.clips){const model=manifest.models?.[clip.skinId],spec=model?.clips?.[clip.role];
      if(model?.brawlerId!==clip.resourceId||spec?.source!==clip.source||spec.sourceSha256!==clip.sourceSha256||spec.sha256!==clip.preparedSha256)continue;
      const key=`${clip.resourceId}:${clip.skinId}`,clips=this.sources.get(key)??new Map();clips.set(clip.nativeId,clip);this.sources.set(key,clips);}
    for(const [key,clips]of this.sources){const skinId=Number(key.split(':')[1]),walk=this.profile.walkSources?.[skinId];
      if(![1,2,8,16].every(id=>clips.has(id))||!walk)this.sources.delete(key);else this.diagnostics.sourceBoundSkins.push(skinId);}
    if(this.profile?.liveAmber){
      this.diagnostics.recoilEventsConnected=true;this.diagnostics.recoilSourceSkins=[29000207];
      this.diagnostics.amberPrimaryRecoilStarts=0;this.diagnostics.amberSuperRecoilStarts=0;
      this.history.referenceContext.recoil='Default Amber consumes the received immediate-shot latch; other live skins retain their existing recoil scope';
    }
    animation.history=this.history;animation.diagnostics.liveLayers=this.diagnostics;
  }
  _create(object,frame,clips){
    const skinId=object.skinOverride.id,walk=this.profile.walkSources[skinId],ids=[1,2,8,16];
    if(clips.has(25)&&clips.has(27))ids.push(25,27);if(clips.has(4)&&ids.includes(25))ids.push(4);
    const amber=this.profile.liveAmber&&isDefaultAmber(object);
    if(amber)ids.push(26);
    const layers=Object.fromEntries(ids.map(id=>[id,id===4?nativeNewPushbackAnimationLayer(clips.get(id)):nativeNewCharacterAnimationLayer(clips.get(id))]));
    layers[1]=nativeCharacterAnimationFade(layers[1],'in',0);
    const life={key:keyOf(object),objectId:object.objectId,skinId,startTimeMs:frame.timeMs,firstTick:frame.tick,removalTimeMs:null,
      clips,ids,walk,baseScale:nativeCharacterWalkBaseScale(walk.characterScalePercent),layers,mainId:1,model1e1:true,model244:0,
      ...(amber?{amberRecoil:newAmberRecoil()}:{}),
      model23c:0,holdId:1,previousPosition:[-1,-1,-1],speedSamples:[0,0,0,0],samples:[],previous:null};
    this.history.lifetimes.push(life);return life;
  }
  _advance(life,observation,position,timeMs,deltaSeconds){
    const {object,selection}=observation,raw=object.renderState,dt=f(deltaSeconds);
    life.model244=f(life.model244-dt);life.model23c=f(life.model23c-dt);
    if(dt>0){const velocity=nativeCharacterWalkVelocityStep({previousPosition:life.previousPosition,previousSamples:life.speedSamples,
      logicPosition:position,deltaSeconds:dt});life.speedSamples=velocity.speedSamples;life.previousPosition=velocity.positionAfter;}
    else if(life.previousPosition[0]<0)life.previousPosition=position.map(f);
    const walkKnown=Number.isInteger(object.movementSpeed)&&typeof raw?.flag_27e==='boolean'&&Number.isInteger(raw.field_a8);
    if(walkKnown)life.layers[2]=nativeCharacterWalkLayerUpdate(life.layers[2],{speedSamples:life.speedSamples,model244:life.model244,
      currentScale1f0:life.baseScale,baseScale1f4:life.baseScale,actorSpeed248:object.movementSpeed,actorState:raw.field_a8,
      uniqueProperty:life.walk.uniqueProperty,chargeUpType:life.walk.chargeUpType,chargeUpCounter358:life.walk.chargeUpType===0?0:raw.field_358,
      model1e1:life.model1e1,flag27e:raw.flag_27e,componentType3Value:REFERENCE.componentType3Value},life.clips.get(2));
    let transition=null;
    if(selection.supported){life.model1e1=selection.nextWalkModel1e1;
      if(object.animationEvidence.nativeChargeBranch)life.holdId=selection.nativeMainId;
      if(selection.nativeMainId!==life.holdId)life.model244=0;
      if(life.mainId!==selection.nativeMainId)transition={oldId:life.mainId,newId:selection.nativeMainId,
        elapsedMs:selection.elapsedMs,durationMs:selection.durationMs,speedOverride:selection.speedOverride};
    }else{if(life.mainId===8||life.amberRecoil&&life.mainId!==1)life.layers[life.mainId]=nativeCharacterAnimationFade(life.layers[life.mainId],'out',-1);life.mainId=1;life.model1e1=true;}
    const recoil=life.amberRecoil?advanceAmberRecoil(life,observation,dt):null;
    if(recoil===16)this.diagnostics.amberPrimaryRecoilStarts++;
    if(recoil===27)this.diagnostics.amberSuperRecoilStarts++;
    if(transition){
      life.layers=life.amberRecoil?amberMainTransition(life.layers,transition)
        :life.ids.includes(4)&&(transition.oldId===4||transition.newId===4)?nativePushbackMainTransition(life.layers,transition)
        :transition.oldId===5||transition.newId===5?nativeMissingDeployTransition(life.layers,{...transition,deployLayerAvailable:false})
        :transition.oldId===25||transition.newId===25?nativeSuperMainTransition(life.layers,transition):nativeCharacterAnimationMainTransition(life.layers,transition);
      life.mainId=transition.newId;
    }
    for(const id of life.ids)life.layers[id]=nativeCharacterAnimationStep(life.layers[id],dt);
    const sample={timeMs:timeMs-life.startTimeMs,sourceTick:observation.tick,supported:selection.supported&&walkKnown,
      fallbackReason:selection.reason??(walkKnown?null:'walk-input-missing'),mainId:selection.missingMainLayer?1:selection.nativeMainId,
      layers:Object.fromEntries(life.ids.map(id=>[life.clips.get(id).role,{...life.layers[id],nativeId:id,role:life.clips.get(id).role}])),
      viewRecoilMs:life.amberRecoil?.viewMs??-1,modelRecoilMs:life.amberRecoil?.modelMs??1000000,recoilStarted:recoil===16,superRecoilStarted:recoil===27,model1e1:life.model1e1,
      model244:life.model244,model23c:life.model23c,speedSamples:[...life.speedSamples],logicPosition:position,
      phaseRecovered:false,initialization:'declared-live-reference',recoilEventInput:life.amberRecoil?'observed-immediate-shot':'unavailable'};
    life.samples.push(sample);this.diagnostics.updates++;
  }
  append(frame){
    const bound=new Map(),current=new Map();this.history.frameTimes.set(frame.tick,frame.timeMs);
    if(frame.complete!==false&&this.profile)for(const object of frame.objects){
      const clips=this.sources.get(keyOf(object));if(object.kind!=='character'||!clips||!object.renderState)continue;
      const position=['x','y','z'].map(k=>object.position?.[k]);if(!position.every(Number.isFinite))continue;
      let life=this.active.get(object.objectId),prior=life?.previous;
      if(life&&(life.key!==keyOf(object)||prior.tick!==frame.tick-1||frame.timeMs-prior.timeMs>1000||prior.object.health<=0&&object.health>0)){
        life.removalTimeMs=frame.timeMs;life=null;prior=null;}
      if(!life)life=this._create(object,frame,clips);
      let selection;try{selection=selectionInputs(object,this.profile);}catch(error){selection=unsupported(error.message);}
      const observation={object,selection,tick:frame.tick,timeMs:frame.timeMs};
      try{
        if(!prior)this._advance(life,observation,position,frame.timeMs,0);
        else{
          const span=frame.timeMs-prior.timeMs,steps=Math.max(1,Math.ceil(span/(1000/60))),dt=span/steps/1000;
          const a=['x','y','z'].map(k=>prior.object.position[k]);
          const interpolate=span>0&&span<=150&&prior.object.health>0&&object.health>0&&Math.hypot(position[0]-a[0],position[1]-a[1])<=12000*span/1000;
          for(let step=1;step<=steps;step++){const last=step===steps,timeMs=last?frame.timeMs:prior.timeMs+span*step/steps;
            const p=last?position:interpolate?a.map((v,i)=>Math.round(v+(position[i]-v)*step/steps)):a;
            this._advance(life,last?observation:prior,p,timeMs,dt);}
        }
      }catch(error){selection=unsupported(error.message);life.samples.push({timeMs:frame.timeMs-life.startTimeMs,sourceTick:frame.tick,
        supported:false,fallbackReason:error.message,layers:{},speedSamples:[],recoilStarted:false});}
      if(!selection.supported)this.diagnostics.fallbackReasons[selection.reason]=(this.diagnostics.fallbackReasons[selection.reason]??0)+1;
      life.previous=observation;bound.set(object.objectId,life);current.set(object.objectId,life);this.diagnostics.observations++;
    }
    for(const [id,life]of this.active)if(!current.has(id))life.removalTimeMs=frame.timeMs;
    this.active=current;this.history.byTick.set(frame.tick,bound);
  }
  prune(removed,firstTimeMs){
    for(const row of removed){this.history.frameTimes.delete(row.tick);this.history.byTick.delete(row.tick);}
    this.history.lifetimes=this.history.lifetimes.filter(life=>life.removalTimeMs===null||life.removalTimeMs>=firstTimeMs);
    for(const life of this.history.lifetimes){let count=0;while(count+1<life.samples.length&&life.samples[count+1].timeMs+life.startTimeMs<firstTimeMs)count++;
      if(count)life.samples.splice(0,count);}
  }
}
