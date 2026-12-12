// Presentation between adjacent received snapshots. Never mutates packet data,
// HP, identity, animation events or the source timeline. Teleports/life changes
// and missing/partial frames stay discrete.
import {sampleProjectileReflection} from './battle-projectile-motion.mjs';
export function smoothPresentationFrame(frame,next,timeMs,{maxGapMs=150}={}){
  if(!frame||!next||frame.complete===false||next.complete===false)return frame;
  const span=next.timeMs-frame.timeMs;
  if(span<=0||span>maxGapMs||timeMs<=frame.timeMs||timeMs>=next.timeMs||
    Number.isInteger(frame.tick)&&Number.isInteger(next.tick)&&next.tick!==frame.tick+1)return frame;
  const fraction=(timeMs-frame.timeMs)/span,following=new Map((next.objects??[]).map(object=>[object.objectId,object]));
  let interpolated=0,reflectedProjectiles=0;
  const objects=frame.objects?.map(object=>{
    const after=following.get(object.objectId),kind=object.kind??(Number.isInteger(object.playerIndex)?'character':null);
    if(object.objectId==null||!after||!['character','projectile','ball','item'].includes(kind)||
      after.kind!==object.kind||after.resourceId!==object.resourceId||after.playerIndex!==object.playerIndex||
      after.skinOverride?.id!==object.skinOverride?.id||object.bodyComplete===false||after.bodyComplete===false)return object;
    if(kind==='character'&&(!(object.health>0)||!(after.health>0)))return object;
    const a=object.position??object,b=after.position??after;
    if(![a.x,a.y,b.x,b.y].every(Number.isFinite))return object;
    const maximumSpeed=kind==='projectile'?40000:kind==='character'?12000:18000;
    if(Math.hypot(b.x-a.x,b.y-a.y)>maximumSpeed*span/1000)return object;
    interpolated++;
    const reflection=kind==='projectile'?(frame.projectileReflectionSegments?.find(segment=>segment.objectId===object.objectId&&segment.resourceId===object.resourceId)
      ??next.projectileReflectionsFromPrevious?.find(segment=>segment.objectId===object.objectId&&segment.resourceId===object.resourceId&&
        segment.generation===frame.generation&&segment.generation===next.generation&&segment.sourceTick===frame.tick&&segment.nextTick===next.tick&&
        segment.sourceTimeMs===frame.timeMs&&segment.nextTimeMs===next.timeMs)):null;
    if(reflection){const sampled=sampleProjectileReflection(reflection,fraction);reflectedProjectiles++;
      return {...object,position:{...a,...sampled.position},presentationProjectileMotion:sampled};}
    return {...object,position:{...a,x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction,
      ...(Number.isFinite(a.z)&&Number.isFinite(b.z)?{z:a.z+(b.z-a.z)*fraction}:{})}};
  });
  return {...frame,objects,presentationMotion:{policy:'adjacent-observation interpolation; bounded Rico reflection segments',fraction,interpolated,reflectedProjectiles,
    sourceTick:frame.tick,nextTick:next.tick,originalNativeInterpolationRecovered:false}};
}

/** After the last received frame, projectiles in flight keep moving instead of hanging in the air (user request
 * 2026-11-28, provisional: nothing is received after the end). Each continues from its last two or three
 * adjacent samples (an arc keeps its vertical acceleration). It is dropped when an arc lands or after maxMs,
 * where the game would show the hit that is never received. */
export function extrapolateProjectilesAfterEnd(frame,previous,beforePrevious,elapsedMs,{maxMs=1500}={}){
  if(!frame||!previous||frame.complete===false||previous.complete===false||!(elapsedMs>0))return frame;
  if(Number.isInteger(frame.tick)&&previous.tick!==frame.tick-1)return frame;
  const span=frame.timeMs-previous.timeMs;
  if(!(span>0&&span<=150))return frame;
  const sameObject=(a,b)=>b&&b.kind===a.kind&&b.resourceId===a.resourceId&&b.playerIndex===a.playerIndex;
  const before=new Map((previous.objects??[]).map(object=>[object.objectId,object]));
  const older=beforePrevious&&beforePrevious.complete!==false&&beforePrevious.tick===previous.tick-1
    &&previous.timeMs-beforePrevious.timeMs===span?new Map((beforePrevious.objects??[]).map(object=>[object.objectId,object])):null;
  const t=Math.min(elapsedMs,maxMs);
  let moved=0,dropped=0;
  const objects=[];
  for(const object of frame.objects??[]){
    const p=before.get(object.objectId);
    if(object.kind!=='projectile'||!sameObject(object,p)){objects.push(object);continue;}
    const a=object.position,b=p.position;
    if(![a?.x,a?.y,b?.x,b?.y].every(Number.isFinite)){objects.push(object);continue;}
    const vx=(a.x-b.x)/span,vy=(a.y-b.y)/span;
    if(Math.hypot(vx,vy)*1000>40000||vx===0&&vy===0){objects.push(object);continue;}
    if(elapsedMs>=maxMs){dropped++;continue;}
    let z=a.z;
    if(Number.isFinite(a.z)&&Number.isFinite(b.z)){
      const c=older?.get(object.objectId),cz=sameObject(object,c)?c.position?.z:undefined;
      const az=Number.isFinite(cz)?(a.z-2*b.z+cz)/(span*span):0;
      const vz=(a.z-b.z)/span+az*span/2;
      z=a.z+vz*t+az*t*t/2;
      if(a.z>0&&z<=0){dropped++;continue;}
    }
    moved++;
    objects.push({...object,position:{...a,x:a.x+vx*t,y:a.y+vy*t,...(Number.isFinite(z)?{z}:{})}});
  }
  return {...frame,objects,presentationAfterEnd:{policy:'provisional projectile extrapolation after the last frame',elapsedMs:t,moved,dropped}};
}
