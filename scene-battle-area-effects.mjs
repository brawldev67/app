// Pure current70.757 start/clock/release rules for the six recorded Ball areas.
// Core math is native-verified; subsequent renderer cadence and seeds remain
// explicit viewer references. This module does not choose a world transform.
// 888a04 multiplies the ten-bit progress by the signed 32-bit CSV TimeMs.
// The largest product that reaches the native divide by 1000 is INT32_MAX.
const maximumAreaCatchupMs=Math.floor(0x7fffffff/1000);
export function nativeEffectCatchupUpdates(milliseconds){
  if(!Number.isInteger(milliseconds)||milliseconds<0||milliseconds>maximumAreaCatchupMs)throw Error('Bounded native catch-up milliseconds required');
  const updates=Array(Math.floor(milliseconds/33)).fill(33);
  if(milliseconds%33)updates.push(milliseconds%33);
  return updates;
}

export function nativeAreaCatchupMilliseconds(progress,timeMs){
  if(!Number.isInteger(progress)||progress<0||progress>1023||!Number.isInteger(timeMs)||timeMs<0||timeMs>0x7fffffff)
    throw Error('Explicit AreaEffect wire progress and source TimeMs required');
  const product=Math.imul(progress,timeMs);
  return product>=51000?Math.floor(product/1000):0;
}

export function nativeAreaEffectStart(object,resource,manifest){
  const native=resource?.nativeCompiled;
  if(resource?.kind!=='areaEffect'||!native?.firstStartAndColorVerified||
     !native.emptyTraitBonusVerified||manifest?.recordingBinding?.teamPolicy!=='native-non-br')
    throw Error('AreaEffect is outside the verified compiled-effect scope');
  if(!Number.isInteger(object?.teamIndex)||!Number.isInteger(manifest.recordingBinding.viewTeam)||
     object.fxState?.wire?.field_bc!==0||object.fxState?.wire?.field_c0!==0)
    throw Error('AreaEffect current recorded team/scale inputs required');
  const blue=object.teamIndex===manifest.recordingBinding.viewTeam;
  const effectName=native.variants[blue?'blue':'red'];
  const catchupMs=nativeAreaCatchupMilliseconds(object.fxState.wire.field_b0,native.timeMs);
  return {objectId:object.objectId,resourceId:resource.resourceId,effectName,blue,
    initialCatchupMs:catchupMs,initialUpdateChunksMs:nativeEffectCatchupUpdates(catchupMs),
    bonusScale:1,sourceSkinScaleApplied:false,nativeInitialAngleDegrees:0,forceFollowParent:false,effectiveLoop:false,
    activation:'once per native client view, before setting flag1b8',
    afterOrdinaryAreaRemoval:'continue natural effect lifetime',
    provenance:{nativeFirstStartColorAndCatchupVerified:true,nativePlacementVerified:false,
      originalSeedRecovered:false,originalRenderCadenceRecovered:false,
      specialSuppressionRecovered:false}};
}

export function nativeEmitterSourceName(sourceEmitter,emitters,enemy){
  if(typeof sourceEmitter!=='string'||typeof enemy!=='boolean'||!emitters?.[sourceEmitter])
    throw Error('Explicit compiled emitter and controller enemy flag required');
  const alternate=emitters[sourceEmitter].enemyVersion;
  if(typeof alternate!=='string')throw Error('Unknown native emitter enemy reference');
  const selected=enemy&&alternate?alternate:sourceEmitter;
  if(!emitters[selected])throw Error('Missing original native enemy emitter');
  return selected;
}

export function nativeActorPositionFromLogic(position){
  const p=Array.isArray(position)?position:[position?.x,position?.y,position?.z];
  if(p.length!==3||!p.every(x=>Number.isInteger(x)&&x>=-0x80000000&&x<=0x7fffffff))throw Error('Explicit source logic XYZ required');
  return p.map(x=>Math.fround(Math.fround(x)*Math.fround(1/300)));
}

export function nativeEffectPositionFromLogic(position,definition){
  if(!Number.isInteger(definition?.['Effect Z'])||definition['Use Forced Z']!==false)throw Error('Explicit non-forced Effect Z required');
  const f=Math.fround,multiplier=f(1/300),out=nativeActorPositionFromLogic(position);
  out[2]=f(f(definition['Effect Z'])*multiplier+out[2]);
  return out;
}

export function nativeEffectiveFollowParent(definition,forceFollowParent){
  if(typeof definition?.['Follow Parent']!=='boolean'||typeof forceFollowParent!=='boolean')throw Error('Explicit native follow flags required');
  return definition['Follow Parent']||forceFollowParent;
}

export function nativeEffectFollowPosition(parentPositionEffectUnits,definition,environmentFlip){
  if(!Array.isArray(parentPositionEffectUnits)||parentPositionEffectUnits.length!==3||!parentPositionEffectUnits.every(Number.isFinite)||
      !Number.isInteger(definition?.['Effect Z'])||definition['Use Forced Z']!==false||typeof environmentFlip!=='boolean')
    throw Error('Explicit current parent XYZ, Effect Z and native environment flag required');
  const f=Math.fround,p=parentPositionEffectUnits.map(f);
  return [p[0],f(p[1]+f(environmentFlip?-.01:.01)),f(p[2]+f(f(definition['Effect Z'])*f(1/300)))];
}

export function nativeAreaReleaseEffects({suppressed,allowEffectInterrupt,wireFlagD0}){
  if(![suppressed,allowEffectInterrupt,wireFlagD0].every(v=>typeof v==='boolean'))
    throw Error('Explicit native release conditions required');
  return {removeLooping:true,removeInitial:suppressed||allowEffectInterrupt||wireFlagD0};
}

// Current84e384 compares each delay against PRE-update elapsed milliseconds.
// A new leaf gets that update's full delta, not elapsed-delay overshoot.
export class NativeEffectComponentClock {
  constructor(definition,{onCreate,onUpdate}={}){
    if(!Array.isArray(definition?.components)||typeof onCreate!=='function'||typeof onUpdate!=='function')
      throw Error('Explicit compiled definition and leaf callbacks required');
    this.elapsedMs=0;this.onCreate=onCreate;this.onUpdate=onUpdate;
    this.entries=definition.components.map((component,index)=>{
      if(!Number.isInteger(component.Delay)||component.Delay<0||component.Delay>60000)
        throw Error('Unsupported current component delay');
      return {index,component,started:false,leaf:null};
    });
  }
  advance(milliseconds){
    if(!Number.isInteger(milliseconds)||milliseconds<0||milliseconds>2000)
      throw Error('Explicit integer native effect update milliseconds required');
    for(const entry of this.entries){
      if(this.elapsedMs<entry.component.Delay)continue;
      if(!entry.started){entry.started=true;entry.leaf=this.onCreate(entry,this.elapsedMs);}
      if(entry.leaf!==null&&this.onUpdate(entry,milliseconds,this.elapsedMs)===true)entry.leaf=null;
    }
    this.elapsedMs+=milliseconds;
    if(this.elapsedMs>0x7fffffff)throw Error('Native effect elapsed overflow');
  }
  stop(onStop){
    if(typeof onStop!=='function')throw Error('Explicit native component stop callback required');
    for(const entry of this.entries){entry.started=true;if(entry.leaf!==null)onStop(entry);}
  }
}
