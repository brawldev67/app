// Heist safe floating numbers consume explicit projected damage events only.
// Source conditions/geometry: 1007050, 87e29c, 8831d4, 84c100 (70.757).
// Grouping: 8831d4 -> 84b2ec/84c2c0 picks the latest live popup of the same owner,
// group and heal flag within grouping_window_ticks whose largest-hit angle is within
// grouping_max_angle; 84c368 then adds the amount, restarts the count-up and the
// lifetime, re-derives size from the total, and 84c100 re-aims at the newest angle.
// Packet timing, browser glyph metrics and the RNG state are reference inputs: the
// shared UI LCG (6b36cc, global150a6f0) state is not captured, so each popup draws its
// distance factor from an LCG seeded with its event id (provisional).
import {extractNativeDamageEvents,NATIVE_DAMAGE_DEFAULTS,nativeDamageColor,nativeDamageCanGroup,nativeDamageCue} from './battle-native-damage.mjs';
import {DamagePresentationAccumulator,damageDisplayText} from './battle-damage-presentation.mjs';
import {nativeDamageAnchorFromNdc,nativeUpwardDamagePhase} from './battle-native-damage-phase.mjs';
import {nativeDamageRandomStep} from './battle-native-damage-seed.mjs';

const f=Math.fround,fm=(a,b,c)=>f(a*b+c);
const SAFE_BINDINGS=Object.freeze({
  16000123:29000055,16000212:29000452,16000226:29000536,16000273:29001115,
});
// Reused from the existing 60c8b0 native table proof, not Math.sin.
const INTEGER_SINE_360=Object.freeze([0,18,36,54,71,89,107,125,143,160,178,195,213,230,248,265,282,299,316,333,350,367,384,400,416,433,449,465,481,496,512,527,543,558,573,587,602,616,630,644,658,672,685,698,711,724,737,749,761,773,784,796,807,818,828,839,849,859,868,878,887,896,904,912,920,928,935,943,949,956,962,968,974,979,984,989,994,998,1002,1005,1008,1011,1014,1016,1018,1020,1022,1023,1023,1024,1024,1024,1023,1023,1022,1020,1018,1016,1014,1011,1008,1005,1002,998,994,989,984,979,974,968,962,956,949,943,935,928,920,912,904,896,887,878,868,859,849,839,828,818,807,796,784,773,761,749,737,724,711,698,685,672,658,644,630,616,602,587,573,558,543,527,512,496,481,465,449,433,416,400,384,367,350,333,316,299,282,265,248,230,213,195,178,160,143,125,107,89,71,54,36,18,0,-18,-36,-54,-71,-89,-107,-125,-143,-160,-178,-195,-213,-230,-248,-265,-282,-299,-316,-333,-350,-367,-384,-400,-416,-433,-449,-465,-481,-496,-512,-527,-543,-558,-573,-587,-602,-616,-630,-644,-658,-672,-685,-698,-711,-724,-737,-749,-761,-773,-784,-796,-807,-818,-828,-839,-849,-859,-868,-878,-887,-896,-904,-912,-920,-928,-935,-943,-949,-956,-962,-968,-974,-979,-984,-989,-994,-998,-1002,-1005,-1008,-1011,-1014,-1016,-1018,-1020,-1022,-1023,-1023,-1024,-1024,-1024,-1023,-1023,-1022,-1020,-1018,-1016,-1014,-1011,-1008,-1005,-1002,-998,-994,-989,-984,-979,-974,-968,-962,-956,-949,-943,-935,-928,-920,-912,-904,-896,-887,-878,-868,-859,-849,-839,-828,-818,-807,-796,-784,-773,-761,-749,-737,-724,-711,-698,-685,-672,-658,-644,-630,-616,-602,-587,-573,-558,-543,-527,-512,-496,-481,-465,-449,-433,-416,-400,-384,-367,-350,-333,-316,-299,-282,-265,-248,-230,-213,-195,-178,-160,-143,-125,-107,-89,-71,-54,-36,-18]);
const finitePosition=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
const partial=o=>o?.partial===true||o?.complete===false||o?.decodeComplete===false;
const clamp01=x=>Math.max(0,Math.min(1,x));
const SAFE_POPUP_LOOKBACK_MS=15000;
const easeOut=x=>1-(1-clamp01(x))**2;

// FNV-1a of the popup's first event id seeds one native LCG draw (6b36cc) in
// [1-distance_random_fraction, 1+distance_random_fraction].
export function safeDamageRandomFactor(id,config=NATIVE_DAMAGE_DEFAULTS){
  let hash=0x811c9dc5;
  for(const char of String(id)){hash^=char.charCodeAt(0);hash=Math.imul(hash,0x01000193)>>>0;}
  const fraction=config.distanceRandomFraction;
  return fraction>0?nativeDamageRandomStep({state:hash,minimum:1-fraction,maximum:1+fraction}).value:1;
}

/** Popup state at a presentation time: the latest accepted update at or before it. */
export function safeDamagePopupAt(cue,timeMs,config=NATIVE_DAMAGE_DEFAULTS){
  const updates=cue.updates;
  if(!Array.isArray(updates)||!updates.length)return null;
  let index=-1;
  for(let i=0;i<updates.length;i++)if(updates[i].timeMs<=timeMs)index=i;
  if(index<0)return null;
  const update=updates[index],ageMs=timeMs-update.timeMs;
  // Movement keeps its progress across merges and runs the rest of the way on the
  // refreshed lifetime (84c368 rebases +258 from the current progress).
  let movementStart=0;
  for(let i=1;i<=index;i++){
    const previous=updates[i-1],life=previous.lifetimeSeconds*1000;
    const progress=1-(1-clamp01((updates[i].timeMs-previous.timeMs)/life))**config.movementEaseExponent;
    movementStart+=(1-movementStart)*progress;
  }
  const countUp=clamp01(ageMs/1000/config.countUpSeconds);
  const displayedAmount=countUp>=1?update.total:Math.trunc(update.from+(update.total-update.from)*easeOut(countUp));
  // Update pop (update_pop_peak_multiplier/seconds, update_pop_settle_seconds) on merged updates only.
  let pop=1;
  if(index>0){
    const t=ageMs/1000,peak=config.updatePopPeakSeconds,settle=config.updatePopSettleSeconds,m=config.updatePopPeakMultiplier;
    pop=t<peak?1+(m-1)*easeOut(t/peak):t<peak+settle?m-(m-1)*easeOut((t-peak)/settle):1;
  }
  return{update,index,ageMs,displayedAmount,movementStart,pop,
    spawnAgeMs:timeMs-updates[0].timeMs,baseScale:update.size,lifetimeSeconds:update.lifetimeSeconds};
}

function popupUpdate(event,{total,from,critical,maxHit,maxAngle},config){
  const sized=nativeDamageCue({...event,amount:total,critical},config);
  return{timeMs:event.timeMs,tick:event.tick,total,from,critical,angle:event.angle,maxHit,maxAngle,
    size:sized.size,lifetimeSeconds:sized.lifetimeSeconds};
}

export function safeDamageContextKnown(scene){
  return scene?.nativeVersion==='70.757'&&scene?.assetVersion==='70.820.1'&&scene?.gameMode===2
    &&Number.isInteger(scene?.generation)&&Number.isFinite(scene?.map?.unitsPerTile)&&scene.map.unitsPerTile>0
    &&Number.isFinite(scene.map.width)&&scene.map.width>0&&Number.isFinite(scene.map.height)&&scene.map.height>0;
}

/** Null is the explicit default appearance in projected frames. An absent or
 * unknown override cannot be replaced by a guessed flat skinId. */
export function safeDamageIdentity(object){
  const skin=SAFE_BINDINGS[object?.resourceId];
  if(!skin||object?.kind!=='character'||!Number.isSafeInteger(object.objectId)
    ||object.renderState?.characterType!==6||object.playerIndex!==-1
    ||!Number.isInteger(object.teamIndex)||object.teamIndex<0||object.teamIndex>1
    ||!finitePosition(object.position)||object.position.z!==0||partial(object)
    ||object.respawning===true||object.isRespawning===true
    ||!Object.prototype.hasOwnProperty.call(object,'skinOverride'))return null;
  const override=object.skinOverride;
  if(override!==null&&override?.id!==skin||object.skinId!==undefined&&object.skinId!==skin)return null;
  return `${object.objectId}:${object.resourceId}:${skin}:${object.teamIndex}`;
}

export function safeDamageFrameKnown(frame,generation){
  return frame?.generation===generation&&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs)
    &&Array.isArray(frame.objects)&&frame.complete===true&&frame.preview!==true&&!partial(frame)
    &&frame.checksumMatched!==false;
}

/** Each accepted frame extends only its own identity segment. A missing list,
 * partial frame, gap, preview, identity change or generation break ends it. */
export class SafeDamageAccumulator{
  constructor(scene){
    this.scene=scene;this.generation=scene?.generation;this.enabled=safeDamageContextKnown(scene);
    this.previous=new Map();this.lastTick=null;this.lastTime=null;this.serial=0;
    this.presentation=new DamagePresentationAccumulator();this.popups=new Map();
    this.diagnostics={acceptedFrames:0,events:0,merged:0,invalidFrames:0,invalidLists:0,staleFrames:0,
      healthDifferenceFallback:false,nativePopupHistoryRecovered:false,nativeGroupingApplied:true};
  }
  breakContinuity(){this.previous.clear();this.presentation=new DamagePresentationAccumulator();this.popups.clear();}
  /** 84b2ec: the matching live popup with the latest grouped tick, if any. */
  mergeTarget(event){
    let best=null;
    for(const cue of this.popups.get(event.actorId)??[]){
      const last=cue.updates.at(-1);
      if(cue.identity!==event.identity||cue.segment!==event.segment||event.timeMs>=last.timeMs+last.lifetimeSeconds*1000)continue;
      const state={actorId:cue.event.actorId,group:cue.event.group,healing:false,immune:cue.event.immune,tick:last.tick,angle:last.maxAngle};
      if(nativeDamageCanGroup(state,event)&&(!best||last.tick>=best.updates.at(-1).tick))best=cue;
    }
    return best;
  }
  append(frame){
    if(!this.enabled)return[];
    if(!safeDamageFrameKnown(frame,this.generation)){this.breakContinuity();this.diagnostics.invalidFrames++;return[];}
    if(this.lastTick!==null&&frame.tick<=this.lastTick){this.diagnostics.staleFrames++;return[];}
    if(this.lastTime!==null&&frame.timeMs<this.lastTime){this.breakContinuity();this.diagnostics.invalidFrames++;return[];}
    const continuous=this.lastTick!==null&&frame.tick===this.lastTick+1&&frame.timeMs>this.lastTime;
    if(!continuous)this.breakContinuity();
    const current=new Map(),events=[];
    for(const object of frame.objects){
      const key=safeDamageIdentity(object);
      if(!key||!Array.isArray(object.damageNumberEvents))continue;
      let received;
      try{
        // Read only named projected fields. Unrelated raw fields are not used.
        received=extractNativeDamageEvents({tick:frame.tick,objects:[{kind:'character',objectId:object.objectId,
          playerIndex:object.playerIndex,teamIndex:object.teamIndex,damageNumberEvents:object.damageNumberEvents}]}).events;
      }catch{this.diagnostics.invalidLists++;continue;}
      const old=this.previous.get(object.objectId),linked=continuous&&old?.identity===key;
      if(!linked)this.presentation.spacing.delete(object.objectId);
      const segment=linked?old.segment:{id:++this.serial,startTick:frame.tick,endTick:frame.tick};
      segment.endTick=frame.tick;current.set(object.objectId,{identity:key,segment});
      if(!linked)this.popups.delete(object.objectId);
      for(const event of received){
        if(event.healing)continue;
        events.push({...event,id:`safe:${frame.generation}:${event.id}`,kind:'native-damage-event',
          generation:frame.generation,timeMs:frame.timeMs,resourceId:object.resourceId,identity:key,segment});
      }
    }
    for(const id of this.previous.keys())if(!current.has(id)){this.presentation.spacing.delete(id);this.popups.delete(id);}
    this.previous=current;this.lastTick=frame.tick;this.lastTime=frame.timeMs;this.diagnostics.acceptedFrames++;
    this.diagnostics.events+=events.length;
    // Grouping runs event by event; only new constructions advance the spacing counter.
    const fresh=[];
    for(const event of events){
      const target=event.immune?null:this.mergeTarget(event);
      if(target){
        const last=target.updates.at(-1),now=safeDamagePopupAt(target,event.timeMs);
        const bigger=event.amount>last.maxHit;
        target.updates.push(popupUpdate(event,{total:Math.min(0x7fffffff,last.total+event.amount),
          from:now?.displayedAmount??last.total,critical:last.critical||event.critical,
          maxHit:bigger?event.amount:last.maxHit,maxAngle:bigger?event.angle:last.maxAngle},NATIVE_DAMAGE_DEFAULTS));
        target.endTimeMs=event.timeMs+target.updates.at(-1).lifetimeSeconds*1000;
        this.diagnostics.merged++;continue;
      }
      const [cue]=this.presentation.append([event]);
      cue.identity=event.identity;cue.segment=event.segment;cue.randomFactor=safeDamageRandomFactor(event.id);
      cue.updates=[popupUpdate(event,{total:event.amount,from:event.amount,critical:event.critical,
        maxHit:event.amount,maxAngle:event.angle},NATIVE_DAMAGE_DEFAULTS)];
      cue.endTimeMs=event.timeMs+cue.updates[0].lifetimeSeconds*1000;
      if(!event.immune){const list=this.popups.get(event.actorId)??[];list.push(cue);this.popups.set(event.actorId,list);}
      fresh.push(cue);
    }
    for(const [id,list]of this.popups){
      const alive=list.filter(cue=>cue.endTimeMs>frame.timeMs);
      if(alive.length)this.popups.set(id,alive);else this.popups.delete(id);
    }
    return fresh;
  }
}

export function buildSafeDamagePlan(scene){
  const state=new SafeDamageAccumulator(scene),cues=[];
  for(const frame of scene?.frames??[])cues.push(...state.append(frame));
  return{cues,diagnostics:state.diagnostics};
}

export function activeSafeDamageCues(cues,frame,scene){
  if(!safeDamageContextKnown(scene)||!safeDamageFrameKnown(frame,scene.generation))return[];
  const time=frame.presentationTimeMs??frame.timeMs;if(!Number.isFinite(time))return[];
  const actors=new Map(frame.objects.map(object=>[object.objectId,object]));
  let low=0,high=cues.length;
  while(low<high){const mid=(low+high)>>>1;if(cues[mid].event.timeMs<=time)low=mid+1;else high=mid;}
  const result=[];
  // Merged popups outlive their first event; a chain of merges is bounded by the
  // grouping window, so a generous look-back covers it.
  for(let i=low-1;i>=0&&time-cues[i].event.timeMs<=SAFE_POPUP_LOOKBACK_MS;i--){
    const cue=cues[i],event=cue.event,object=actors.get(event.actorId),age=time-event.timeMs;
    if(age<0||time>=(cue.endTimeMs??event.timeMs+cue.lifetimeSeconds*1000)||event.generation!==frame.generation
      ||event.tick>frame.tick||event.segment.endTick<frame.tick
      ||safeDamageIdentity(object)!==event.identity||!Array.isArray(object.damageNumberEvents))continue;
    result.push({cue,object,ageMs:age});
  }
  return result.reverse();
}

const matrixVector=(m,v)=>[0,1,2,3].map(row=>m[row]*v[0]+m[row+4]*v[1]+m[row+8]*v[2]+m[row+12]*v[3]);
const matrixKnown=m=>m?.length===16&&Array.from(m).every(Number.isFinite);

/** Native popup is on App Stage, using the owner's projected position. This
 * adapter explicitly supplies the viewer camera; it is not a native camera capture. */
export function projectSafeDamageOwner(position,{scene,mapYDirection,viewMatrix,projectionMatrix,stage}){
  if(!safeDamageContextKnown(scene)||!finitePosition(position)||position.z!==0
    ||!['row-down','row-up'].includes(mapYDirection)||!matrixKnown(viewMatrix)||!matrixKnown(projectionMatrix))return null;
  const map=scene.map,x=position.x/map.unitsPerTile-map.width/2;
  const y=(mapYDirection==='row-down'?position.y/map.unitsPerTile:map.height-position.y/map.unitsPerTile)-map.height/2;
  const clip=matrixVector(projectionMatrix,matrixVector(viewMatrix,[x,0,y,1]));
  if(!(clip[3]>0)||!clip.every(Number.isFinite))return null;
  const p=nativeDamageAnchorFromNdc({ndc:[clip[0]/clip[3],clip[1]/clip[3]],clipW:clip[3],
    stagePointSize:stage.pointSize,logicalSize:[stage.logicalWidth,stage.logicalHeight],margins:[0,0]});
  return p.known?p.anchor:null;
}

/** 84c244..84c29c. Geometry inputs are explicit; the caller owns source metrics,
 * source scale and reference/captured distance provenance. */
export function safeDamageDirectionalOffsets({direction,width,height,baseScale,distance,lateral,safetyScale}){
  if(!Array.isArray(direction)||direction.length!==2||![...direction,width,height,baseScale,distance,lateral,safetyScale].every(Number.isFinite))return null;
  const [dx,dy]=direction.map(f),w=f(width),h=f(height);
  const half=f(fm(h,Math.abs(dy),fm(w,Math.abs(dx),-h))*.5);
  const extent=fm(f(f(safetyScale)*f(baseScale)),Math.max(0,half),f(distance));
  const startOffset=[f(-dy*f(lateral)),f(f(lateral)*dx)];
  return{startOffset,endOffset:[fm(extent,dx,startOffset[0]),fm(extent,dy,startOffset[1])]};
}

/** Text a popup shows at this time (count-up of a merged total). */
export function safeDamageText(cue,timeMs){
  const state=safeDamagePopupAt(cue,timeMs);
  if(!state)return cue.text;
  return damageDisplayText({...cue.event,amount:state.displayedAmount,critical:state.update.critical});
}

export function safeDamagePhase({cue,object,scene,mapYDirection,viewMatrix,projectionMatrix,stage,textBounds,
  healthRootY,ageMs,viewTeamIndex,source}){
  const first=cue.event,popup=cue.updates?safeDamagePopupAt(cue,first.timeMs+ageMs):null;
  if(cue.updates&&!popup)return null;
  const update=popup?.update,event=update?{...first,critical:update.critical,angle:update.angle}:first;
  const color=nativeDamageColor({...event,
    friendly:Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0?viewTeamIndex===event.teamIndex:null});
  if(!color||!Array.isArray(textBounds)||textBounds.length!==4||!textBounds.every(Number.isFinite))return null;
  const projection={scene,mapYDirection,viewMatrix,projectionMatrix,stage};
  const anchor=projectSafeDamageOwner(object.position,projection);if(!anchor)return null;
  const config=NATIVE_DAMAGE_DEFAULTS;
  // Distance is fixed at construction from the first amount and the drawn factor (883440..88350c).
  const q=Math.max(0,Math.min(first.amount,config.damageMax)-config.damageMin)/(config.damageMax-config.damageMin);
  const randomFactor=Number.isFinite(cue.randomFactor)?cue.randomFactor:1;
  const fraction=1-(1-q)**2,distance=(config.distanceMinMultiplier+(config.distanceMaxMultiplier-config.distanceMinMultiplier)*fraction)*randomFactor;
  const baseScale=(popup?.baseScale??cue.baseScale)*(popup?.pop??1);
  let offsets,direction=null;
  if(event.angle>=0){
    const angle=event.angle%360,dx=Math.trunc(INTEGER_SINE_360[(angle+90)%360]*300/1024),dy=Math.trunc(INTEGER_SINE_360[angle]*300/1024);
    const other=projectSafeDamageOwner({...object.position,x:object.position.x+dx,y:object.position.y+dy},projection);
    if(!other)return null;
    const x=f(other[0]-anchor[0]),y=f(other[1]-anchor[1]),length=f(Math.sqrt(fm(y,y,f(x*x))));
    if(!(length>0))return null;direction=[f(x/length),f(y/length)];
    const lateral=[0,10,-10,20,-20][cue.spacingIndex];
    offsets=safeDamageDirectionalOffsets({direction,width:textBounds[2]-textBounds[0],height:textBounds[3]-textBounds[1],
      baseScale,distance:config.directionalEndDistance*distance,lateral,
      safetyScale:event.critical?config.criticalPopPeakMultiplier:1});
  }else{
    // The current viewer HealthBar root source offset is explicit. Its native
    // animated scale history has not been reconstructed from saved packets.
    if(!Number.isFinite(healthRootY))return null;
    const offsetY=Math.trunc(f(config.upwardHealthBarFactor*f(healthRootY)))+config.upwardOffsetY;
    offsets={startOffset:[cue.startOffset[0],cue.startOffset[1]+offsetY],
      endOffset:[cue.startOffset[0],cue.startOffset[1]+offsetY-config.upwardDistance*distance]};
  }
  if(!offsets)return null;
  const phase=nativeUpwardDamagePhase({ageSeconds:(popup?.ageMs??ageMs)/1000,deltaSeconds:0,
    lifetimeSeconds:popup?.lifetimeSeconds??cue.lifetimeSeconds,baseScale,gravityDrop:cue.gravityDrop,anchor,...offsets,
    spawnAgeSeconds:(popup?.spawnAgeMs??ageMs)/1000,movementStart:popup?.movementStart??0,
    viewport:[0,0,stage.logicalWidth,stage.logicalHeight],textBounds,amount:popup?.displayedAmount??event.amount},source.phaseDefaults);
  return{...phase,color,anchor,direction,...offsets,geometryBasis:event.angle>=0?'native directional source math with viewer owner projection':
    'native upward source offset with current viewer HealthBar root Y',
    mergedUpdates:popup?popup.index:0,displayedTotal:popup?.update.total??event.amount,
    originalRandomFactorRecovered:false,referenceRandomFactor:randomFactor,originalRenderCadenceRecovered:false,
    nativePopupMergeHistoryRecovered:false,nativeGroupingApplied:Boolean(popup),nativeCriticalPopShakeRecovered:false};
}

