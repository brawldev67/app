import {nativeProjectileTerminalEvent,nativeProjectileTerminalPlan,projectileTerminalFlag,nativeProjectileTrailTransition,
  nativeProjectileTrailPlan} from './scene-battle-projectile-events.mjs';
import {nativeProjectileVisibility} from './battle-fx-timeline.mjs';
import {nativeNormalProjectileAngle} from './battle-fx-transform.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {ricoBounces} from './battle-projectile-motion.mjs';
import {otisTileHitSource,otisTileHitPlan} from './battle-otis-tile-hit.mjs';
import {tileExplosionPosition} from './battle-tile-explosions.mjs';
import {liveProjectileResource} from './battle-fx-library.mjs';
const f=Math.fround,referenceFrameMs=1000/60;

function trailPlan(object,transition,manifest,definitions,modelDegrees) {
  const resource=manifest.resources[object.resourceId],rendering=resource.nativeLocal.rendering;
  if(!transition.createEffectName)return null;
  const blue=object.teamIndex===manifest.recordingBinding.viewTeam;
  const variants=manifest.effectNameVariants[transition.createEffectName],effectName=variants?.[blue?'blue':'red'],definition=definitions[effectName];
  if(variants&&effectName===null)return null;
  if([0,3].includes(rendering)&&definition?.['Follow Parent Angle']===false){
    const plan=nativeProjectileTrailPlan(object,transition,manifest,definitions);
    if(rendering===3&&Number.isInteger(modelDegrees))plan.nativeInitialAngleDegrees=nativeNormalProjectileAngle(modelDegrees,manifest.normalViewAngles);
    return plan;
  }
  if(![0,2,3,4].includes(rendering)||!resource.nativeCompiledTrail.angleSourceVerified)throw Error('Unsupported native trail angle branch');
  const wire={...object.fxState?.decoded,...object.fxState?.wire},position=object.position;
  if(wire.flag_208!==false||wire.field_204!==undefined&&wire.field_204!==0&&wire.field_204!==transition.specialState
    ||!Number.isInteger(object.teamIndex)||![position?.x,position?.y,position?.z].every(Number.isInteger))throw Error('Primary trail inputs unavailable');
  // Angle To Spawn Offset rotates the emitter spawn offset by the followed parent angle (updateParticleParent);
  // it is accepted only together with Follow Parent Angle, where that angle is the explicit view214 reference.
  if(!definition||typeof definition['Follow Parent Angle']!=='boolean'||typeof definition['Angle To Spawn Offset']!=='boolean'
      ||definition['Angle To Spawn Offset']&&definition['Follow Parent Angle']!==true||definition['Effect Space']!==0
      ||definition['Follow Parent Angle']&&definition['Follow Parent']!==true)
    throw Error('Unsupported primary trail definition context');
  // 864918 loads the same view214 used by primary TrailEffect for both native
  // UseZFrames and vertical-mirror SC paths. These paths change SC presentation,
  // and do not replace the already computed normal-view angle passed to FX.
  return {objectId:object.objectId,resourceId:object.resourceId,effectName,blue,logicPosition:[position.x,position.y,position.z],
    initialCatchupMs:0,nativeInitialAngleDegrees:nativeNormalProjectileAngle(rendering===3?0:wire.field_214,manifest.normalViewAngles),
    initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,forceFollowParent:true,effectiveLoop:definition.Loop,
    ...(resource.nativeMetadata?.branches?.mirrorTrailDirections?{mirrorParticleDirections:true}:{}),
    sourceSkinScaleApplied:false,...(definition['Follow Parent Angle']?{requiresParentAngleReference:true,
      parentAnglePolicy:'native projectile view214 from observed endpoint angle; original view smoothing unavailable'}:{}),
    provenance:{nativePrimaryTrailAngle:'view214 at864918',originalRenderClockRecovered:false,
      originalSeedRecovered:false,anchor:'received projectile endpoint reference'}};
}

export class LiveProjectileLifecycle {
  constructor(scene,manifest,profile,{capacity=24000,terrain=null}={}) {
    this.terrain=terrain;
    this.scene=scene;this.manifest=manifest;this.profile=profile;this.capacity=capacity;
    this.active=new Map();this.running=new Map();this.instances=[];this.frameTimes=new Map();this.received=[];this.lastTick=null;
    this.diagnostics={observations:0,lifetimes:0,trails:0,terminalEvents:0,consumptions:0,emptySources:0,
      hiddenStops:0,removalStops:0,interPacketTriggers:0,roles:{},unsupported:{},discontinuities:0,
      originalSeedsRecovered:false,originalRenderClockRecovered:false,recordingSidecarUsed:false,
      terminalTrailDeletes:0,wireSuppressed:0,tileHits:0,wireFlag21c:'received for UniqueProperty 7; constructor default for other verified resources',
      timing:'60Hz reference terminal updates between already received adjacent packets; no future extrapolation',
      removal:'missing projectile alone never generates a terminal hit'};
  }
  skip(reason){
    this.diagnostics.unsupported[reason]=(this.diagnostics.unsupported[reason]??0)+1;
    // Which resource each reason came from (audits): the object the per-frame loop is on, if any.
    const resourceId=this.currentResourceId;
    if(resourceId!=null){const byResource=(this.diagnostics.unsupportedByResource??={})[reason]??={};byResource[resourceId]=(byResource[resourceId]??0)+1;}
  }
  start(plan,eventKind,life,object,tick,timeMs,secondaryRole) {
    const event={...plan,eventId:`live-projectile:${this.scene.generation}:${life.objectId}:${life.firstTick}:${eventKind}${secondaryRole?':'+secondaryRole:''}`,
      eventKind,firstTick:life.firstTick,startTimeMs:timeMs,triggerTick:tick,initialUpdateChunksMs:[],bonusScale:plan.initialParentScale,
      observations:[{tick,timeMs,position:{...object.position},...(plan.requiresParentAngleReference?{parentAngleDegrees:plan.referenceParentAngle??plan.nativeInitialAngleDegrees}:{})}],removalTimeMs:null,stopEmittingTimeMs:null,
      worldSuppression:{source:'explicit-viewer-reference',suppressed:false,originalStateRecovered:false}};
    if(eventKind==='projectile-trail'&&ricoBounces(life.resource))
      event.referencePositionInterpolation='Rico received-endpoint/reflection reference';
    // One effect outside the audited context is skipped and counted; it must not stop the live page.
    let instance;try{instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:true});}
    catch(error){this.skip(error.message);return null;}
    const entry={event,instance};this.instances.push(instance);this.running.set(event.eventId,entry);return entry;
  }
  // A destroyed tile's explosion (battle-tile-explosions.mjs, 0x842de0): no owner and no team, so the effect itself.
  tileExplosion(frame,index,effectName) {
    const event={eventId:`live-tile-explosion:${this.scene.generation}:${index}:${frame.tick}`,eventKind:'tile-explosion',
      objectId:null,resourceId:null,effectName,blue:true,firstTick:frame.tick,startTimeMs:frame.timeMs,triggerTick:frame.tick,
      initialCatchupMs:0,initialUpdateChunksMs:[],nativeInitialAngleDegrees:0,initialParentAlpha:1,initialParentScale:1,
      defaultExtraScale:1,bonusScale:1,sourceSkinScaleApplied:false,forceFollowParent:false,effectiveLoop:false,
      observations:[{tick:frame.tick,timeMs:frame.timeMs,position:tileExplosionPosition(this.scene,index)}],
      removalTimeMs:null,stopEmittingTimeMs:null,tileIndex:index};
    let instance;try{instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:true});}
    catch(error){this.skip(error.message);return null;}
    this.instances.push(instance);this.running.set(event.eventId,{event,instance});
    this.diagnostics.tileExplosions=(this.diagnostics.tileExplosions??0)+1;return instance;
  }
  stopTrail(life,timeMs,reason) {
    for(const entry of life.trails){
      if(entry.event.stopEmittingTimeMs!==null || entry.instance.finished)continue;
      entry.event.stopEmittingTimeMs=timeMs;entry.event.stopReason=reason;
      this.diagnostics[reason==='owner-removed'?'removalStops':'hiddenStops']++;
    }
  }
  terminal(life,object,frame,timeMs,timer,nativeManifest) {
    if(life.consumed)return;
    const wire={...object.fxState?.decoded,...object.fxState?.wire};
    const flag=projectileTerminalFlag(life.resource,wire);
    if(flag===null){this.skip('projectile-terminal-flag-unavailable');return;}
    const selection=nativeProjectileTerminalEvent({lifeState:wire.field_1e8,deathTimerSeconds:timer,
      alreadyEmitted:false,wireFlag21c:flag},life.resource.skinSourceFields);
    if(!selection.consumedAfter)return;
    life.consumed=true;this.diagnostics.consumptions++;
    if(selection.wireSuppressed)this.diagnostics.wireSuppressed++;
    else this.diagnostics.roles[selection.requestedRole]=(this.diagnostics.roles[selection.requestedRole]??0)+1;
    if(timeMs>frame.timeMs)this.diagnostics.interPacketTriggers++;
    if(life.resource.nativeMetadata?.branches?.terminalDeletesTrail){
      for(const {event,instance} of life.trails){
        if(event.stopEmittingTimeMs!==null||instance.finished)continue;
        // The native manager deletes the entire handle, including living particles.
        // Keep samples before the trigger available for a backward seek.
        instance.advanceTo(timeMs);
        event.removalTimeMs=timeMs;event.parentRelease={visibleAfterRelease:false};
        instance.finished=true;this.running.delete(event.eventId);this.diagnostics.terminalTrailDeletes++;
      }
    }else this.stopTrail(life,timeMs,'native-hidden');
    let plan;
    try{plan=nativeProjectileTerminalPlan(object,selection,nativeManifest);}
    catch(error){this.skip(error.message);return;}
    if(!plan){if(!selection.wireSuppressed)this.diagnostics.emptySources++;return;}
    if(life.resource.nativeMetadata?.branches?.mirrorTerminalDirections)plan.mirrorParticleDirections=true;
    const definition=this.profile.effects[plan.effectName];
    if(definition?.['Follow Parent Angle'] && definition['Follow Parent'] && Number.isInteger(wire.field_214)){
      // 864698 and 8518f4 pass angle zero but bind the projectile view (+8) as the parent.
      plan.requiresParentAngleReference=true;
      plan.parentAnglePolicy='projectile view angle from received endpoints';
      plan.referenceParentAngle=nativeNormalProjectileAngle(wire.field_214,this.manifest.normalViewAngles);
    }
    life.terminal=this.start(plan,'projectile-terminal',life,object,frame.tick,timeMs);if(!life.terminal)return;
    life.terminal.event.sourceRole=selection.requestedRole;life.terminal.event.triggerLifeState=wire.field_1e8;
    life.terminal.event.referenceDeathTimerSeconds=timer;this.diagnostics.terminalEvents++;
  }
  interval(life,nextTime) {
    if(life.consumed||life.frame?.tick!==this.lastTick||![1,3].includes(life.plan?.nativeLifeState))return;
    const frame=life.frame,plan=life.plan;
    // A later batch can invalidate a shared default appearance lookup. The
    // previous endpoint can still finish with its own verified resource.
    const nativeManifest={...life.nativeManifest,resources:{[life.resourceId]:life.resource}};
    const earliest=frame.timeMs+Math.max(0,f(.1)-plan.referenceDeathTimerSeconds)*1000;
    let sample=Math.max(frame.timeMs,Math.floor(earliest/referenceFrameMs)*referenceFrameMs);
    for(let step=0;step<3&&sample<nextTime;step++,sample+=referenceFrameMs) {
      const extra=Math.max(0,sample-frame.timeMs)/1000;
      const visibility=nativeProjectileVisibility({wireLifeState:plan.nativeLifeState,hideFaster:plan.hideFaster,isBeam:false,
        hideTimeMs:plan.hideTimeMs,ageSeconds:f(plan.referenceAgeSeconds+f(extra)),deathTimerSeconds:plan.referenceDeathTimerSeconds,deltaSeconds:extra});
      this.terminal(life,life.object,frame,sample,visibility.deathTimerSeconds,nativeManifest);
      if(life.consumed)return;
    }
  }
  remove(life,timeMs,uncertain=false) {
    this.stopTrail(life,timeMs,'owner-removed');
    for(const entry of [...life.trails,life.terminal])if(entry) {
      entry.event.removalTimeMs??=timeMs;
      if(uncertain){entry.event.parentRelease={visibleAfterRelease:false};entry.instance.finished=true;this.running.delete(entry.event.eventId);}
    }
  }
  append(frame) {
    const contiguous=this.lastTick===null||frame.tick===this.lastTick+1;
    this.frameTimes.set(frame.tick,frame.timeMs);this.received.push({tick:frame.tick,timeMs:frame.timeMs});
    if(!contiguous||frame.complete===false) {
      for(const life of this.active.values())this.remove(life,frame.timeMs,true);
      this.active.clear();this.diagnostics.discontinuities++;
    } else for(const life of this.active.values())this.interval(life,frame.timeMs);
    this.lastTick=frame.tick;
    if(frame.complete===false)return;
    const context=frame.projectileOwnerContext??frame.projectileContext,frameManifest={...this.manifest,recordingBinding:context};
    const turns=frame.projectileReflectionsFromPrevious;
    const plans=new Map((frame.projectileVisuals??[]).map(plan=>[plan.objectId,plan])),present=new Set();
    for(const received of frame.objects??[]) {
      if(received.kind!=='projectile')continue;
      this.currentResourceId=received.resourceId;
      const resource=liveProjectileResource(this.manifest,frame,received);
      if(resource?.nativeMetadata?.branches?.followedAreaLogic)continue;
      // A skin row without any export or effect (e.g. BulletstormUltiProjectile) has nothing to draw.
      if(resource?.directExports&&resource.effects&&!Object.keys(resource.directExports).length&&!Object.keys(resource.effects).length){
        this.diagnostics.noVisualSource=(this.diagnostics.noVisualSource??0)+1;continue;
      }
      const plan=plans.get(received.objectId);
      const override=context?.playerTeamOverrides?.[received.playerIndex];
      if(!Number.isInteger(override)||!Number.isInteger(received.teamIndex)){
        this.skip('native-projectile-lifecycle-input-unavailable');continue;
      }
      const effectiveTeam=override===-1?received.teamIndex:override;
      // 864920 and 8646a4 -> 8518b4 both use the signed owner override.
      // Give default-skin effects the same sampled heading as the body.
      // Keep the received frame and its wire fields intact.
      let object=received;
      if(effectiveTeam!==received.teamIndex||Number.isInteger(plan?.sampledHeading)){
        object={...received,teamIndex:effectiveTeam};
        if(Number.isInteger(plan?.sampledHeading))
          object.fxState={...received.fxState,decoded:{...received.fxState?.decoded,field_214:plan.sampledHeading}};
      }
      present.add(object.objectId);this.diagnostics.observations++;
      const wire={...object.fxState?.decoded,...object.fxState?.wire};
      if(!resource||!plan||context?.teamPolicy!=='native-non-br'
        ||!Number.isInteger(wire.field_1e8)||resource.nativeLocal.isBeam){this.skip('native-projectile-lifecycle-input-unavailable');continue;}
      let life=this.active.get(object.objectId);
      if(life&&life.resourceId!==object.resourceId){this.remove(life,frame.timeMs);this.active.delete(object.objectId);life=null;}
      if(!life){life={objectId:object.objectId,resourceId:object.resourceId,resource,firstTick:frame.tick,consumed:false,trailStarted:false,trails:[]};
        this.active.set(object.objectId,life);this.diagnostics.lifetimes++;}
      const previousObject=life.object;
      const nativeManifest=frame.projectileAppearance?{...frameManifest,resources:{[object.resourceId]:resource}}:frameManifest;
      Object.assign(life,{object,frame,plan,nativeManifest});
      try {
        if(resource.nativeMetadata?.branches?.receivedTerminalFlag21c&&wire.field_1e8===4&&!life.tileHitObserved){
          life.tileHitObserved=true;
          const source=otisTileHitSource(this.scene,this.terrain,object,resource);
          const impact=otisTileHitPlan(source,object,previousObject,context,this.profile);
          if(impact){
            const hit=this.start(impact,'projectile-tile-hit',life,object,frame.tick,frame.timeMs);
            if(hit)this.diagnostics.tileHits++;
          }else if(wire.hasField_210)this.skip('otis-tile-hit-source-or-endpoint-unavailable');
        }
        this.terminal(life,object,frame,frame.timeMs,plan.referenceDeathTimerSeconds,nativeManifest);
        const hidden=nativeProjectileVisibility({wireLifeState:plan.nativeLifeState,hideFaster:plan.hideFaster,isBeam:plan.isBeam,
          hideTimeMs:plan.hideTimeMs,ageSeconds:plan.referenceAgeSeconds,deathTimerSeconds:plan.referenceDeathTimerSeconds,deltaSeconds:0}).hidden;
        const transition=nativeProjectileTrailTransition({started:life.trailStarted,angleReady:true,hidden,
          handleActive:life.trails.some(entry=>!entry.instance.finished&&entry.event.stopEmittingTimeMs===null),
          independentTargetedSource:Boolean(resource.nativeMetadata?.branches?.menderTargetedBeam)&&resource.nativeCompiledTrail?.triggerAndOriginVerified===true,
          specialState:resource.nativeMetadata?.branches?.wireSecondaryTrail?wire.field_204:undefined},resource.skinSourceFields);
        if(!life.trailStarted&&transition.startedAfter) {
          const roles=[['TrailEffect',transition.createEffectName]];
          if(transition.secondaryEffectName)roles.push([transition.secondaryRole,transition.secondaryEffectName]);
          for(const [role,name] of roles){
            const selected=trailPlan(object,{...transition,createEffectName:name},nativeManifest,this.profile.effects,plan.projectileModel?.snapshotAngle?.displayDegrees);
            if(!selected){this.diagnostics.emptySources++;continue;}
            selected.sourceRole=role;
            const entry=this.start(selected,'projectile-trail',life,object,frame.tick,frame.timeMs,role==='TrailEffect'?undefined:role);
            if(entry){life.trails.push(entry);this.diagnostics.trails++;}
          }
        }
        life.trailStarted=transition.startedAfter;
        if(transition.gracefulStop)this.stopTrail(life,frame.timeMs,'native-hidden');
        const followed=life.terminal?.event.requiresParentAngleReference?[...life.trails,life.terminal]:life.trails;
        for(const entry of followed) {
          const event=entry.event,rows=event.observations,prior=rows.at(-1);
          if(prior.tick!==frame.tick){
            const next={tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},
              ...(event.requiresParentAngleReference?{parentAngleDegrees:nativeNormalProjectileAngle(resource.nativeLocal.rendering===3?0:wire.field_214,this.manifest.normalViewAngles)}:{})};
            const span=next.timeMs-prior.timeMs;
            if(event.referencePositionInterpolation&&prior.tick+1===next.tick&&span>0&&span<=150&&
                previousObject?.playerIndex===object.playerIndex&&previousObject?.teamIndex===object.teamIndex&&
                previousObject?.bodyComplete!==false&&object.bodyComplete!==false&&
                Math.hypot(next.position.x-prior.position.x,next.position.y-prior.position.y)<=40000*span/1000){
              prior.nextPosition=next.position;prior.nextTimeMs=next.timeMs;
              const turn=turns?.find(segment=>segment.objectId===object.objectId);
              if(turn&&turn.resourceId===object.resourceId&&turn.sourceTick===prior.tick){
                prior.reflectionToNext=turn;
                if(event.requiresParentAngleReference)prior.nextParentAngleDegrees=next.parentAngleDegrees;
              }
            }
            rows.push(next);
          }
          if(rows.length>2)rows.splice(0,rows.length-2);
        }
      } catch(error){this.skip(error.message);}
    }
    this.currentResourceId=null;
    for(const [id,life]of this.active)if(!present.has(id)){this.remove(life,frame.timeMs);this.active.delete(id);}
    for(const [id,entry]of this.running) {
      entry.instance.advanceTo(frame.timeMs);if(entry.instance.finished)this.running.delete(id);
    }
    if(this.received.length>this.capacity) {
      for(const row of this.received.splice(0,this.received.length-this.capacity))this.frameTimes.delete(row.tick);
      const first=this.received[0].timeMs;
      this.instances=this.instances.filter(instance=>!instance.finished||instance.event.startTimeMs+instance.durationMs>=first);
      for(const instance of this.instances){let cut=0;while(cut+1<instance.samples.length&&instance.event.startTimeMs+instance.samples[cut+1].timeMs<first)cut++;
        if(cut)instance.samples.splice(0,cut);}
    }
  }
}
