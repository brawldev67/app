import {nativeRecordedPushbackMainInputs,nativeNewPushbackAnimationLayer,nativePushbackMainTransition} from './scene-hero-pushback-animation.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,
  nativeCharacterAnimationMainTransition,nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge,
  nativeCharacterPrimaryRecoilStart,nativePennyRicoMainAnimationInputs} from './scene-character-animation.mjs';
import {nativeCharacterWalkBaseScale,nativeCharacterWalkVelocityStep,nativeCharacterWalkLayerUpdate} from './scene-character-walk.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeRecordedRicoGadgetMainInputs} from './scene-rico-gadget-animation.mjs';
import {nativeRecordedEmptyDeployInputs,nativeMissingDeployTransition,recordedEmptyDeploySource} from './scene-empty-deploy-animation.mjs';
import {nativeRecordedSuperMainInputs,nativeSuperMainTransition,nativeSuperRecoilChoice,nativeSuperRecoilStart,nativeSuperViewSnapRequest} from './scene-hero-super-animation.mjs';

const f=Math.fround,scopedIds=new Set([1,8,16]);
const keyOf=object=>`${object.resourceId}:${object.skinOverride?.id}`;
export const CHARACTER_ANIMATION_REFERENCE=Object.freeze({
  initialization:'source constructor phase at each first observed lifetime; original midmatch history is unavailable',
  clock:'source observation times with at most 1/60 second subdivisions; deterministic seek-independent reference',
  positions:'adjacent observed integer positions interpolated then rounded for the native velocity kernel',
  initialMainId:1,initialViewRecoilMs:-1,initialModelRecoilMs:1000000,initialWalkModel1e1:true,initialModel244:0,
  currentScale:'source constructor baseScale reference; currentScale1f0 full producer not recovered',
  componentType3Value:null,componentPolicy:'explicit absent-lookup reference; not a statement about recorded components',
  field394:0,field394Policy:'explicit zero-overlay reference when this non-transmitted context is absent',
  absentFlag2df:false,flag2dfPolicy:'explicit ordinary reference when hasFlags240 is false; raw missing value remains missing',
  emptyDeploy:'requestedNativeId/nativeMainStateId5 names the native request/cache; mainId1 names the available default layer. No layer5 or idle restart is created.',
  originalRenderHistoryRecovered:false,originalPhaseRecovered:false,multiLayerTransformParity:false
});

function selectionInputs(object,profile){
  const raw=object.renderState,selection=object.animationEvidence;
  if(!raw||!selection||object.statusEffectState?.stasis!==false)return {supported:false,reason:'missing-or-stasis-context'};
  const id=selection.nativeMainId??selection.nativeId;
  if(id===4&&profile.pushbackAnimationOverlay?.format==='bsinfo-recorded-hero-pushback-animation-overlay'){
    const pushback=nativeRecordedPushbackMainInputs({resourceId:object.resourceId,skinId:object.skinOverride?.id,actorState:raw.field_a8,
      flag241:raw.flag_241,flag240:raw.flag_240,hasFlags240:raw.hasFlags_240,characterOvercharged:raw.flag_346,
      hasField424:raw.hasField_424,field424:nativeCharacterField424Observation({hasField424:raw.hasField_424,field424:raw.field_424}),
      field394:raw.field_394??CHARACTER_ANIMATION_REFERENCE.field394,skills:raw.skills},profile.pushbackAnimationOverlay.sourceBindings?.[object.skinOverride?.id],profile.sourceSkills);
    if(pushback.supported&&profile.clips.some(row=>row.skinId===object.skinOverride.id&&row.nativeId===4))return pushback;
  }
  if(id===25&&profile.superAnimationOverlay?.format==='bsinfo-three-hero-super-animation-overlay'){
    const superInput=nativeRecordedSuperMainInputs({resourceId:object.resourceId,skinId:object.skinOverride?.id,actorState:raw.field_a8,
      hasFlags240:raw.hasFlags_240,ownUltimate:raw.flag_2de,flag240:raw.flag_240,flag241:raw.flag_241,flag2df:raw.flag_2df,
      characterOvercharged:raw.flag_346,hasField424:raw.hasField_424,field424:nativeCharacterField424Observation({hasField424:raw.hasField_424,field424:raw.field_424}),
      field394:raw.field_394??CHARACTER_ANIMATION_REFERENCE.field394,skills:raw.skills},profile.superAnimationOverlay.sourceBindings?.[object.skinOverride?.id],profile.sourceSkills);
    if(superInput.supported&&profile.clips.some(row=>row.skinId===object.skinOverride.id&&row.nativeId===25)&&profile.clips.some(row=>row.skinId===object.skinOverride.id&&row.nativeId===27))return superInput;
  }
  if(id===5){
    const source=recordedEmptyDeploySource(profile,object.skinOverride?.id),deploy=nativeRecordedEmptyDeployInputs({
      resourceId:object.resourceId,skinId:object.skinOverride?.id,health:object.health,actorState:raw.field_a8,
      flag240:raw.flag_240,flag241:raw.flag_241,flag2df:raw.hasFlags_240===false?CHARACTER_ANIMATION_REFERENCE.absentFlag2df:raw.flag_2df,
      characterOvercharged:raw.flag_346,field394:raw.field_394??CHARACTER_ANIMATION_REFERENCE.field394,hasField424:raw.hasField_424,
      field424:nativeCharacterField424Observation({hasField424:raw.hasField_424,field424:raw.field_424}),skills:raw.skills},source);
    if(deploy.supported)return deploy;
  }
  if(selection.nativeChargeBranch)return {supported:true,nativeMainId:id,renderAttackFlag:selection.renderAttackFlag,
    elapsedMs:selection.startCatchupMs,durationMs:selection.durationMs,speedOverride:selection.speedOverride,
    nextWalkModel1e1:selection.nextWalkModel1e1};
  if([16000019,16000004].includes(object.resourceId)){
    const projection={resourceId:object.resourceId,skinId:object.skinOverride?.id,
      actorState:raw.field_a8,hasFlags240:raw.hasFlags_240,flag240:raw.flag_240,flag241:raw.flag_241,
      flag2df:raw.hasFlags_240===false?CHARACTER_ANIMATION_REFERENCE.absentFlag2df:raw.flag_2df,
      characterOvercharged:raw.flag_346,field394:raw.field_394??CHARACTER_ANIMATION_REFERENCE.field394,
      field424:nativeCharacterField424Observation({hasField424:raw.hasField_424,field424:raw.field_424}),skills:raw.skills};
    const recordedGadget=nativeRecordedRicoGadgetMainInputs(projection,profile.sourceSkills);
    const input=recordedGadget.supported?recordedGadget:nativePennyRicoMainAnimationInputs(projection,profile.sourceSkills);
    return {...input,...(input.supported&&!scopedIds.has(id)?{supported:false,reason:'main-id-outside-clock-scope'}:{}),nativeMainId:id,nextWalkModel1e1:true};
  }
  if(!scopedIds.has(id))return {supported:false,reason:'main-id-outside-clock-scope',nativeMainId:id};
  // Mortis ordinary idle/walk uses the existing native main selector. Its
  // primary charge has its own helper above; ultimate/recoil events are absent.
  return id===1?{supported:true,nativeMainId:1,renderAttackFlag:false,elapsedMs:0,durationMs:0,speedOverride:0,nextWalkModel1e1:true}
    :{supported:false,reason:'Mortis-event-outside-primary-charge-scope',nativeMainId:id};
}

function referencePosition(before,after,timeMs){
  const a=before.object.position,b=after?.object.position,span=after?after.timeMs-before.timeMs:0;
  const fraction=span>0&&span<=150&&after.tick===before.tick+1&&before.object.health>0&&after.object.health>0&&
    Math.hypot(b.x-a.x,b.y-a.y)<=12000*span/1000?Math.max(0,Math.min(1,(timeMs-before.timeMs)/span)):0;
  return ['x','y','z'].map(key=>Math.round(a[key]+(fraction?(b[key]-a[key])*fraction:0)));
}

export function buildCharacterAnimationReference(timeline,profile){
  const b=profile.recordingBinding;
  if(timeline.source?.recordingSha256!==b.sourceSha256||timeline.source.sourceFiles?.find(row=>row.role==='decoded')?.sha256!==b.decodedSourceSha256||
      timeline.mapId!==b.mapId||timeline.gameMode!==b.mode||timeline.frames[0]?.tick!==b.firstTick||timeline.frames.at(-1)?.tick!==b.lastTick)
    return {status:'recording-not-bound',lifetimes:[],byTick:new Map(),frameTimes:new Map()};
  const sources=new Map();for(const clip of profile.clips){const key=`${clip.resourceId}:${clip.skinId}`;if(!sources.has(key))sources.set(key,new Map());sources.get(key).set(clip.nativeId,clip);}
  const active=new Map(),lifetimes=[],byTick=new Map(),frameTimes=new Map(),eventsByTick=new Map(),superEventsByTick=new Map();
  for(const event of profile.primaryRecoilEvents.events){if(!eventsByTick.has(event.tick))eventsByTick.set(event.tick,new Set());eventsByTick.get(event.tick).add(event.objectId);}
  if(profile.superAnimationOverlay?.format==='bsinfo-three-hero-super-animation-overlay')for(const event of profile.superAnimationOverlay.recoilEvents){
    if(event.nativeRecoilId!==27||event.role!=='superRecoil'||event.nativeOwnUltimate!==true||event.immediateParentSkillReference!==null||event.viewB64Reference!==0||event.model330Reference!==null||eventsByTick.get(event.tick)?.has(event.objectId))throw Error('Super recoil source event differs');
    if(!superEventsByTick.has(event.tick))superEventsByTick.set(event.tick,new Map());if(superEventsByTick.get(event.tick).has(event.objectId))throw Error('Duplicate Super recoil source event');
    superEventsByTick.get(event.tick).set(event.objectId,event);
  }
  let observations=0,updates=0,recoilStarts=0,mainStarts=0,superRecoilStarts=0,superMainStarts=0,pushbackMainStarts=0;const fallbackReasons={};
  for(const frame of timeline.frames){
    const present=new Set(),bound=new Map();frameTimes.set(frame.tick,frame.timeMs);
    for(const object of frame.objects??[]){
      const key=keyOf(object);if(object.kind!=='character'||!sources.has(key))continue;
      present.add(object.objectId);let life=active.get(object.objectId);
      if(life&&life.key!==key){life.removalTimeMs=frame.timeMs;active.delete(object.objectId);life=null;}
      if(!life){life={key,objectId:object.objectId,skinId:object.skinOverride.id,startTimeMs:frame.timeMs,firstTick:frame.tick,removalTimeMs:null,
        observations:[],samples:[],clips:sources.get(key)};lifetimes.push(life);active.set(object.objectId,life);}
      const selection=selectionInputs(object,profile);if(!selection.supported)fallbackReasons[selection.reason]=(fallbackReasons[selection.reason]??0)+1;
      life.observations.push({timeMs:frame.timeMs,tick:frame.tick,object,selection});bound.set(object.objectId,life);observations++;
    }
    for(const [id,life]of active)if(!present.has(id)){life.removalTimeMs=frame.timeMs;active.delete(id);}
    byTick.set(frame.tick,bound);
  }
  for(const life of lifetimes){
    const sourceWalk=profile.walkSources[life.skinId],baseScale=nativeCharacterWalkBaseScale(sourceWalk.characterScalePercent);
    const superBinding=profile.superAnimationOverlay?.format==='bsinfo-three-hero-super-animation-overlay'?profile.superAnimationOverlay.sourceBindings?.[life.skinId]:null,
      superEnabled=Boolean(superBinding&&life.clips.has(25)&&life.clips.has(27)),
      pushbackBinding=profile.pushbackAnimationOverlay?.format==='bsinfo-recorded-hero-pushback-animation-overlay'?profile.pushbackAnimationOverlay.sourceBindings?.[life.skinId]:null,
      pushbackEnabled=Boolean(superEnabled&&pushbackBinding&&life.clips.has(4)),layerIds=pushbackEnabled?[1,2,8,25,16,4,27]:superEnabled?[1,2,8,25,16,27]:[1,2,8,16];
    let layers=Object.fromEntries(layerIds.map(id=>[id,id===4?nativeNewPushbackAnimationLayer(life.clips.get(id)):nativeNewCharacterAnimationLayer(life.clips.get(id))])),mainId=1,
      model1e1=true,model244=0,holdId=1,model23c=0,previousPosition=[-1,-1,-1],speedSamples=[0,0,0,0],
      viewRecoilMs=-1,modelRecoilMs=1000000,aimReference=[0,0],superSnapSequence=0,latestSuperViewSnap=null;
    layers[1]=nativeCharacterAnimationFade(layers[1],'in',0);
    const advance=(observation,after,timeMs,deltaSeconds,atObservation)=>{
      const {object,selection}=observation,raw=object.renderState,dt=f(deltaSeconds),logicPosition=referencePosition(observation,after,timeMs);
      const fire=atObservation&&eventsByTick.get(observation.tick)?.has(object.objectId)===true;
      const superCue=atObservation&&superEnabled?superEventsByTick.get(observation.tick)?.get(object.objectId):null;
      if(superCue&&(superCue.skinId!==object.skinOverride.id||superCue.resourceId!==object.resourceId||!selection.supported||selection.nativeMainId!==25||object.health<=0))throw Error(`Super recoil cue differs at tick ${observation.tick}, object ${object.objectId}: ${selection.reason??selection.nativeMainId}`);
      viewRecoilMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewRecoilMs,immediateFire:fire||Boolean(superCue),deltaSeconds:dt}).elapsedMs;
      model244=f(model244-dt);model23c=f(model23c-dt);
      if(dt>0){const velocity=nativeCharacterWalkVelocityStep({previousPosition,previousSamples:speedSamples,logicPosition,deltaSeconds:dt});
        speedSamples=velocity.speedSamples;previousPosition=velocity.positionAfter;}
      else if(previousPosition[0]<0)previousPosition=logicPosition.map(f);
      const walkKnown=Number.isInteger(object.movementSpeed)&&typeof raw.flag_27e==='boolean'&&Number.isInteger(raw.field_a8);
      if(walkKnown)layers[2]=nativeCharacterWalkLayerUpdate(layers[2],{speedSamples,model244,currentScale1f0:baseScale,baseScale1f4:baseScale,
        actorSpeed248:object.movementSpeed,actorState:raw.field_a8,uniqueProperty:sourceWalk.uniqueProperty,chargeUpType:sourceWalk.chargeUpType,
        chargeUpCounter358:sourceWalk.chargeUpType===0?0:raw.field_358,model1e1,flag27e:raw.flag_27e,
        componentType3Value:CHARACTER_ANIMATION_REFERENCE.componentType3Value},life.clips.get(2));
      let transition=null;
      if(selection.supported){
        model1e1=selection.nextWalkModel1e1;
        if(object.animationEvidence.nativeChargeBranch)holdId=selection.nativeMainId;
        if(selection.nativeMainId!==holdId)model244=0;
        if(mainId!==selection.nativeMainId)transition={oldId:mainId,newId:selection.nativeMainId,
          elapsedMs:selection.elapsedMs,durationMs:selection.durationMs,speedOverride:selection.speedOverride};
      }else{
        // Unscoped selectors retain the existing renderer fallback. Re-entry
        // explicitly starts from idle dispatch; it is not recovered history.
        if(mainId===8)layers[8]=nativeCharacterAnimationFade(layers[8],'out',-1);
        mainId=1;model1e1=true;
      }
      const previousModelRecoilMs=modelRecoilMs,edge=nativeCharacterRecoilEdge({viewElapsedMs:viewRecoilMs,previousModelElapsedMs:modelRecoilMs,controllerAvailable:true});
      modelRecoilMs=edge.modelElapsedAfter;
      if(edge.recoilDue&&superCue){
        const choice=nativeSuperRecoilChoice({ownUltimate:true,parentSkillReference:null,viewB64:0,model330:null,superRecoilLayerAvailable:Boolean(layers[27]),viewElapsedMs:viewRecoilMs,previousModelElapsedMs:previousModelRecoilMs});
        if(choice.appliedRecoilId!==27)throw Error('Native Super recoil layer is unavailable');
        const recoil=nativeSuperRecoilStart(layers[27],{ultiLocksAttackAngle:superCue.ultiLocksAttackAngle,previousAimReference:aimReference});
        layers[27]=recoil.state;model23c=recoil.modelRecoilHold23c;aimReference=recoil.aimReference2d4_2d8;superRecoilStarts++;
        if(recoil.viewSnapRequested)latestSuperViewSnap={sequence:++superSnapSequence,sourceTick:observation.tick,timeMs,attackAngleDegrees:superCue.attackAngleDegrees,...nativeSuperViewSnapRequest(superCue.attackAngleDegrees)};
      }else if(edge.recoilDue){const recoil=nativeCharacterPrimaryRecoilStart(layers[16],{attackLocksAttackAngle:life.clips.get(16).attackLocksAttackAngle,previousAimReference:aimReference});
        layers[16]=recoil.state;model23c=recoil.modelRecoilHold23c;aimReference=recoil.aimReference2d4_2d8;recoilStarts++;}
      if(transition){layers=pushbackEnabled&&(transition.oldId===4||transition.newId===4)?nativePushbackMainTransition(layers,transition):transition.oldId===5||transition.newId===5
          ?nativeMissingDeployTransition(layers,{...transition,deployLayerAvailable:false}):transition.oldId===25||transition.newId===25
            ?nativeSuperMainTransition(layers,transition):nativeCharacterAnimationMainTransition(layers,transition);
        if(transition.newId===8)mainStarts++;if(transition.newId===25)superMainStarts++;if(transition.newId===4)pushbackMainStarts++;mainId=transition.newId;}
      for(const id of layerIds)layers[id]=nativeCharacterAnimationStep(layers[id],dt);
      const layerSamples=Object.fromEntries(layerIds.map(id=>{const state=layers[id],source=life.clips.get(id);return [source.role,{...state,nativeId:id,role:source.role}];}));
      life.samples.push({timeMs:timeMs-life.startTimeMs,sourceTick:observation.tick,supported:selection.supported&&walkKnown,
        fallbackReason:selection.reason??(walkKnown?null:'walk-input-missing'),mainId:selection.missingMainLayer?1:selection.nativeMainId,renderAttackFlag:selection.renderAttackFlag??null,
        ...(selection.missingMainLayer?{requestedNativeId:5,nativeMainStateId:mainId,mainLayerAvailable:false}:{}),
        ...(superEnabled&&selection.supported?{requestedNativeId:selection.nativeMainId,nativeMainStateId:mainId,mainLayerAvailable:selection.nativeMainId===5?false:life.clips.has(selection.nativeMainId)}:{}),
        ...(superEnabled?{
          superRecoilStarted:edge.recoilDue&&Boolean(superCue),superRecoilEvent:Boolean(superCue),anyRecoilStarted:edge.recoilDue,recoilNativeId:edge.recoilDue?(superCue?27:16):null,
          aimReference2d4_2d8:[...aimReference],latestSuperViewSnap:latestSuperViewSnap?{...latestSuperViewSnap}:null}:{}),
        layers:layerSamples,viewRecoilMs,modelRecoilMs,recoilStarted:edge.recoilDue&&!superCue,recoilEvent:fire,model1e1,model244,model23c,
        speedSamples:[...speedSamples],logicPosition,initialization:'declared-reference',phaseRecovered:false});updates++;
    };
    advance(life.observations[0],life.observations[1],life.startTimeMs,0,true);
    for(let index=1;index<life.observations.length;index++){
      const before=life.observations[index-1],current=life.observations[index],span=current.timeMs-before.timeMs,steps=Math.max(1,Math.ceil(span/(1000/60)));
      if(span<0||span>1000||steps>60)throw Error('Character animation observation gap exceeds bounded reference scope');
      const dt=span/steps/1000;
      for(let step=1;step<=steps;step++){const at=step===steps,timeMs=at?current.timeMs:before.timeMs+span*step/steps;
        advance(at?current:before,at?life.observations[index+1]:current,timeMs,dt,at);}
    }
  }
  return {status:'native-layer-kernels-with-reference-history',lifetimes,byTick,frameTimes,observations,updates,recoilStarts,mainStarts,superRecoilStarts,superMainStarts,pushbackMainStarts,totalRecoilStarts:recoilStarts+superRecoilStarts,fallbackReasons,
    referenceContext:CHARACTER_ANIMATION_REFERENCE,decodedObjectsModified:false};
}

export function sampleCharacterAnimationReference(history,frame,objectId){
  if(history.frameTimes.get(frame?.tick)!==frame?.timeMs)return null;
  const life=history.byTick.get(frame.tick)?.get(objectId);if(!life)return null;
  const time=Math.max(0,(frame.presentationTimeMs??frame.timeMs)-life.startTimeMs);let low=0,high=life.samples.length-1,found=0;
  while(low<=high){const middle=(low+high)>>>1;if(life.samples[middle].timeMs<=time+1e-7){found=middle;low=middle+1;}else high=middle-1;}
  return {life,sample:life.samples[found],referenceAgeMs:time};
}
