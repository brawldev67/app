import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediatePlan,nativeCharacterParentRelease,nativeCharacterParentAngle} from './scene-battle-character-effects.mjs';
import {nativeEffectiveFollowParent} from './scene-battle-area-effects.mjs';

export function buildCharacterCompiledEvents(timeline,manifest,planProfile,modelManifest,reference){
  const binding=planProfile?.recordingBinding;
  if(!manifest?.characterAttack||!binding||timeline.source?.recordingSha256!==binding.sourceSha256||timeline.mapId!==binding.mapId||
      timeline.gameMode!==binding.mode||timeline.frames[0]?.tick!==binding.firstTick||timeline.frames.at(-1)?.tick!==binding.lastTick)
    return {status:'recording-not-bound',events:[],unsupported:[]};
  const {visualReady,scheduledEffectMode,viewRetainsDeadVisual,hasActorOnRemoval}=reference??{};
  if(![visualReady,scheduledEffectMode,viewRetainsDeadVisual,hasActorOnRemoval].every(value=>typeof value==='boolean'))
    throw Error('Explicit Character visual, scheduler and parent-release reference context required');
  const missing=timeline.frames.flatMap(frame=>(frame.objects??[]).filter(object=>planProfile.players.some(row=>row.playerIndex===object.playerIndex&&row.brawlerId===object.resourceId&&row.skinId===object.skinOverride?.id)&&!object.characterFx));
  if(missing.length)return {status:'character-input-missing',events:[],unsupported:[{reason:'Required Character FX projection absent',observations:missing.length}]};
  const events=[],unsupported=[],active=new Map(),lifetimes=[],counts={mainObservations:0,knownLatchResets:0,unresolvedLatchObservations:0,sourceTriggers:0,requests:0,soundOnly:0};
  const close=(life,frame)=>{life.removalTimeMs=frame.timeMs;life.removalTick=frame.tick;};
  for(const frame of timeline.frames){
    const present=new Set();
    for(const object of frame.objects??[]){
      if(!object.characterFx)continue;counts.mainObservations++;present.add(object.objectId);
      const key=`${object.resourceId}:${object.skinOverride?.id}:${object.playerIndex}`;
      let life=active.get(object.objectId);
      if(life&&life.key!==key){close(life,frame);active.delete(object.objectId);life=null;}
      if(!life){life={key,objectId:object.objectId,observations:[],latch:undefined,removalTimeMs:null};active.set(object.objectId,life);lifetimes.push(life);}
      life.observations.push({tick:frame.tick,timeMs:frame.timeMs,object});
      const raw=characterFxRenderState(object),status=object.statusEffectState;
      if(!raw||![raw.field_a8,raw.field_d0].every(Number.isInteger))throw Error('Recorded Character state and raw field_d0 required');
      if(!status||![status.stasis,status.stasisUpdateAnimation].every(value=>typeof value==='boolean'))throw Error('Recorded Character stasis semantics required');
      const skipped=!visualReady||status.stasis&&!status.stasisUpdateAnimation;
      if(life.latch===undefined&&!skipped&&raw.field_d0>=1){life.latch=false;counts.knownLatchResets++;}
      if(life.latch===undefined){
        counts.unresolvedLatchObservations++;
        if(!skipped&&object.health>0&&[2,3].includes(raw.field_a8)&&raw.field_d0<1)
          unsupported.push({tick:frame.tick,objectId:object.objectId,reason:'Original view latch unknown at possible attack'});
        continue;
      }
      const input={...object,raw:{...raw,base:object.characterFx.base},state:object.characterFx.state};
      const plan=nativeCharacterImmediatePlan(input,{visualReady,scheduledEffectMode,alreadyTriggered:life.latch,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation},planProfile);
      life.latch=plan.gate.triggeredAfter;if(plan.gate.immediateEffectRequested)counts.sourceTriggers++;
      for(const request of plan.requests){
        const definition=planProfile.effects[request.effectName],soundOnly=definition.components.every(component=>component.__class==='Sound');
        counts.requests++;if(soundOnly)counts.soundOnly++;
        events.push({...request,eventKind:'character-immediate',eventId:`${object.objectId}:${frame.tick}:character:${request.sourceRole}`,
          firstTick:frame.tick,startTimeMs:frame.timeMs,initialLogicPosition:Object.fromEntries(['x','y','z'].map((key,index)=>[key,request.logicPosition[index]])),
          initialUpdateChunksMs:[],bonusScale:request.initialParentScale,soundOnly,_life:life,_observationIndex:life.observations.length-1});
      }
    }
    for(const [id,life]of active)if(!present.has(id)){close(life,frame);active.delete(id);}
  }
  for(const event of events){
    const life=event._life,definition=planProfile.effects[event.effectName],last=life.observations.at(-1).object,raw=characterFxRenderState(last),status=last.statusEffectState;
    event.observations=life.observations.slice(event._observationIndex).map(({tick,timeMs,object})=>{
      const observation={tick,timeMs,position:{...object.position}};
      if(event.requiresParentAngleReference&&typeof reference.parentModelAngleForObject==='function'){
        if(typeof reference.parentAnglePolicy!=='string'||!reference.parentAnglePolicy)throw Error('Named Character parent angle reference required');
        observation.parentAngleDegrees=nativeCharacterParentAngle({hasParentModel:true,parentModelAngle:reference.parentModelAngleForObject(object,{tick,timeMs})});
      }
      return observation;
    });
    if(event.requiresParentAngleReference)event.parentAnglePolicy=reference.parentAnglePolicy??null;
    event.removalTimeMs=life.removalTimeMs;event.removalTick=life.removalTick;event.recordingEndTimeMs=timeline.frames.at(-1).timeMs;
    if(life.removalTimeMs!==null){
      const spec=modelManifest.models?.[last.skinOverride.id];
      if(spec?.brawlerId!==last.resourceId)throw Error('Exact Character model source required for the parent-release predicate');
      event.parentRelease=nativeCharacterParentRelease({hasActor:hasActorOnRemoval,effectiveFollowParent:nativeEffectiveFollowParent(definition,event.forceFollowParent),
        uniqueProperty:spec.animationContext?.uniqueProperty,health:last.health,baseField48:last.characterFx.base?.field_48,
        flag3ae:raw.flag_3ae,chargeFlag240:raw.flag_240,chargeType250:raw.field_250,chargeAux258:raw.field_258,
        invisibilityLevel:status.invisibilityLevel,hideCharacterVisuals:status.hideCharacterVisuals,viewRetainsDeadVisual});
    }
    delete event._life;delete event._observationIndex;
  }
  return {status:'native-character-events-with-explicit-reference-context',events,unsupported,counts,lifetimes:lifetimes.length,
    referenceContext:{visualReady,scheduledEffectMode,viewRetainsDeadVisual,hasActorOnRemoval,cadence:'once per source snapshot',
      latchInitialization:'only observed field_d0>=1 reset',releaseActorInput:'last observed actor state',parentAnglePolicy:reference.parentAnglePolicy??null},
    originalRenderCadenceRecovered:false,originalSchedulerRecovered:false,originalViewRetainDeadStateRecovered:false,decodedObjectsModified:false};
}
