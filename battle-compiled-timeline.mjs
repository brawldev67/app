import {nativeAreaEffectStart,nativeAreaReleaseEffects} from './scene-battle-area-effects.mjs';
import {sampleRicoTrailPosition} from './battle-projectile-motion.mjs';

// The observed object lifetime and the native effect lifetime are separate.
// This builds source-bound events; it does not choose RNG, geometry or cadence.
export function buildAreaCompiledEvents(timeline,manifest,profile,{referenceWorldSuppressed=false}={}){
  const binding=manifest?.recordingBinding;
  if(!binding||timeline.source?.recordingSha256!==binding.sourceSha256||timeline.mapId!==binding.mapId||timeline.gameMode!==binding.mode||
      timeline.frames[0]?.tick!==binding.firstTick||timeline.frames.at(-1)?.tick!==binding.lastTick)
    return {status:'recording-not-bound',events:[],unsupported:[]};
  if(profile?.assetVersion!=='70.820.1'||profile.nativeVersion!=='70.757'||typeof referenceWorldSuppressed!=='boolean')throw Error('Exact source profile and explicit world suppression reference required');
  const events=[],unsupported=[],active=new Map();
  const release=(event,frame)=>{
    const native=manifest.resources[event.resourceId].nativeCompiled;
    event.removalTimeMs=frame.timeMs;event.removalTick=frame.tick;
    event.release=nativeAreaReleaseEffects({suppressed:referenceWorldSuppressed,allowEffectInterrupt:native.allowEffectInterrupt,wireFlagD0:event.lastWireFlagD0});
  };
  for(const frame of timeline.frames){
    const present=new Set();
    for(const object of frame.objects??[]){
      if(object.kind!=='areaEffect')continue;present.add(object.objectId);
      let event=active.get(object.objectId);
      if(event&&event.resourceId!==object.resourceId){release(event,frame);active.delete(object.objectId);event=null;}
      if(!event){
        let plan;
        try{plan=nativeAreaEffectStart(object,manifest.resources[object.resourceId],manifest);}
        catch(error){unsupported.push({tick:frame.tick,objectId:object.objectId,resourceId:object.resourceId,reason:error.message});continue;}
        if(!profile.effects[plan.effectName])throw Error('Native-selected area effect missing from current source profile');
        event={...plan,eventId:`${object.objectId}:${frame.tick}`,firstTick:frame.tick,startTimeMs:frame.timeMs,observations:[],removalTimeMs:null,
          initialParentAlpha:manifest.resources[object.resourceId].nativeCompiled.initialParentAlpha,
          defaultExtraScale:manifest.resources[object.resourceId].nativeCompiled.defaultExtraScale,
          worldSuppression:{source:'explicit-viewer-reference',suppressed:referenceWorldSuppressed,originalStateRecovered:false}};
        events.push(event);active.set(object.objectId,event);
      }
      const position=object.position;
      if(!position||![position.x,position.y,position.z].every(Number.isFinite))throw Error('Observed area XYZ required');
      if(typeof object.fxState?.wire?.flag_d0!=='boolean')throw Error('Observed area release flag required');
      event.observations.push({tick:frame.tick,timeMs:frame.timeMs,position:{...position}});
      event.lastWireFlagD0=object.fxState.wire.flag_d0;
    }
    for(const [id,event]of active)if(!present.has(id)){release(event,frame);active.delete(id);}
  }
  return {status:'native-source-events-with-reference-suppression',events,unsupported,
    originalSeedsRecovered:false,originalRenderCadenceRecovered:false,decodedObjectsModified:false};
}

export function observedCompiledObservation(event,timeMs){
  const frames=event.observations;let low=0,high=frames.length-1,found=-1;
  while(low<=high){const middle=(low+high)>>>1;if(frames[middle].timeMs<=timeMs){found=middle;low=middle+1;}else high=middle-1;}
  return found<0?null:frames[found];
}
export function observedAreaPosition(event,timeMs){const observation=observedCompiledObservation(event,timeMs);
  return !observation?null:event.eventKind==='projectile-trail'&&event.referencePositionInterpolation==='Rico received-endpoint/reflection reference'
    ?sampleRicoTrailPosition(observation,timeMs):presentedParentPosition(event,observation,timeMs);}

// The bodies are drawn between adjacent received ticks (battle-presentation.mjs). An effect
// that follows its parent takes the same in-between position, or it steps 20 times a second
// behind a smoothly moving body (gadget pop-ups and hypercharge auras looked jerky).
// Same bounds as the bodies: adjacent ticks, at most 150 ms apart and 12000 units/s.
function presentedParentPosition(event,observation,timeMs){
  const rows=event.observations,index=rows.indexOf(observation),next=index>=0?rows[index+1]:null,a=observation.position,b=next?.position;
  const span=next?next.timeMs-observation.timeMs:0;
  if(!next||!Number.isInteger(observation.tick)||next.tick!==observation.tick+1||!(span>0&&span<=150)||timeMs<=observation.timeMs||timeMs>=next.timeMs||
    ![a?.x,a?.y,b?.x,b?.y].every(Number.isFinite)||Math.hypot(b.x-a.x,b.y-a.y)>12*span)return a;
  // Logic coordinates stay integers (nativeActorPositionFromLogic requires them).
  const fraction=(timeMs-observation.timeMs)/span,mix=(from,to)=>Math.round(from+(to-from)*fraction);
  return {...a,x:mix(a.x,b.x),y:mix(a.y,b.y),...(Number.isFinite(a.z)&&Number.isFinite(b.z)?{z:mix(a.z,b.z)}:{})};
}

export function referenceEffectSeed(eventId,componentIndex,channel){
  if(typeof eventId!=='string'||!Number.isInteger(componentIndex)||!Number.isInteger(channel))throw Error('Explicit reference seed identity required');
  let value=2166136261;
  for(const character of `${eventId}:${componentIndex}:${channel}`)value=Math.imul(value^character.charCodeAt(0),16777619)>>>0;
  return value&0x7fffffff;
}
