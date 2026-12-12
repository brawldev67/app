// Isolated current Spray reference simulation. Authored values remain immutable.
import {NativeEffectComponentClock,nativeEffectPositionFromLogic} from './scene-battle-area-effects.mjs';
import {NativeBattleParticleCore} from './scene-battle-particle-core.mjs';
import {NativeBattleParticleRender,nativeParticleRootFrame} from './scene-battle-particle-render.mjs';
const f=Math.fround,seconds=ms=>f(f(ms)*f(.001));
function referenceSeed(eventId,index,channel){let value=2166136261;for(const c of `${eventId}:${index}:${channel}`)value=Math.imul(value^c.charCodeAt(0),16777619)>>>0;return value&0x7fffffff;}

export function buildSprayFxReference(event,profile,spriteManifest){
  const expected=event.eventKind==='spray-deploy'?'spray_2x2_deploy':event.eventKind==='spray-premium'?'spray_sparkle_premium':null;
  const definition=profile?.effects?.[event.effectName];
  if(!expected||event.effectName!==expected||!definition||definition.Loop!==false||definition['Follow Parent']!==false||definition['Follow Parent Angle']!==false||
      definition['Angle To Spawn Offset']!==false||definition['Effect Space']!==0||definition['Effect Z']!==0||definition['Use Forced Z']!==false||
      event.effectiveLoop!==false||event.initialAngleDegrees!==0||event.forceFollowParent!==false||!Number.isFinite(event.recordingEndTimeMs)||!Number.isFinite(event.startTimeMs))
    throw Error('Current source-bound static Spray FX context required');
  const origin=nativeEffectPositionFromLogic(event.logicPosition,definition),sprites=spriteManifest.sprites??spriteManifest.exports;
  let referenceTimeMs=0,births=0,stopAppliedAtMs=null;
  const seeds=[],keys=new Set(),selectedEmitters=new Set();
  const clock=new NativeEffectComponentClock(definition,{
    onCreate(entry){
      const c=entry.component;
      if(c.__class!=='Emitter'||c.Delay!==0||c['Ground Basis']!==false||c['Use Parent Space']!==false||c['Use Parent Angle']!==false)throw Error('Unexpected Spray FX component');
      const name=c.Emitter.name,source=profile.emitters[name];
      if(!source||source.enemyVersion||source.render.orientToDirection||source.render.billboardInheritScale||source.render.trailImage)throw Error('Unexpected Spray emitter context');
      // Native caller replaces the first realized renderer color curve, before its first nonzero update.
      const data=structuredClone(source);
      if(event.eventKind==='spray-deploy'){
        if(entry.index!==0||name!=='spray_2x2_deploy'||!Array.isArray(event.colorOverride)||event.colorOverride.length!==3)throw Error('Source deploy color override required');
        data.render.color=event.colorOverride.map(f);
      }
      for(const clip of data.movieclip){const key=clip.swf+'#'+clip.name;if(!sprites[key])throw Error('Source Spray SC export missing');keys.add(key);}
      selectedEmitters.add(name);
      const physicsSeed=referenceSeed(event.id,entry.index,0),renderSeed=referenceSeed(event.id,entry.index,1);seeds.push({componentIndex:entry.index,emitter:name,physicsSeed,renderSeed});
      const render=new NativeBattleParticleRender(data,{seed:renderSeed});
      const core=new NativeBattleParticleCore(data,{seed:physicsSeed,effectiveLoop:false,onBorn(p,progress,context){births++;render.born(p,context);},
        onStep(particles,delta){for(const particle of particles)render.update(particle,delta);}});
      return {name,data,core,render,parentScale:f(c.Scale),layer:c.Layer,transformPoint:point=>point.map((v,i)=>f(f(v)+origin[i]))};
    },
    onUpdate(entry,milliseconds){const leaf=entry.leaf;leaf.core.advance(seconds(milliseconds),()=>({rateMultiplier:1,transformPoint:leaf.transformPoint,spawningEnabled:true}));
      return leaf.core.progress()>=1&&leaf.core.particles.length===0;}
  });
  function capture(){const visuals=[];
    for(const entry of clock.entries){const leaf=entry.leaf;if(!leaf)continue;
      for(const particle of leaf.core.particles){const state=leaf.render.frame(particle,{parentScale:leaf.parentScale,parentAlpha:1});if(!state.visible)continue;
        if(state.tailLength!==0)throw Error('Unexpected nonzero Spray particle tail');
        const sprite=sprites[state.spriteKey],rootFrame=state.loopMovieClip?Math.floor(f(f(particle.age)*f(sprite.fps)))%sprite.frames:nativeParticleRootFrame(particle.age,particle.lifetime,sprite.frames);
        visuals.push({kind:'compiled-particle',id:`${event.id}:${entry.index}:${state.index}`,eventId:event.id,objectId:event.objectId,componentIndex:entry.index,
          emitter:leaf.name,spriteKey:state.spriteKey,rootFrame,ageSeconds:particle.age,lifetimeSeconds:particle.lifetime,scaledEffectPosition:state.position,
          parentScale:leaf.parentScale,extraScale:1,particleScale:state.scale,angleDegrees:state.angle,stretch:state.stretch,color:state.color,colorBytes:state.colorBytes,
          groundBasis:false,nativeLayer:leaf.layer,blendOverrideStageBits:state.blendOverrideStageBits,nativeSpriteRouteVerified:state.provenance.nativeSpriteRouteVerified});
      }
    }return visuals;
  }
  clock.advance(0);
  const samples=[{timeMs:0,visuals:capture()}],cacheLimitMs=Math.max(0,event.recordingEndTimeMs-event.startTimeMs);
  let truncatedAtRecordingEnd=false;
  for(let step=1;clock.entries.some(entry=>!entry.started||entry.leaf!==null);step++){
    if(step>12000)throw Error('Source Spray reference exceeded recording limit');
    const timeMs=Math.floor(step*1000/60);if(timeMs>cacheLimitMs){truncatedAtRecordingEnd=true;break;}
    const delta=timeMs-referenceTimeMs;referenceTimeMs=timeMs;
    if(stopAppliedAtMs===null&&Number.isFinite(event.stopEmittingTimeMs)&&event.startTimeMs+referenceTimeMs>=event.stopEmittingTimeMs){
      clock.stop(entry=>entry.leaf.core.stopEmitting());stopAppliedAtMs=event.startTimeMs+referenceTimeMs;
    }
    clock.advance(delta);samples.push({timeMs,visuals:capture()});
  }
  return {event,samples,durationMs:referenceTimeMs,cacheLimitMs,truncatedAtRecordingEnd,stopAppliedAtMs,births,spriteKeys:[...keys],selectedEmitters:[...selectedEmitters],seeds,
    provenance:{nativeCallerAndSourceColorVerified:true,nativeParticleCoreAndScalarRender:true,nativeOwnerStopVerified:true,sourceGeometryAndTimeline:true,
      originalSeedsRecovered:false,originalRenderCadenceRecovered:false,referenceCadenceHz:60,originalWorldSuppressionRecovered:false}};
}

export function sampleSprayFxReference(instance,timeMs){
  const age=timeMs-instance.event.startTimeMs,end=instance.truncatedAtRecordingEnd?instance.cacheLimitMs:instance.durationMs;
  if(age<0||age>end)return [];
  let low=0,high=instance.samples.length-1,found=0;
  while(low<=high){const middle=(low+high)>>>1;if(instance.samples[middle].timeMs<=age){found=middle;low=middle+1;}else high=middle-1;}
  return instance.samples[found].visuals;
}
