import {emptyObservedAreaOwnerBonus,goneAreaOwnerBonus,initialAreaOwnerBonus,observeAreaOwnerWrites,scaledAreaLoopSource} from './battle-area-loop-source.mjs';
import {referenceEffectSeed} from './battle-compiled-timeline.mjs';
import {nativeAreaDirectVisual} from './scene-battle-area-visuals.mjs';
import {nativeAreaCatchupMilliseconds,nativeEffectCatchupUpdates,nativeAreaReleaseEffects} from './scene-battle-area-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {isDefaultStellaArea,stellaAreaLoopSource} from './battle-live-stella-area-loop.mjs';
import {isGriffAreaLoop,griffAreaLoopSource} from './battle-griff-area-loop.mjs';
import {AREA_PARENT_ANGLE_POLICY,areaWireAngle,interpolateAreaAngle} from './battle-area-parent-angle.mjs';
import {amberOilSizeBonus,authoredAmberOilLoop,isAmberOilLoop} from './battle-amber-oil.mjs';
import {observedAreaLoopBinding,observedAreaLoopSource} from './battle-observed-area-loops.mjs';
import {defaultInitialAreaOwnerBonus} from './battle-default-area-traits.mjs';
import {FROG_TRIANGLE_AREAS,frogTriangleRelative,frogTriangleInnerPoints} from './battle-frog-triangle-shape.mjs';
import {GALE_GROUND_AREAS,galeGroundRectangle,galeGroundPoints} from './battle-gale-gadget-ground.mjs';

export const liveAreaTeamContext=frame=>frame.projectileOwnerContext??frame.projectileContext;

export function liveAreaVisualObject(frame,object,context=liveAreaTeamContext(frame)){
  if(Number.isInteger(object.playerIndex)&&object.playerIndex<0)return object;
  const override=context?.playerTeamOverrides?.[object.playerIndex];
  // fdad60 uses the owner override before falling back to the area's wire team.
  // Older shared contexts already attest that the wire team selects the same side.
  if(Number.isInteger(override))return override===-1||override===object.teamIndex?object:{...object,teamIndex:override};
  return context&&context===frame.projectileOwnerContext?{...object,teamIndex:null}:object;
}

// 888fc4 reads the traits of the area player's living hero, whichever brawler that is.
// Player -1 is a team area (null owner); an unknown player slot is not guessed.
export function areaPlayerBrawler(scene,object){
  if(object.playerIndex===-1)return null;
  const rows=(scene.roster??[]).filter(row=>row.playerIndex===object.playerIndex);
  if(rows.length!==1||!Number.isInteger(rows[0].brawlerId))throw Error('fixed-area-owner-unavailable');
  return rows[0].brawlerId;
}

// 8889a0 -> 851038 -> 84aab8 creates the initial area effect without overriding its
// loop, so an authored Loop=true effect repeats until the area goes (only the separate
// area-loop handle of 8514c4 forces loop=true). Emitter-only effects with finite
// SpawnRate stop at removal (see remove()); MovieClip stop has no proof yet.
export function loopingAreaEffect(definition,emitters){
  const components=definition?.components;
  if(definition?.Loop!==true||!Array.isArray(components))return false;
  let emitterCount=0;
  for(const component of components){
    if(component.__class==='Sound')continue;
    if(component.__class!=='Emitter')return false;
    const source=emitters?.[component.Emitter?.name]?.emitter;
    if(!Array.isArray(source?.components)||source.components.some(value=>value.__class==='SpawnRate'&&value.infinite))return false;
    emitterCount++;
  }
  return emitterCount>0;
}

export class LiveAreaPlans {
  constructor(scene,manifest,profile,{capacity=24000}={}) {
    this.scene=scene;this.manifest=manifest;this.profile=profile;this.capacity=capacity;
    this.active=new Map();this.running=new Map();this.loops=new Map();this.direct=new Map();this.frameTimes=new Map();this.received=[];this.instances=[];
    this.previousAreas=new Map();this.previousFrameComplete=false;
    // Areas whose visual could not be built still play their effect's Sound components (the native effect
    // factory starts sounds and emitters independently). One event per area object.
    this.soundOnlyEvents=[];this.soundOnlyObjects=new Map();
    this.diagnostics={observations:0,direct:0,events:0,loopEvents:0,logicalOnly:0,soundOnly:0,unsupported:{},originalSeedsRecovered:false,
      clock:'original source effects and native core; incremental 60Hz reference clock',recordingSidecarUsed:false};
  }
  skip(reason){
    this.diagnostics.unsupported[reason]=(this.diagnostics.unsupported[reason]??0)+1;
    // Which resource each reason came from (audits): the object the per-frame loop is on, if any.
    const resourceId=this.currentResourceId;
    if(resourceId!=null){const byResource=(this.diagnostics.unsupportedByResource??={})[reason]??={};byResource[resourceId]=(byResource[resourceId]??0)+1;}
  }
  addSoundOnly(frame,object,resource,effectName,blue,observation) {
    if(this.soundOnlyObjects.get(object.objectId)===object.resourceId)return;
    this.soundOnlyObjects.set(object.objectId,object.resourceId);
    if(this.soundOnlyObjects.size>512)this.soundOnlyObjects.delete(this.soundOnlyObjects.keys().next().value);
    const catchup=nativeAreaCatchupMilliseconds(object.fxState.wire.field_b0,resource.timeMs);
    this.soundOnlyEvents.push({eventId:`live-area:${this.scene.generation}:${object.objectId}:${frame.tick}`,eventKind:'area-effect',
      objectId:object.objectId,resourceId:object.resourceId,effectName,blue,firstTick:frame.tick,startTimeMs:frame.timeMs,
      initialCatchupMs:catchup,initialUpdateChunksMs:nativeEffectCatchupUpdates(catchup),observations:[observation],soundOnly:true});
    if(this.soundOnlyEvents.length>256)this.soundOnlyEvents.splice(0,this.soundOnlyEvents.length-256);
    this.diagnostics.soundOnly++;
  }
  remove(entry,frame,uncertain=false) {
    if(entry.event.removalTimeMs!==null)return;
    if(entry.event.removeWithArea===true||entry.resource===null){
      // Gale's ground: 0x88dc90 -> 0x84ac5c deletes the visual's effects outright when the area goes.
      // Thunder Frog's inner sparks (no area resource) only come here on a frame gap.
      entry.event.removalTimeMs=frame.timeMs;entry.event.parentRelease={visibleAfterRelease:false};
      entry.instance.finished=true;this.running.delete(entry.event.eventId);return;
    }
    if(entry.event.eventKind==='area-loop'){
      // 887f10 removes handle 1d8 from the manager and destroys its controller.
      // Keep samples between adjacent packets until the observed removal instant.
      if(!uncertain&&!entry.instance.finished)entry.instance.advanceTo(frame.timeMs);
      entry.event.removalTimeMs=frame.timeMs;entry.event.parentRelease={visibleAfterRelease:false};
      entry.instance.finished=true;this.running.delete(entry.event.eventId);return;
    }
    entry.event.removalTimeMs=frame.timeMs;
    entry.event.release=nativeAreaReleaseEffects({suppressed:uncertain,allowEffectInterrupt:entry.resource.allowEffectInterrupt,wireFlagD0:entry.lastFlagD0});
    if(entry.event.release.removeInitial){entry.instance.finished=true;this.running.delete(entry.event.eventId);}
    // The area parent's release predicate is false (851fcc). A followed looping
    // controller stops its emitters at 850144 -> 84fecc and retains live particles.
    else if(isAmberOilLoop(entry.event)||entry.event.loopingAreaEffect===true)entry.event.stopEmittingTimeMs=frame.timeMs;
  }
  // Thunder Frog triangle (TriangleAreaVisuals 0x88c364): the first visible update spawns up to 160
  // one-shot frogs_def_atk_inner effects at frogTriangleInnerPoints (blue/red by the viewer's team).
  observeFrogInner(frame,object,context) {
    this.frogInner??=new Map();
    if(this.frogInner.get(object.objectId)===object.resourceId)return;
    const visual=liveAreaVisualObject(frame,object,context);
    if(!Number.isInteger(context?.viewTeam)||!Number.isInteger(visual.teamIndex)){this.skip('frog-inner-team-unavailable');return;}
    const points=frogTriangleInnerPoints(frogTriangleRelative(object),object.position);
    if(!points.length){this.skip('frog-inner-shape-unavailable');return;}
    const blue=visual.teamIndex===context.viewTeam,definition=this.profile.effects?.frogs_def_atk_inner;
    if(!definition){this.skip('frog-inner-effect-unavailable');return;}
    const effectName=blue?'frogs_def_atk_inner':definition['Enemy Version']?.name||'frogs_def_atk_inner';
    this.frogInner.set(object.objectId,object.resourceId);
    if(this.frogInner.size>256)this.frogInner.delete(this.frogInner.keys().next().value);
    for(const [index,position]of points.entries()){
      const event={eventId:`live-frog-inner:${this.scene.generation}:${object.objectId}:${frame.tick}:${index}`,eventKind:'area-effect',
        objectId:object.objectId,resourceId:object.resourceId,effectName,blue,firstTick:frame.tick,startTimeMs:frame.timeMs,
        initialCatchupMs:0,initialUpdateChunksMs:[],nativeInitialAngleDegrees:0,initialParentAlpha:1,initialParentScale:1,
        defaultExtraScale:1,bonusScale:1,sourceSkinScaleApplied:false,forceFollowParent:false,effectiveLoop:false,
        observations:[{tick:frame.tick,timeMs:frame.timeMs,position}],removalTimeMs:null};
      try{
        const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:true});
        this.running.set(event.eventId,{event,instance,resource:null});this.instances.push(instance);this.diagnostics.frogInner=(this.diagnostics.frogInner??0)+1;
      }catch(error){this.skip(error.message);return;}
    }
  }
  // Gale's gadget wall (visual 0x44, battle-gale-gadget-ground.mjs): the first update creates one ground
  // effect per point (blue/red by the viewer's team), turned to the rectangle's angle; they last until
  // the effect ends or the area goes.
  observeGaleGround(frame,object,context) {
    this.galeGround??=new Map();
    const current=this.galeGround.get(object.objectId);
    if(current?.resourceId===object.resourceId)return;
    if(current){for(const entry of current.entries)this.remove(entry,frame);this.galeGround.delete(object.objectId);}
    const rectangle=galeGroundRectangle(object);
    if(!rectangle){this.skip('gale-ground-shape-unavailable');return;}
    const visual=liveAreaVisualObject(frame,object,context);
    if(!Number.isInteger(context?.viewTeam)||!Number.isInteger(visual.teamIndex)){this.skip('gale-ground-team-unavailable');return;}
    const sourceEffect=GALE_GROUND_AREAS[object.resourceId],definition=this.profile.effects?.[sourceEffect];
    if(!definition){this.skip('gale-ground-effect-unavailable');return;}
    const blue=visual.teamIndex===context.viewTeam;
    const effectName=blue?sourceEffect:definition['Enemy Version']?.name||sourceEffect;
    const entries=[];
    for(const [index,position]of galeGroundPoints(rectangle,object.position).entries()){
      const event={eventId:`live-gale-ground:${this.scene.generation}:${object.objectId}:${frame.tick}:${index}`,eventKind:'area-effect',
        objectId:object.objectId,resourceId:object.resourceId,effectName,blue,firstTick:frame.tick,startTimeMs:frame.timeMs,
        initialCatchupMs:0,initialUpdateChunksMs:[],nativeInitialAngleDegrees:rectangle.angle,initialParentAlpha:1,initialParentScale:1,
        defaultExtraScale:1,bonusScale:1,sourceSkinScaleApplied:false,forceFollowParent:false,effectiveLoop:false,removeWithArea:true,
        observations:[{tick:frame.tick,timeMs:frame.timeMs,position}],removalTimeMs:null};
      try{
        const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:true});
        const entry={event,instance,resource:null};
        this.running.set(event.eventId,entry);this.instances.push(instance);entries.push(entry);
        this.diagnostics.galeGround=(this.diagnostics.galeGround??0)+1;
      }catch(error){this.skip(error.message);break;}
    }
    this.galeGround.set(object.objectId,{resourceId:object.resourceId,entries});
  }
  observeLoop(frame,object,resource,context) {
    const previous=this.loops.get(object.objectId);
    const griff=isGriffAreaLoop(this.scene,resource);
    const fixed=this.scene.defaultAppearance===true && this.scene.assetVersion==='70.820.1'
      ? resource?.nativeMetadata?.branches?.fixedAreaLoop : null;
    const observed=!griff&&!fixed?observedAreaLoopBinding(this.scene,resource):null;
    const candidate=griff||fixed||observed||isDefaultStellaArea(this.scene,resource);
    if(previous&&(!candidate||previous.event.resourceId!==object.resourceId)){
      this.remove(previous,frame,Boolean(previous.event.observedAreaLoopSource));this.loops.delete(object.objectId);
    }
    if(!candidate)return;
    const current=this.loops.get(object.objectId);
    if(current?.event.removalTimeMs!=null)return;
    try{
      const teamFrame=context===frame.projectileContext?frame:{...frame,projectileContext:context};
      const {blue,effectName,controllerScale,observedSource}=griff
        ?griffAreaLoopSource(this.scene,teamFrame,object,resource,this.profile,current?.event)
        :fixed?scaledAreaLoopSource(this.scene,frame,object,resource,this.profile,current?.event,
          fixed.ownerFromPlayer?areaPlayerBrawler(this.scene,object):fixed.ownerId,fixed,'fixed-area',context)
        :observed?observedAreaLoopSource(this.scene,frame,object,resource,this.profile,current?.event,context)
        :stellaAreaLoopSource(this.scene,teamFrame,object,resource,this.profile,current?.event);
      if(current){
        if(current.event.effectName!==effectName)throw Error('area-loop-team-changed');
        if(griff||fixed||observed){
          const history=current.event.observations;
          history.push({tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},controllerScale});
          if(history.length>2)history.shift();
        }
        return;
      }
      // 888edc creates the loop alongside the initial effect. Only the initial
      // effect receives wire progress catch-up. 8514c4 explicitly sets loop=true.
      const event={eventId:`live-area-loop:${this.scene.generation}:${object.objectId}:${frame.tick}`,
        eventKind:'area-loop',visualResourceId:resource.visualResourceId??resource.resourceId,
        objectId:object.objectId,resourceId:object.resourceId,effectName,blue,firstTick:frame.tick,startTimeMs:frame.timeMs,
        initialCatchupMs:0,initialUpdateChunksMs:[],nativeInitialAngleDegrees:0,
        initialParentAlpha:1,initialParentScale:1,defaultExtraScale:1,bonusScale:1,sourceSkinScaleApplied:false,
        forceFollowParent:false,effectiveLoop:true,removalTimeMs:null,
        ...(fixed||observed?{liveLifecycle:'observed-area-until-removal'}:{}),
        ...(observed?{observedAreaLoopSource:observedSource}:{}),
        observations:[{tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},...(griff||fixed||observed?{controllerScale}:{})}]};
      const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:true});
      const entry={event,instance,resource};
      this.loops.set(object.objectId,entry);this.running.set(event.eventId,entry);this.instances.push(instance);
      this.diagnostics.loopEvents++;
    }catch(error){
      if(current)this.remove(current,frame,Boolean(observed));
      this.skip(error.message);
    }
  }
  append(frame) {
    this.frameTimes.set(frame.tick,frame.timeMs);this.received.push({tick:frame.tick,timeMs:frame.timeMs});
    const contiguous=this.previousFrameComplete && frame.tick===this.lastTick+1;
    if(frame.complete===false||this.lastTick!=null&&frame.tick!==this.lastTick+1) {
      for(const entry of this.running.values())this.remove(entry,frame,true);
      this.active.clear();this.loops.clear();this.direct.clear();
    }
    this.lastTick=frame.tick;
    const direct=[],fallbacks=[],keys=new Set(),present=new Map();
    const previousAreas=this.previousAreas;this.previousAreas=present;this.previousFrameComplete=frame.complete!==false;
    this.ownerWrites=observeAreaOwnerWrites(this.scene,frame,this.ownerWrites);
    if(frame.complete===false){frame.areaVisuals=[];return keys;}
    const context=liveAreaTeamContext(frame);
    const nativeManifest={...this.manifest,recordingBinding:context};
    for(const object of frame.objects??[]) {
      if(object.kind!=='areaEffect')continue;
      this.currentResourceId=object.resourceId;
      present.set(object.objectId,object.resourceId);this.diagnostics.observations++;
      if(FROG_TRIANGLE_AREAS[object.resourceId])this.observeFrogInner(frame,object,context);
      if(GALE_GROUND_AREAS[object.resourceId])this.observeGaleGround(frame,object,context);
      const resource=this.manifest.resources[object.resourceId];
      this.observeLoop(frame,object,resource,context);
      if(!resource){this.skip('exact-area-resource-unavailable');continue;}
      const visual=liveAreaVisualObject(frame,object,context);
      if(resource.nativeLocalCandidate.directClipStateVerified) {
        try {
          const previous=this.direct.get(object.objectId);
          const same=previous?.resourceId===object.resourceId;
          const firstTimeMs=same?previous.firstTimeMs:frame.timeMs;
          const referenceDegrees=resource.nativeLocalCandidate.rotationType===2
            ? (same?previous.referenceDegrees:undefined)??referenceEffectSeed(`area:${this.scene.generation}:${object.objectId}:${frame.tick}`,0,0)%360
            : undefined;
          const ageSeconds=Math.fround((frame.timeMs-firstTimeMs)/1000);
          const plan=nativeAreaDirectVisual(visual,resource,nativeManifest,referenceDegrees,ageSeconds);
          this.direct.set(object.objectId,{resourceId:object.resourceId,firstTimeMs,referenceDegrees});
          direct.push({...plan,referenceAgeSeconds:ageSeconds});keys.add(plan.spriteKey);this.diagnostics.direct++;
        } catch(error){this.skip(error.message);fallbacks.push({objectId:object.objectId,reason:error.message});}
      }
      if(!resource.sourceEffect){if(!resource.nativeLocalCandidate.directClipStateVerified&&!this.loops.has(object.objectId))this.diagnostics.logicalOnly++;continue;}
      const wire=object.fxState?.wire;
      let entry=this.active.get(object.objectId);
      if(entry&&entry.resource.resourceId!==object.resourceId){this.remove(entry,frame);this.active.delete(object.objectId);entry=null;}
      if((!entry&&(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||!Number.isInteger(visual.teamIndex)))
          ||wire?.field_bc!==0||!Number.isInteger(wire.field_c0)||wire.field_c0<0
          ||typeof wire.flag_d0!=='boolean'){this.skip('area-team-scale-or-release-unavailable');continue;}
      const followsAreaAngle=resource.nativeMetadata?.branches?.areaParentAngleFromSnapshots===true;
      const observation={tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}};
      if(followsAreaAngle){
        const rawAngle=areaWireAngle(object.fxState.wire);
        if(rawAngle===null){
          if(entry){this.remove(entry,frame,true);this.active.delete(object.objectId);}
          this.skip('source area rotation is unavailable');continue;
        }
        const last=entry?.event.observations.at(-1);
        observation.areaWireAngle=rawAngle;
        observation.parentAngleDegrees=last?interpolateAreaAngle(last.areaWireAngle,rawAngle,1000):0;
      }
      if(!entry) {
        const blue=visual.teamIndex===context.viewTeam,definition=this.profile.effects[resource.sourceEffect];
        const effectName=!blue&&definition?.['Enemy Version']?.name?definition['Enemy Version'].name:resource.sourceEffect;
        try {
          // 8889b4 applies the owner's trait bonus to the initial controller
          // once. Later frames may contain a different actor for that player.
          const ownerTraits=resource.nativeMetadata?.branches?.initialAreaOwnerTraits;
          const atBirth=contiguous&&wire.field_b0===0&&previousAreas.get(object.objectId)!==object.resourceId;
          const authoredOilLoop=authoredAmberOilLoop(this.scene,object,resource,effectName,this.profile.effects[effectName]);
          const authoredLoop=!authoredOilLoop&&loopingAreaEffect(this.profile.effects[effectName],this.profile.emitters);
          let sizeBonus=object.fxState.areaSizeBonusPercent;
          if(sizeBonus==null&&ownerTraits&&atBirth)sizeBonus=initialAreaOwnerBonus(this.scene,frame,object,ownerTraits)
            ??goneAreaOwnerBonus(this.scene,frame,object,this.ownerWrites);
          if(sizeBonus==null&&!ownerTraits){
            sizeBonus=amberOilSizeBonus(this.scene,frame,object,resource);
            if(sizeBonus==null&&atBirth&&!authoredOilLoop){
              sizeBonus=defaultInitialAreaOwnerBonus(this.scene,frame,object,resource,this.ownerWrites,{atBirth});
              if(sizeBonus==null)sizeBonus=emptyObservedAreaOwnerBonus(this.scene,frame,object,this.ownerWrites)
                ??goneAreaOwnerBonus(this.scene,frame,object,this.ownerWrites);
            }
          }
          if(!Number.isInteger(sizeBonus)){
            this.skip(ownerTraits?'initial-area-owner-size-unavailable':'area-team-scale-or-release-unavailable');continue;
          }
          let bonusScale=sizeBonus===0?1:Math.fround(Math.fround(100+sizeBonus)*Math.fround(.01));
          // 888a30..888a78: area+0xc0 >= 1 sets the source effect scale to skin Scale * 1e-5 * c0
          // after the owner bonus (Griff's piggy bank explosion grows with it).
          if(wire.field_c0>=1)bonusScale=Math.fround(Math.fround(Math.trunc(Number(resource.skinSourceFields?.Scale)||0)
            *Math.fround(1e-5))*wire.field_c0);
          const catchup=nativeAreaCatchupMilliseconds(object.fxState.wire.field_b0,resource.timeMs);
          const event={eventId:`live-area:${this.scene.generation}:${object.objectId}:${frame.tick}`,eventKind:'area-effect',
          objectId:object.objectId,resourceId:object.resourceId,effectName,blue,firstTick:frame.tick,startTimeMs:frame.timeMs,
          initialCatchupMs:catchup,initialUpdateChunksMs:nativeEffectCatchupUpdates(catchup),nativeInitialAngleDegrees:0,
          initialParentAlpha:1,initialParentScale:bonusScale,defaultExtraScale:1,bonusScale,sourceSkinScaleApplied:false,
          forceFollowParent:false,effectiveLoop:authoredOilLoop||authoredLoop,observations:[observation],removalTimeMs:null,
          ...(authoredLoop?{loopingAreaEffect:true}:{}),
          // AllowEffectInterrupt: removal destroys the initial effect (nativeAreaReleaseEffects removeInitial),
          // so an endless emitter (Hot Zone mode_koh_capturing) still ends with its area.
          ...(resource.allowEffectInterrupt===true?{interruptOnRemoval:true}:{}),
          ...(followsAreaAngle?{requiresParentAngleReference:true,parentAnglePolicy:AREA_PARENT_ANGLE_POLICY}:{}),
          // No c4 on the wire (AreaEffectData+0x1c4 not 1/3): the area angle stays at its zero start.
          ...(!followsAreaAngle&&!('hasField_c4' in wire)?{constantAreaParentAngle:0}:{})};
          const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:true});
          entry={event,instance,resource,lastFlagD0:object.fxState.wire.flag_d0};this.active.set(object.objectId,entry);
          this.running.set(event.eventId,entry);this.instances.push(instance);this.diagnostics.events++;
        } catch(error){
          this.skip(error.message);fallbacks.push({objectId:object.objectId,resourceId:object.resourceId,reason:error.message});
          this.addSoundOnly(frame,object,resource,effectName,blue,observation);
          continue;
        }
      }
      entry.lastFlagD0=object.fxState.wire.flag_d0;
      if(entry.event.observations.at(-1).tick!==frame.tick)entry.event.observations.push(observation);
      if(entry.event.observations.length>2)entry.event.observations.splice(0,entry.event.observations.length-2);
    }
    this.currentResourceId=null;
    for(const [id,entry]of this.active)if(!present.has(id)){this.remove(entry,frame);this.active.delete(id);}
    for(const [id,entry]of this.loops)if(!present.has(id)){this.remove(entry,frame);this.loops.delete(id);}
    for(const [id,ground]of this.galeGround??[])if(!present.has(id)){for(const entry of ground.entries)this.remove(entry,frame);this.galeGround.delete(id);}
    for(const id of this.direct.keys())if(!present.has(id))this.direct.delete(id);
    for(const [id,entry]of this.running) {
      entry.instance.advanceTo(frame.timeMs);for(const key of entry.instance.spriteKeys)keys.add(key);
      if(entry.instance.finished)this.running.delete(id);
    }
    frame.areaVisuals=direct;frame.areaFallbacks=fallbacks;
    if(this.received.length>this.capacity) {
      for(const row of this.received.splice(0,this.received.length-this.capacity))this.frameTimes.delete(row.tick);
      const first=this.received[0].timeMs;
      this.instances=this.instances.filter(instance=>!instance.finished||instance.event.startTimeMs+instance.durationMs>=first);
      for(const instance of this.instances){let cut=0;while(cut+1<instance.samples.length&&instance.event.startTimeMs+instance.samples[cut+1].timeMs<first)cut++;
        if(cut)instance.samples.splice(0,cut);}
    }
    return keys;
  }
}
