const pairOf=object=>object?.kind==='character'&&Number.isInteger(object.resourceId)&&Number.isInteger(object.skinOverride?.id)
  ?`${object.resourceId}:${object.skinOverride.id}`:null;
const f=Math.fround;
const copy=value=>Array.isArray(value)?value.map(copy):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,copy(item)])):value;

// This owns the viewer clock only. Native state transitions are injected by the
// source-specific adapter, and observed actor state is never replaced by Type.
export function buildNpcReferenceHistory(timeline,models,{initialState,stepState}){
  if(typeof initialState!=='function'||typeof stepState!=='function')throw Error('Explicit NPC initialization and native step kernels required');
  const active=new Map(),lifetimes=[],byTick=new Map(),frameTimes=new Map();
  for(const frame of timeline.frames){
    const present=new Set(),bound=new Map();frameTimes.set(frame.tick,frame.timeMs);
    for(const object of frame.objects??[]){
      const key=pairOf(object),spec=models[key];if(!spec)continue;
      if(!Number.isInteger(object.renderState?.field_a8))throw Error('Observed NPC actor state required');
      present.add(object.objectId);let life=active.get(object.objectId);
      if(life&&life.key!==key){life.removalTimeMs=frame.timeMs;active.delete(object.objectId);life=null;}
      if(!life){life={key,objectId:object.objectId,firstTick:frame.tick,startTimeMs:frame.timeMs,removalTimeMs:null,observations:[],samples:[]};lifetimes.push(life);active.set(object.objectId,life);}
      life.observations.push({timeMs:frame.timeMs,object});bound.set(object.objectId,life);
    }
    for(const [id,life]of active)if(!present.has(id)){life.removalTimeMs=frame.timeMs;active.delete(id);}
    byTick.set(frame.tick,bound);
  }
  const recordingEndTimeMs=timeline.frames.at(-1)?.timeMs??0;
  for(const life of lifetimes){
    const first=life.observations[0],limit=(life.removalTimeMs??recordingEndTimeMs)-life.startTimeMs;
    let state=initialState(models[life.key],first.object),observationIndex=0,previousTimeMs=0;
    life.samples.push({timeMs:0,state:copy(state)});
    for(let step=1;Math.floor(step*1000/60)<=limit;step++){
      if(step>12000)throw Error('NPC reference clock exceeds the bounded recording window');
      const timeMs=Math.floor(step*1000/60),absolute=life.startTimeMs+timeMs;
      while(life.observations[observationIndex+1]?.timeMs<=absolute)observationIndex++;
      state=stepState(state,life.observations[observationIndex].object,f(f(timeMs-previousTimeMs)*f(.001)));
      life.samples.push({timeMs,state:copy(state)});previousTimeMs=timeMs;
    }
  }
  return {lifetimes,byTick,frameTimes,referenceCadenceHz:60,originalCadenceRecovered:false,
    initialization:'explicit new-instance reference at first recorded observation; earlier render history unknown'};
}

export function sampleNpcReferenceHistory(history,frame,objectId){
  if(history.frameTimes.get(frame?.tick)!==frame?.timeMs)return null;
  const life=history.byTick.get(frame.tick)?.get(objectId);if(!life)return null;
  const age=Math.max(0,(frame.presentationTimeMs??frame.timeMs)-life.startTimeMs),samples=life.samples;
  let low=0,high=samples.length-1,found=0;
  while(low<=high){const middle=(low+high)>>>1;if(samples[middle].timeMs<=age){found=middle;low=middle+1;}else high=middle-1;}
  return {state:samples[found].state,referenceAgeSeconds:age/1000,sampleTimeMs:samples[found].timeMs,firstTick:life.firstTick};
}
