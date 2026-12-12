// Display path only: packet endpoints and wire directions are never rewritten.
export const RICO_BOUNCING_PROJECTILES=new Set([6000092,6000093]);
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const difference=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const length=v=>Math.hypot(v.x,v.y);
const wire=o=>({...o.fxState?.decoded,...o.fxState?.wire});
const interpolate=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const ricoPaths=new Set(['TrickshotDudeProjectile','TrickshotDudeUltiProjectile','TrickshotDudeUltiOverchargedProjectile','TrickshotDudeProjectileOverchargeBuddy']);
export function ricoBounces(resource){
  return resource?.logicSourceFields?.IsBouncing==='true'&&ricoPaths.has(resource.logicSourceFields.Name);
}

function boundedTurn(a,b,incoming,outgoing,expectedDistance){
  const delta=difference(b,a),inLength=length(incoming),outLength=length(outgoing);
  if(inLength<1||outLength<.99||!(expectedDistance>0))return null;
  let pivot;const den=cross(incoming,outgoing);
  if(Math.abs(den)>inLength*outLength*1e-4){
    const forward=cross(delta,outgoing)/den,backward=cross(incoming,delta)/den;
    if(forward<0||backward<0)return null;
    pivot={x:a.x+incoming.x*forward,y:a.y+incoming.y*forward,z:a.z};
  }else{
    if((incoming.x*outgoing.x+incoming.y*outgoing.y)/(inLength*outLength)>-.98)return null;
    const advance=(delta.x*incoming.x+delta.y*incoming.y)/inLength,distance=(expectedDistance+advance)/2;
    if(distance<0||distance>expectedDistance||Math.abs(cross(delta,incoming))/inLength>4)return null;
    pivot={x:a.x+incoming.x/inLength*distance,y:a.y+incoming.y/inLength*distance,z:a.z};
  }
  const inbound=length(difference(pivot,a)),outbound=length(difference(b,pivot)),total=inbound+outbound;
  if(total<1||total<expectedDistance*.65-4||total>expectedDistance*1.4+4||inbound<=0||outbound<=0)return null;
  return {pivot,turnFraction:inbound/total};
}

// The live buffer already has the next observed endpoint, but a subsequent
// packet need not exist yet. Use its transmitted heading for the outgoing ray.
export function liveRicoReflection(p,a,b,oldVisual,visual,previousSpan,span){
  if(!p||!a||!b||!oldVisual||!visual||oldVisual.spriteKey!==visual.spriteKey||
      !(previousSpan>0&&previousSpan<=150&&span>0&&span<=150)||
      ![oldVisual.localMatrix,visual.localMatrix].every(m=>Array.isArray(m)&&m.length===6&&m.every(Number.isFinite)))return null;
  const objects=[p,a,b],states=objects.map(wire);
  if(objects.some(o=>o.kind!=='projectile'||o.objectId!==a.objectId||o.bodyComplete===false||o.resourceId!==a.resourceId||
      o.playerIndex!==a.playerIndex||o.teamIndex!==a.teamIndex||!o.position||
      ![o.position.x,o.position.y,o.position.z].every(Number.isFinite))||
      states.some(w=>w.field_1e8!==0||!Number.isInteger(w.field_214)||w.field_214<0||w.field_214>=360)||a.position.z!==b.position.z)return null;
  const from=states[1].field_214,to=states[2].field_214;
  if(states[0].field_214!==from||Math.abs((to-from+540)%360-180)<5)return null;
  const incoming=difference(a.position,p.position),speed=length(incoming);
  if(speed<1)return null;
  const radians=Math.PI/180;
  if((incoming.x*Math.cos(from*radians)+incoming.y*Math.sin(from*radians))/speed<.999)return null;
  const turn=boundedTurn(a.position,b.position,incoming,{x:Math.cos(to*radians),y:Math.sin(to*radians)},speed*span/previousSpan);
  if(!turn)return null;
  return {...turn,objectId:a.objectId,resourceId:a.resourceId,from:{...a.position},to:{...b.position},incomingAngle:from,outgoingAngle:to,
    incomingMatrix:[...oldVisual.localMatrix],outgoingMatrix:[...visual.localMatrix],policy:'observed endpoints and reflection headings',originalCollisionTimeRecovered:false};
}

/** Attach the completed interval to its arriving frame. Earlier display snapshots can already be in a different append batch. */
export class LiveRicoProjectileMotion {
  append(frame,resources){
    const resourceFor=typeof resources==='function'?resources:object=>resources[object.resourceId];
    const previous=this.latest,older=this.earlier;
    if(frame.complete===false){this.latest=this.earlier=null;return [];}
    const current={generation:frame.generation,tick:frame.tick,timeMs:frame.timeMs,objects:new Map()};
    for(const object of frame.objects??[]){
      if(object.kind==='projectile'&&ricoBounces(resourceFor(object)))current.objects.set(object.objectId,{object});
    }
    for(const visual of frame.projectileVisuals??[]){
      const row=current.objects.get(visual.objectId);if(row)row.visual=visual;
    }
    const span=previous?current.timeMs-previous.timeMs:0;
    const contiguous=previous&&previous.generation===current.generation&&previous.tick+1===current.tick&&span>0&&span<=150;
    this.earlier=contiguous?previous:null;this.latest=current;
    const segments=[];
    if(contiguous&&older)for(const [id,b] of current.objects){
      const a=previous.objects.get(id),p=older.objects.get(id);
      const turn=liveRicoReflection(p?.object,a?.object,b.object,a?.visual,b.visual,previous.timeMs-older.timeMs,span);
      if(turn)segments.push({...turn,generation:current.generation,sourceTick:previous.tick,nextTick:current.tick,sourceTimeMs:previous.timeMs,nextTimeMs:current.timeMs});
    }
    return segments;
  }
}

export function attachRicoReflectionSegments(frames,manifest){
  const maps=frames.map(frame=>new Map((frame.objects??[]).filter(object=>object.kind==='projectile'&&RICO_BOUNCING_PROJECTILES.has(object.resourceId)).map(object=>[object.objectId,object])));
  return frames.map((frame,index)=>{
    if(index===0||index+2>=frames.length)return frame;
    const four=frames.slice(index-1,index+3);if(four.some((f,i)=>f.complete===false||i&&(f.tick!==four[i-1].tick+1||f.timeMs<=four[i-1].timeMs||f.timeMs-four[i-1].timeMs>150)))return frame;
    const reflections=[];
    for(const [id,a]of maps[index]){
      const p=maps[index-1].get(id),b=maps[index+1].get(id),q=maps[index+2].get(id);
      if(!p||!b||!q||[p,a,b,q].some(o=>o.bodyComplete===false||o.resourceId!==a.resourceId)||manifest.resources[a.resourceId]?.logicSourceFields?.IsBouncing!=='true')continue;
      const ws=[p,a,b,q].map(wire),angle=ws.map(w=>w.field_214);
      if(ws.some(w=>w.field_1e8!==0)||angle.some(v=>!Number.isInteger(v))||angle[0]!==angle[1]||angle[2]!==angle[3]||
          Math.abs((angle[2]-angle[1]+540)%360-180)<5)continue;
      const points=[p,a,b,q].map(o=>o.position);if(points.some(v=>![v?.x,v?.y,v?.z].every(Number.isFinite))||a.position.z!==b.position.z)continue;
      const incoming=difference(a.position,p.position),outgoing=difference(q.position,b.position),inLength=length(incoming),outLength=length(outgoing);
      if(inLength<1||outLength<1)continue;
      const span=frames[index+1].timeMs-frame.timeMs,expectedDistance=(inLength/(frame.timeMs-frames[index-1].timeMs)+outLength/(frames[index+2].timeMs-frames[index+1].timeMs))*span/2;
      const turn=boundedTurn(a.position,b.position,incoming,outgoing,expectedDistance);if(!turn)continue;
      const beforePlan=frame.projectileVisuals.find(plan=>plan.objectId===id),afterPlan=frames[index+1].projectileVisuals.find(plan=>plan.objectId===id);
      if(!beforePlan||!afterPlan||beforePlan.spriteKey!==afterPlan.spriteKey)continue;
      reflections.push({objectId:id,resourceId:a.resourceId,sourceTick:frame.tick,nextTick:frames[index+1].tick,sourceTimeMs:frame.timeMs,nextTimeMs:frames[index+1].timeMs,
        from:{...a.position},to:{...b.position},...turn,incomingAngle:angle[1],outgoingAngle:angle[2],
        incomingMatrix:[...beforePlan.localMatrix],outgoingMatrix:[...afterPlan.localMatrix],policy:'neighbor-ray reflection reference',originalCollisionTimeRecovered:false});
    }
    return reflections.length?{...frame,projectileReflectionSegments:reflections}:frame;
  });
}

export function sampleProjectileReflection(segment,fraction){
  const t=Math.max(0,Math.min(1,fraction)),after=t>=segment.turnFraction;
  return {position:after?interpolate(segment.pivot,segment.to,(t-segment.turnFraction)/(1-segment.turnFraction)):interpolate(segment.from,segment.pivot,t/segment.turnFraction),
    angleDegrees:after?segment.outgoingAngle:segment.incomingAngle,localMatrix:after?segment.outgoingMatrix:segment.incomingMatrix,
    policy:segment.policy,afterReflection:after,turnFraction:segment.turnFraction,pivot:segment.pivot,originalCollisionTimeRecovered:false};
}

export function sampleRicoTrailPosition(observation,timeMs){
  if(!observation.nextPosition||!Number.isFinite(observation.nextTimeMs)||observation.nextTimeMs<=observation.timeMs||observation.nextTimeMs-observation.timeMs>150)return observation.position;
  const fraction=Math.max(0,Math.min(1,(timeMs-observation.timeMs)/(observation.nextTimeMs-observation.timeMs)));
  const position=observation.reflectionToNext?sampleProjectileReflection(observation.reflectionToNext,fraction).position:interpolate(observation.position,observation.nextPosition,fraction);
  // The existing FX owner getter takes integer logic coordinates. Quantize
  // only this derived parent position; keep wire endpoints untouched.
  return {x:Math.round(position.x),y:Math.round(position.y),z:Math.round(position.z)};
}

export function sampleRicoTrailParentAngle(observation,timeMs){
  const segment=observation.reflectionToNext;
  if(!segment||!Number.isFinite(observation.nextParentAngleDegrees))return observation.parentAngleDegrees;
  const turnAt=segment.sourceTimeMs+(segment.nextTimeMs-segment.sourceTimeMs)*segment.turnFraction;
  return timeMs>=turnAt?observation.nextParentAngleDegrees:observation.parentAngleDegrees;
}
