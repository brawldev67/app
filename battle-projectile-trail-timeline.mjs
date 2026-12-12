import {nativeProjectileTrailTransition,nativeProjectileTrailPlan,nativeProjectileTrailOwnerRemoved} from './scene-battle-projectile-events.mjs';
import {buildProjectileTerminalEvents} from './battle-projectile-terminal-timeline.mjs';
import {RICO_BOUNCING_PROJECTILES} from './battle-projectile-motion.mjs';

export function buildProjectileTrailEvents(timeline,manifest,profile,terminalReference=buildProjectileTerminalEvents(timeline,manifest)){
  if(terminalReference.status==='recording-not-bound')return {status:'recording-not-bound',events:[],unsupported:[]};
  const lifetimes=[],active=new Map(),events=[],unsupported=[],counts={lifetimes:0,startAttempts:0,emptySource:0,initiallyHidden:0,hiddenStops:0,ownerRemovalStops:0,openAtRecordingEnd:0};
  const hiddenAt=new Map(terminalReference.consumptions.map(row=>[`${row.objectId}:${row.firstTick}`,row.timeMs]));
  for(const frame of timeline.frames){
    const present=new Set();
    for(const object of frame.objects??[])if(object.kind==='projectile'){
      present.add(object.objectId);let life=active.get(object.objectId);
      if(life&&life.resourceId!==object.resourceId){life.removalTimeMs=frame.timeMs;active.delete(object.objectId);life=null;}
      if(!life){life={objectId:object.objectId,resourceId:object.resourceId,firstTick:frame.tick,observations:[],removalTimeMs:null};lifetimes.push(life);active.set(object.objectId,life);}
      life.observations.push({object,tick:frame.tick,timeMs:frame.timeMs,reflectionToNext:frame.projectileReflectionSegments?.find(segment=>segment.objectId===object.objectId)});
    }
    for(const [id,life]of active)if(!present.has(id)){life.removalTimeMs=frame.timeMs;active.delete(id);}
  }
  const recordingEndTimeMs=timeline.frames.at(-1).timeMs;
  for(const life of lifetimes){
    counts.lifetimes++;
    const first=life.observations[0],object=first.object,resource=manifest.resources[object.resourceId],hideTime=hiddenAt.get(`${life.objectId}:${life.firstTick}`);
    try{
      if(!resource?.nativeCompiledTrail?.triggerAndOriginVerified)throw Error('Trail native binding unavailable');
      const hidden=hideTime!==undefined&&hideTime<=first.timeMs;
      const transition=nativeProjectileTrailTransition({started:false,angleReady:true,hidden,handleActive:false},resource.skinSourceFields);
      if(hidden){counts.initiallyHidden++;continue;}
      counts.startAttempts++;
      const plan=nativeProjectileTrailPlan(object,transition,manifest,profile.effects);
      if(!plan){counts.emptySource++;continue;}
      let stopEmittingTimeMs=null,stopReason=null;
      if(hideTime!==undefined&&(life.removalTimeMs===null||hideTime<=life.removalTimeMs)){
        const stop=nativeProjectileTrailTransition({started:true,angleReady:true,hidden:true,handleActive:true},resource.skinSourceFields);
        if(!stop.gracefulStop)throw Error('Native hidden trail stop missing');stopEmittingTimeMs=hideTime;stopReason='native-hidden';counts.hiddenStops++;
      }else if(life.removalTimeMs!==null){
        const stop=nativeProjectileTrailOwnerRemoved({handleActive:true});if(!stop.gracefulStop)throw Error('Native owner removal stop missing');
        stopEmittingTimeMs=life.removalTimeMs;stopReason='owner-removed';counts.ownerRemovalStops++;
      }else counts.openAtRecordingEnd++;
      events.push({...plan,eventId:`${life.objectId}:${life.firstTick}:trail`,eventKind:'projectile-trail',firstTick:life.firstTick,startTimeMs:first.timeMs,
        initialUpdateChunksMs:[],bonusScale:plan.initialParentScale,
        referencePositionInterpolation:RICO_BOUNCING_PROJECTILES.has(life.resourceId)?'Rico received-endpoint/reflection reference':null,
        referencePositionRounding:RICO_BOUNCING_PROJECTILES.has(life.resourceId)?'nearest integer logic coordinate at native FX owner getter':null,
        observations:life.observations.map((row,index)=>({tick:row.tick,timeMs:row.timeMs,position:{...row.object.position},
          ...(RICO_BOUNCING_PROJECTILES.has(life.resourceId)&&life.observations[index+1]?{nextPosition:{...life.observations[index+1].object.position},nextTimeMs:life.observations[index+1].timeMs,reflectionToNext:row.reflectionToNext}:{} )})),
        removalTimeMs:life.removalTimeMs,stopEmittingTimeMs,stopReason,recordingEndTimeMs,
        stopPolicy:'only if the reference effect remains alive at hide/removal; retain live particles',
        worldSuppression:{source:'explicit-viewer-reference',suppressed:false,originalStateRecovered:false}});
    }catch(error){unsupported.push({objectId:life.objectId,resourceId:life.resourceId,firstTick:life.firstTick,reason:error.message});}
  }
  return {status:'native-trail-events-with-reference-endpoints',events,unsupported,counts,referenceCadenceHz:60,
    positionInterpolation:true,positionInterpolationScope:'Rico6000092/6000093 display reference; other trails retain endpoint sampling',originalRenderCadenceRecovered:false};
}
