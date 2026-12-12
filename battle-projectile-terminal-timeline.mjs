import {nativeProjectileTerminalEvent,nativeProjectileTerminalPlan,projectileTerminalFlag} from './scene-battle-projectile-events.mjs';
import {nativeProjectileVisibility} from './battle-fx-timeline.mjs';
const f=Math.fround,referenceFrameMs=1000/60;

// A terminal effect fires once per observed client-view lifetime. Inter-packet
// trigger sampling is an explicit 60 Hz reference, using the last wire endpoint.
export function buildProjectileTerminalEvents(timeline,manifest){
  const binding=manifest?.recordingBinding;
  if(!binding||timeline.source?.recordingSha256!==binding.sourceSha256||timeline.mapId!==binding.mapId||timeline.gameMode!==binding.mode||
      timeline.frames[0]?.tick!==binding.firstTick||timeline.frames.at(-1)?.tick!==binding.lastTick)
    return {status:'recording-not-bound',events:[],unsupported:[]};
  const histories=new Map(),events=[],consumptions=[],unsupported=[],untriggered=[],counts={observations:0,consumed:0,emptySource:0,interPacketTriggers:0,matchedSpriteTimerStates:0};
  for(const [frameIndex,frame]of timeline.frames.entries()){
    const present=new Set(),nextTime=timeline.frames[frameIndex+1]?.timeMs??frame.timeMs;
    const spritePlans=new Map((frame.projectileVisuals??[]).map(plan=>[plan.objectId,plan]));
    for(const object of frame.objects??[]){
      if(object.kind!=='projectile')continue;counts.observations++;present.add(object.objectId);
      const resource=manifest.resources[object.resourceId],local=resource?.nativeLocal,state={...object.fxState?.decoded,...object.fxState?.wire};
      const flag=projectileTerminalFlag(resource,state);
      if(!resource?.nativeCompiledTerminal?.triggerAndOriginVerified||!resource.nativeCompiledTerminal.wireFlag21cDefaultVerified||!local||
          local.isBeam||local.hideTimeMs!==0||![0,1,2,3,4,5].includes(state.field_1e8)||flag===null){
        unsupported.push({objectId:object.objectId,tick:frame.tick,reason:'terminal native binding unavailable'});continue;
      }
      const old=histories.get(object.objectId),previous=old?.resourceId===object.resourceId?old:null;
      const delta=previous?Math.max(0,frame.timeMs-previous.lastTimeMs)/1000:0,age=f((previous?.age??0)+f(delta));
      const visibility=nativeProjectileVisibility({wireLifeState:state.field_1e8,hideFaster:local.hideFaster,isBeam:false,hideTimeMs:0,
        ageSeconds:age,deathTimerSeconds:previous?.timer??0,deltaSeconds:delta});
      const history={resourceId:object.resourceId,firstTick:previous?.firstTick??frame.tick,lastTimeMs:frame.timeMs,age,timer:visibility.deathTimerSeconds,
        consumed:previous?.consumed??false,event:previous?.event,lastTick:frame.tick,seenTerminal:previous?.seenTerminal||state.field_1e8!==0};histories.set(object.objectId,history);
      const sprite=spritePlans.get(object.objectId);
      if(sprite){if(sprite.referenceDeathTimerSeconds!==history.timer)throw Error('Terminal and sprite reference timers diverged');counts.matchedSpriteTimerStates++;}
      if(history.consumed||state.field_1e8===0)continue;
      const select=timer=>nativeProjectileTerminalEvent({lifeState:state.field_1e8,deathTimerSeconds:timer,alreadyEmitted:false,wireFlag21c:flag},resource.skinSourceFields);
      let selection=select(history.timer),triggerTime=frame.timeMs,triggerTimer=history.timer;
      if(!selection.consumedAfter&&[1,3].includes(state.field_1e8)){
        const earliest=frame.timeMs+Math.max(0,f(.1)-history.timer)*1000;
        let sampleTime=Math.max(frame.timeMs,Math.floor(earliest/referenceFrameMs)*referenceFrameMs);
        for(let step=0;step<3&&sampleTime<nextTime;step++,sampleTime+=referenceFrameMs){
          const extra=Math.max(0,sampleTime-frame.timeMs)/1000;
          const candidate=nativeProjectileVisibility({wireLifeState:state.field_1e8,hideFaster:local.hideFaster,isBeam:false,hideTimeMs:0,
            ageSeconds:f(age+f(extra)),deathTimerSeconds:history.timer,deltaSeconds:extra});
          const found=select(candidate.deathTimerSeconds);
          if(found.consumedAfter){selection=found;triggerTime=sampleTime;triggerTimer=candidate.deathTimerSeconds;break;}
        }
      }
      if(!selection.consumedAfter)continue;
      history.consumed=true;counts.consumed++;if(triggerTime>frame.timeMs)counts.interPacketTriggers++;
      consumptions.push({objectId:object.objectId,resourceId:object.resourceId,firstTick:history.firstTick,triggerTick:frame.tick,
        timeMs:triggerTime,referenceDeathTimerSeconds:triggerTimer,lifeState:state.field_1e8,requestedRole:selection.requestedRole,effectName:selection.effectName,
        ...(selection.wireSuppressed?{wireSuppressed:true}:{})});
      const plan=nativeProjectileTerminalPlan(object,selection,manifest);
      if(!plan){counts.emptySource++;continue;}
      const event={...plan,eventId:`${object.objectId}:${history.firstTick}:terminal`,eventKind:'projectile-terminal',firstTick:history.firstTick,
        triggerTick:frame.tick,triggerFrameIndex:frameIndex,startTimeMs:triggerTime,initialUpdateChunksMs:[],bonusScale:plan.initialParentScale,
        observations:[{tick:frame.tick,timeMs:triggerTime,position:{...object.position}}],removalTimeMs:null,
        triggerLifeState:state.field_1e8,referenceDeathTimerSeconds:triggerTimer,
        worldSuppression:{source:'explicit-viewer-reference',suppressed:false,originalStateRecovered:false}};
      events.push(event);history.event=event;
    }
    for(const [id,history]of histories)if(!present.has(id)){
      if(history.event)history.event.removalTimeMs=frame.timeMs;
      if(history.seenTerminal&&!history.consumed)untriggered.push({objectId:id,resourceId:history.resourceId,firstTick:history.firstTick,lastTick:history.lastTick,
        reason:'removed-before-reference-trigger',lastReferenceTimer:history.timer});
      histories.delete(id);
    }
  }
  for(const [id,history]of histories)if(history.seenTerminal&&!history.consumed)untriggered.push({objectId:id,resourceId:history.resourceId,
    firstTick:history.firstTick,lastTick:history.lastTick,reason:'recording-ended-before-reference-trigger',lastReferenceTimer:history.timer});
  if(new Set(events.map(event=>event.eventId)).size!==events.length)throw Error('Duplicate projectile terminal event');
  return {status:'native-terminal-events-with-reference-cadence',events,consumptions,unsupported,untriggered,counts,referenceCadenceHz:60,
    positionInterpolation:false,originalRenderCadenceRecovered:false,nativeTerrainHitExtraReconstructed:false};
}
