import {NativeEffectComponentClock,nativeEmitterSourceName,nativeEffectPositionFromLogic,nativeActorPositionFromLogic,
  nativeEffectiveFollowParent,nativeEffectFollowPosition} from './scene-battle-area-effects.mjs';
import {NativeBattleParticleCore} from './scene-battle-particle-core.mjs';
import {NativeBattleParticleRender,nativeParticleDirection,nativeParticleRootFrame} from './scene-battle-particle-render.mjs';
import {NativeBattleDirectClipClock} from './scene-battle-direct-clip.mjs';
import {nativeParticleDataAtInitialAngle} from './scene-battle-particle-angle.mjs';
import {nativeParticleLoopFrame,PARTICLE_PACKET_ANGLE} from './battle-particle-placement.mjs';
import {observedAreaPosition,observedCompiledObservation,referenceEffectSeed} from './battle-compiled-timeline.mjs';
import {updateParticleParent} from './battle-particle-parent.mjs';
import {isStellaAreaLoopEvent} from './battle-live-stella-area-loop.mjs';
import {isGriffAreaLoopEvent} from './battle-griff-area-loop.mjs';
import {projectileParticleTailSource} from './battle-otis-liquid-tail.mjs';
import {isGaleWindWallLoop} from './battle-gale-windwall.mjs';
import {isInitialModelItemLoop,isInitialArcadeAmmoLoop,isBulletstormShellLoop} from './battle-initial-item-poses.mjs';
import {isInitialPointItemLoop} from './battle-point-item-opacity.mjs';
import {isAmberOilLoop} from './battle-amber-oil.mjs';
import {observedCharacterStatusLoop} from './battle-stun-status.mjs';
import {AREA_PARENT_ANGLE_POLICY,sampleAreaParentAngle} from './battle-area-parent-angle.mjs';
import {sampleRicoTrailParentAngle} from './battle-projectile-motion.mjs';
import {CompiledSampleWriter} from './battle-compiled-samples.mjs';
import {isConductorSignWarning} from './battle-conductor-sign-fx.mjs';
import {deployableDeathParticleStretch} from './battle-deployable-death-fx.mjs';
const f=Math.fround;
const seconds=milliseconds=>f(f(milliseconds)*f(.001));

// Cache independent visual states at an explicit 60 Hz reference cadence. The
// original game seed and device render cadence are not present in the recording.
export function buildCompiledAreaReference(event,profile,manifest,{environmentFlip=false,incremental=false}={}){
  const definition=profile.effects[event.effectName];
  const scaledAreaLoop=isGriffAreaLoopEvent(event)||(event.eventKind==='area-loop'&&event.effectiveLoop===true&&event.liveLifecycle==='observed-area-until-removal');
  const followsAreaAngle=event.eventKind==='area-effect'&&event.parentAnglePolicy===AREA_PARENT_ANGLE_POLICY;
  // 84e5c4 branches directly to leaf update when position follow is off.
  const fixedPrimaryAngle=event.eventKind==='character-immediate'&&event.forceFollowParent===false&&definition?.['Follow Parent']===false&&
    definition['Follow Parent Angle']===true&&definition['Angle To Spawn Offset']===false&&definition['Ignore Initial Angle']===false;
  const explicitParentAngle=(followsAreaAngle||['character-immediate','character-hit','character-state-loop','projectile-trail','projectile-terminal','character-charge-loop'].includes(event.eventKind))&&definition?.['Follow Parent']===true&&event.requiresParentAngleReference===true&&typeof event.parentAnglePolicy==='string'&&
    event.observations?.length>0&&event.observations.every(row=>Number.isFinite(row.parentAngleDegrees));
  // f9935c zeroes area c4/c8 and f994c8 writes c4 only when AreaEffectData+0x1c4 is 1 or 3. Without that
  // wire field the parent angle stays 0, and without Follow Parent Angle the spawn offset turns by the zero
  // initial angle only: an identity (FinxTeleport).
  const zeroAreaSpawnOffset=event.eventKind==='area-effect'&&event.constantAreaParentAngle===0&&
    event.nativeInitialAngleDegrees===0&&definition?.['Follow Parent Angle']===false;
  if(!definition||typeof event.effectiveLoop!=='boolean'||definition['Effect Space']!==0||!Number.isInteger(definition['Effect Z'])||definition['Use Forced Z']!==false||
      typeof definition['Follow Parent Angle']!=='boolean'||typeof definition['Angle To Spawn Offset']!=='boolean'||
      definition['Follow Parent Angle']&&!explicitParentAngle&&!fixedPrimaryAngle||definition['Angle To Spawn Offset']&&!explicitParentAngle&&!zeroAreaSpawnOffset||!Number.isInteger(event.nativeInitialAngleDegrees)||typeof environmentFlip!=='boolean'||
      event.initialParentAlpha!==1||event.defaultExtraScale!==1)throw Error('Compiled area outside the audited default context');
  let referenceTimeMs=0,births=0,stopAppliedAtMs=null,parentReleased=false;
  const selectedEmitters=new Set(),spriteKeys=new Set(),seeds=[];
  const firstPosition=event.observations[0].position;
  const effectiveFollow=nativeEffectiveFollowParent(definition,event.forceFollowParent);
  // Character muzzle origin and subsequent parent endpoints are distinct.
  let controllerOrigin=nativeEffectPositionFromLogic(event.initialLogicPosition??firstPosition,definition);
  const updateFollow=()=>{
    const now=event.startTimeMs+referenceTimeMs;
    if(event.removalTimeMs!==null&&now>=event.removalTimeMs)parentReleased=true;
    if(!effectiveFollow||parentReleased)return;
    const position=observedAreaPosition(event,now)??firstPosition;
    controllerOrigin=nativeEffectFollowPosition(nativeActorPositionFromLogic(position),definition,environmentFlip);
    for(const entry of clock.entries)if(entry.leaf&&(!definition['Follow Parent Angle']||entry.leaf.kind==='movieclip'))entry.leaf.origin=[...controllerOrigin];
  };
  const clock=new NativeEffectComponentClock(definition,{
    onCreate(entry){
      const c=entry.component;
      if(c.__class==='Sound')return null;
      if(c.__class==='Emitter'){
        // Use Parent Angle (component +0xb -> emitter leaf +0x29) is applied when drawing (see capture).
        if(c['Use Parent Space']!==false||typeof c['Use Parent Angle']!=='boolean'||typeof c['Ground Basis']!=='boolean'||!Number.isFinite(c.Scale))throw Error('Unverified compiled emitter placement option');
        // 84f3dc..84f400 -> 84f634: an Emitter component whose emitter name is empty creates no leaf; the later
        // components still run (berry_def_buddy_oc_atk_ground_corn).
        if(c.Emitter===null)return null;
        const name=nativeEmitterSourceName(c.Emitter.name,profile.emitters,!event.blue),source=profile.emitters[name];
        selectedEmitters.add(name);
        // 7093e4..709414 caps births at capacity minus the existing particles.
        if(source?.emitter?.maxParticleCount===0)return null;
        const data=nativeParticleDataAtInitialAngle(source,event.nativeInitialAngleDegrees);
        // 0x869954..0x8699b0: the Spray view replaces the first emitter's colour curve (battle-live-spray-fx.mjs).
        if(entry.index===0&&event.eventKind==='item-spray-deploy'&&Array.isArray(event.emitterColorOverride))data.render.color=event.emitterColorOverride.map(f);
        if(data.render.billboardInheritScale!==false)throw Error('Particle inherit-scale branch requires separate geometry evidence');
        const boundedStatus=event.eventKind==='character-status-active'&&event.referenceStateField==='flag_346'&&
          ['overchargeactive','overchargeactive_red','overchargebuddyactive','overchargebuddyactive_red'].includes(event.effectName)&&
          (Number.isFinite(event.recordingEndTimeMs)&&event.recordingEndTimeMs>=event.startTimeMs||incremental===true&&event.liveLifecycle==='observed-active-until-stop');
        const boundedCharge=incremental===true&&event.eventKind==='character-charge-loop'&&event.referenceStateField==='flag_240'
          &&event.liveLifecycle==='observed-charge-until-stop'&&['gadget_max_dash','gadget_max_dash_red','shelly_def_buddy_gadget_dash','shelly_def_buddy_gadget_dash_red'].includes(event.effectName);
        const boundedArea=incremental&&(isStellaAreaLoopEvent(event)||isAmberOilLoop(event)||event.eventKind==='area-effect'&&event.loopingAreaEffect===true&&event.effectiveLoop===true||event.eventKind==='area-effect'&&event.interruptOnRemoval===true||scaledAreaLoop||isGaleWindWallLoop(event)||isInitialModelItemLoop(event)||isInitialArcadeAmmoLoop(event)||isInitialPointItemLoop(event)||isBulletstormShellLoop(event)||isConductorSignWarning(event));
        const boundedStun=incremental&&observedCharacterStatusLoop(event);
        const boundedState=incremental===true&&event.eventKind==='character-state-loop'&&event.liveLifecycle==='observed-state-until-stop';
        // The Spray shine spawns until its item is removed (battle-live-spray-fx.mjs).
        const boundedSpray=incremental===true&&event.eventKind==='item-spray-premium';
        if(event.eventKind!=='projectile-trail'&&!boundedStatus&&!boundedCharge&&!boundedArea&&!boundedStun&&!boundedState&&!boundedSpray&&(event.effectiveLoop||data.emitter.components.some(value=>value.__class==='SpawnRate'&&value.infinite)))throw Error('Non-trail effect must have a bounded native lifetime');
        for(const clip of data.movieclip){const key=clip.swf+'#'+clip.name;if(!manifest.exports[key])throw Error('Original particle SC export missing');spriteKeys.add(key);}
        const physicsSeed=referenceEffectSeed(event.eventId,entry.index,0),renderSeed=referenceEffectSeed(event.eventId,entry.index,1);
        seeds.push({componentIndex:entry.index,emitter:name,physicsSeed,renderSeed});
        // 71c8e0 -> 71c9d0: billboard align 2 without inherited scale takes the fixed game X/-Y/+Z axes. First
        // measured on Max's OC ground (max_def_oc_ground); the branch depends only on these emitter inputs, so it
        // applies to every emitter (e.g. janet_def_ulti_explosion inside Bonnie's ulti explosion). Tails stay out.
        const fixedXY=data.render.billboardAlign===2&&data.render.billboardInheritScale===false&&
          !data.render.orientToDirection&&data.render.tailLength===0&&data.render.tailLengthJitter===0;
        const verifiedSourceStretch=deployableDeathParticleStretch(event,name,data,manifest.assetVersion);
        const render=new NativeBattleParticleRender(data,{seed:renderSeed,fixedXY,verifiedSourceStretch});
        const liquidTail=projectileParticleTailSource(event,name);
        const idPrefix=`${event.eventId}:${entry.index}:`;
        const core=new NativeBattleParticleCore(data,{seed:physicsSeed,effectiveLoop:event.effectiveLoop,onBorn(p,progress,context){
          births++;const state=render.born(p,context);state.visualId=idPrefix+state.index;
        },
          onStep(particles,delta){if(liquidTail)render.tailStep=delta;for(const particle of particles)render.update(particle,delta);}});
        const offset=data.emitter.spawnPointOffset;
        const leaf={kind:'particle',name,data,core,render,liquidTail,origin:[...controllerOrigin],parentScale:f(f(c.Scale)*f(event.bonusScale)),groundBasis:c['Ground Basis'],layer:c.Layer,
          currentAngleDegrees:f(event.nativeInitialAngleDegrees),previousIntegerAngle:event.nativeInitialAngleDegrees,originalSpawnOffset:[offset.x,offset.y,offset.z]};
        leaf.transformPoint=point=>point.map((value,index)=>f(f(value)+leaf.origin[index]));return leaf;
      }
      if(c.__class==='MovieClip'){
        if(c['Targeted Animation']!==false||c['Target Offset Z']!==0||!Array.isArray(c.Scale)||c.Scale.length!==2||typeof c['Ground Basis']!=='boolean')throw Error('Unverified compiled MovieClip option');
        const key=c.SC.name+'#'+c.MovieClip.name,spec=manifest.exports[key];if(!spec)throw Error('Original compiled MovieClip export missing');spriteKeys.add(key);
        return {kind:'movieclip',id:`${event.eventId}:${entry.index}:clip`,key,
          clock:new NativeBattleDirectClipClock({frames:spec.frames,fps:spec.fps,loop:event.effectiveLoop}),origin:[...controllerOrigin],scale:c.Scale.map(f),groundBasis:c['Ground Basis'],layer:c.Layer};
      }
      throw Error('Unimplemented compiled visual component '+c.__class);
    },
    onUpdate(entry,milliseconds){
      const leaf=entry.leaf;
      if(leaf.kind==='movieclip'){
        if(followsAreaAngle&&!parentReleased)leaf.areaParentAngle=sampleAreaParentAngle(event.observations,event.startTimeMs+referenceTimeMs);
        // 0x881df8: the view sets the AttackBuildUpEffect angle to the received hold angle on every update.
        if(event.holdAngleFollow===true&&!parentReleased){
          const angle=observedCompiledObservation(event,event.startTimeMs+referenceTimeMs)?.holdAngleDegrees;
          if(Number.isFinite(angle))leaf.areaParentAngle=angle;
        }
        leaf.clock.update(milliseconds);return leaf.clock.finished;
      }
      if(explicitParentAngle&&(definition['Follow Parent Angle']||definition['Angle To Spawn Offset'])){
        const observation=observedCompiledObservation(event,event.startTimeMs+referenceTimeMs)??event.observations[0];
        updateParticleParent(leaf,{followPosition:effectiveFollow&&!parentReleased,origin:controllerOrigin,
          followAngle:definition['Follow Parent Angle']&&!parentReleased,parentAngleDegrees:followsAreaAngle
            ?sampleAreaParentAngle(event.observations,event.startTimeMs+referenceTimeMs)
            :sampleRicoTrailParentAngle(observation,event.startTimeMs+referenceTimeMs),
          rotateSpawnOffset:definition['Angle To Spawn Offset']});
      }
      leaf.core.advance(seconds(milliseconds),()=>({rateMultiplier:1,transformPoint:leaf.transformPoint,spawningEnabled:true}));
      return !leaf.core.effectiveLoop&&leaf.core.progress()>=1&&leaf.core.particles.length===0;
    }
  });
  const capture=(timeMs=event.startTimeMs+referenceTimeMs)=>{
    const visuals=[];
    const controllerScale=scaledAreaLoop?observedCompiledObservation(event,timeMs)?.controllerScale:null;
    for(const entry of clock.entries){
      const leaf=entry.leaf;if(!leaf)continue;
      if(leaf.kind==='movieclip'){
        visuals.push({kind:'compiled-movieclip',id:leaf.id,eventId:event.eventId,objectId:event.objectId,componentIndex:entry.index,
          spriteKey:leaf.key,rootFrame:leaf.clock.frame,ageSeconds:seconds(leaf.clock.elapsedMilliseconds),alpha:leaf.clock.alpha,
          effectPosition:[...leaf.origin],scale:leaf.scale,parentScale:controllerScale??event.bonusScale,extraScale:event.defaultExtraScale,
          angleDegrees:leaf.areaParentAngle??event.nativeInitialAngleDegrees,...(followsAreaAngle?{cameraAdjustedAreaAngle:true}:{}),
          ...(fixedPrimaryAngle||event.cameraAdjustedInitialAngle===true?{cameraAdjustedInitialAngle:true}:{}),
          groundBasis:leaf.groundBasis,nativeLayer:leaf.layer,placement:'native-non-targeted-no-3d-parent'});continue;
      }
      const parentScale=scaledAreaLoop?f(f(entry.component.Scale)*controllerScale):leaf.parentScale;
      // 0x833720: with Use Parent Angle, each draw replaces every particle's accumulated angle with the
      // effect angle (leaf +0x14) + 180, or + 0 while global 0x144f158 (environmentFlip) is set.
      const parentAngle=entry.component['Use Parent Angle']===true?f(leaf.currentAngleDegrees+(environmentFlip?0:180)):null;
      for(const particle of leaf.core.particles){
        if(parentAngle!==null)leaf.render.states.get(particle).angle=parentAngle;
        const state=leaf.render.frame(particle,{parentScale,parentAlpha:event.initialParentAlpha});
        // 71d08c..71d0a4 and 71d770 keep the authored local rotation when
        // the world matrix has already aligned a positive tail to velocity.
        const renderState=leaf.render.states.get(particle);
        // frame() and the direction cache already hold binary32 values.
        let angle=state.angle;
        const authoredDirection=state.orientToDirection===false||state.orientToDirection===true&&state.tailLength>0;
        if(!authoredDirection||!Number.isFinite(angle)||!Number.isFinite(state.directionAngle)){
          const direction=nativeParticleDirection({angle,orientToDirection:state.orientToDirection&&state.tailLength===0,
            velocityXY:[f(particle.current[0]-particle.previous[0]),f(particle.current[1]-particle.previous[1])],
            previousDirection:state.directionAngle,packetAngle:PARTICLE_PACKET_ANGLE,packetXY:[300,-300]});
          angle=direction.angle;renderState.directionAngle=direction.cachedDirection;
        }
        let flippedParticleAngle;
        if(event.mirrorParticleDirections&&state.orientToDirection){
          // 833ac0 moves orientToDirection to the wrapper. 833830..833860
          // replaces the accumulated angle when XY moves. Zero velocity keeps
          // the last angle. These sources have zero rotation speed and jitter.
          const dx=f(particle.current[0]-particle.previous[0]),dy=f(particle.current[1]-particle.previous[1]);
          if(f(f(dx*dx)+f(dy*dy))>0)renderState.mirrorDirectionRadians=f(Math.atan2(dy,dx));
          const radians=renderState.mirrorDirectionRadians;
          angle=state.angle;
          if(radians!==undefined){
            const degrees=radians*f(57.2957763671875);
            angle=f(f(degrees+180)+state.angle);
            flippedParticleAngle=f(f(degrees)+state.angle);
          }
        }
        // The native tail width belongs to the SC selected for this particle.
        const tailWidth=state.tailLength&&(state.spriteKey===leaf.liquidTail?.key?leaf.liquidTail.width:leaf.liquidTail?.widths?.[state.spriteKey]);
        if(state.tailLength!==0&&!tailWidth)
          throw Error('Nonzero particle tail requires its native geometry branch');
        if(!state.visible)continue;
        const spec=manifest.exports[state.spriteKey];
        const rootFrame=state.loopMovieClip?nativeParticleLoopFrame(particle.age,spec.fps,spec.frames):nativeParticleRootFrame(particle.age,particle.lifetime,spec.frames);
        visuals.push({kind:'compiled-particle',id:renderState.visualId,eventId:event.eventId,objectId:event.objectId,componentIndex:entry.index,
          emitter:leaf.name,spriteKey:state.spriteKey,rootFrame,ageSeconds:particle.age,lifetimeSeconds:particle.lifetime,
          scaledEffectPosition:state.position,parentScale,extraScale:event.defaultExtraScale,
          ...(state.tailLength>0?{liquidTail:{spriteWidth:tailWidth,position:[...particle.current],anchor:[...renderState.anchor],
            delta:particle.current.map((v,i)=>f(v-particle.previous[i])),step:leaf.render.tailStep,age:particle.age,length:state.tailLength}}:{}),
          particleScale:state.scale,angleDegrees:angle,stretch:state.stretch,color:state.color,colorBytes:state.colorBytes,
          ...(flippedParticleAngle===undefined?{}:{flippedParticleAngle}),
          ...(state.billboardAlign===2?{fixedXY:true}:{}),
          groundBasis:leaf.groundBasis,nativeLayer:leaf.layer,blendOverrideStageBits:state.blendOverrideStageBits,nativeSpriteRouteVerified:state.provenance.nativeSpriteRouteVerified});
      }
    }
    return visuals;
  };
  updateFollow();clock.advance(0);
  for(const milliseconds of event.initialUpdateChunksMs)clock.advance(milliseconds);
  // Live (incremental) callers: one unsupported native branch ends only this
  // effect; the strict recording path still throws.
  let liveFailure=null;
  const liveCapture=()=>{try{return capture();}catch(error){if(!incremental)throw error;liveFailure=error.message;return [];}};
  const writer=new CompiledSampleWriter(profile.emitters??{});
  const samples=[writer.append(0,liveCapture())];
  // Live callers retain this exact source/core clock and advance only as far as
  // already received input. No future owner position or terminal frame is used.
  if(incremental){
    let step=1;
    const instance={event,samples,durationMs:0,liveReceivedThroughMs:0,finished:false,spriteKeys:[],selectedEmitters:[],seeds,
      provenance:{nativeAreaStartAndCatchup:false,nativeParticleCoreAndScalarRender:true,nativeParticlePlacementKernels:true,
        originalSeedsRecovered:false,originalRenderCadenceRecovered:false,referenceCadenceHz:60,incremental:true,futureFramesUsed:false}};
    const sync=()=>Object.assign(instance,{durationMs:referenceTimeMs,births,stopAppliedAtMs,parentReleased,
      spriteKeys:[...spriteKeys],selectedEmitters:[...selectedEmitters],liveFailure,
      finished:liveFailure!==null||!clock.entries.some(entry=>!entry.started||entry.leaf!==null)});
    instance.advanceTo=absoluteTimeMs=>{
      const age=absoluteTimeMs-event.startTimeMs;
      if(!Number.isFinite(age)||age<instance.liveReceivedThroughMs)throw Error('Live effect time must advance monotonically');
      let updates=0;
      try{while(liveFailure===null&&clock.entries.some(entry=>!entry.started||entry.leaf!==null)){
        const timeMs=Math.floor(step*1000/60);if(timeMs>age)break;
        if(++updates>12000)throw Error('Live effect input gap exceeds bounded incremental work');
        const delta=timeMs-referenceTimeMs;referenceTimeMs=timeMs;step++;
        if(stopAppliedAtMs===null&&Number.isFinite(event.stopEmittingTimeMs)&&event.startTimeMs+referenceTimeMs>=event.stopEmittingTimeMs){
          clock.stop(entry=>{
            // A status clip has no particles to run out; it ends with its status.
            if(entry.leaf.kind!=='particle'&&event.liveLifecycle==='observed-state-until-stop'){entry.leaf=null;return;}
            if(entry.leaf.kind!=='particle')throw Error('Live stop requires an emitter');entry.leaf.core.stopEmitting();
          });
          stopAppliedAtMs=event.startTimeMs+referenceTimeMs;
        }
        updateFollow();clock.advance(delta);samples.push(writer.append(timeMs,capture()));
      }
      // A packet can arrive between the 60 Hz reference steps. Its loop controller
      // resizes existing leaves immediately without advancing their particle clocks.
      if(scaledAreaLoop&&liveFailure===null&&age>samples.at(-1).timeMs)
        samples.push(writer.append(age,capture(absoluteTimeMs)));
      }catch(error){liveFailure=error.message;}
      instance.liveReceivedThroughMs=age;sync();if(instance.finished)writer.finish();return instance;
    };
    sync();if(instance.finished)writer.finish();return instance;
  }
  const cacheLimitMs=event.recordingEndTimeMs===undefined?Infinity:Math.max(0,event.recordingEndTimeMs-event.startTimeMs);let truncatedAtRecordingEnd=false;
  for(let step=1;clock.entries.some(entry=>!entry.started||entry.leaf!==null);step++){
    if(step>12000)throw Error('Source reference effect exceeded the bounded cache window');
    const timeMs=Math.floor(step*1000/60);if(timeMs>cacheLimitMs){truncatedAtRecordingEnd=true;break;}
    const delta=timeMs-referenceTimeMs;referenceTimeMs=timeMs;
    if(stopAppliedAtMs===null&&Number.isFinite(event.stopEmittingTimeMs)&&event.startTimeMs+referenceTimeMs>=event.stopEmittingTimeMs){
      clock.stop(entry=>{if(entry.leaf.kind!=='particle')throw Error('Trail stop needs separate non-emitter proof');entry.leaf.core.stopEmitting();});stopAppliedAtMs=event.startTimeMs+referenceTimeMs;
    }
    updateFollow();
    clock.advance(delta);samples.push(writer.append(timeMs,capture()));
  }
  writer.finish();
  // Follow Bone (e.g. nori_def_atk_charge on bait_fx_s): the drawing side offsets the instance to that bone.
  return {event,followBone:typeof definition['Follow Bone']==='string'&&definition['Follow Bone']?definition['Follow Bone']:null,samples,durationMs:referenceTimeMs,cacheLimitMs,truncatedAtRecordingEnd,stopAppliedAtMs,parentReleased,births,spriteKeys:[...spriteKeys],selectedEmitters:[...selectedEmitters],seeds,
    provenance:{nativeAreaStartAndCatchup:true,nativeParticleCoreAndScalarRender:true,nativeParticlePlacementKernels:true,
      originalSeedsRecovered:false,originalRenderCadenceRecovered:false,referenceCadenceHz:60,
      sourceSkinScaleApplied:false,positionInterpolation:false,worldSuppressionRecovered:false,environmentFlipReference:environmentFlip,originalEnvironmentFlipRecovered:false}};
}

export function compiledAreaSample(instance,timeMs){
  const requestedAge=timeMs-instance.event.startTimeMs;
  // At the live edge hold the latest received sample; do not extrapolate a
  // particle clock or blink it off between network arrivals.
  const age=Number.isFinite(instance.liveReceivedThroughMs)&&!instance.finished?Math.min(requestedAge,instance.liveReceivedThroughMs):requestedAge;
  const end=Number.isFinite(instance.liveReceivedThroughMs)?instance.liveReceivedThroughMs:instance.truncatedAtRecordingEnd?instance.cacheLimitMs:instance.durationMs;
  if(age<0||age>end||instance.event.release?.removeInitial&&timeMs>=instance.event.removalTimeMs||
      instance.event.parentRelease?.visibleAfterRelease===false&&timeMs>=instance.event.removalTimeMs)return [];
  const samples=instance.samples;let low=0,high=samples.length-1,found=0;
  while(low<=high){const middle=(low+high)>>>1;if(samples[middle].timeMs<=age){found=middle;low=middle+1;}else high=middle-1;}
  return samples[found].visuals;
}
