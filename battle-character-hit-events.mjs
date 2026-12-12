import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {referenceCharacterModelAngle,CHARACTER_PARENT_ANGLE_REFERENCE} from './battle-character-visual-reference.mjs';
import {nextCharacterHit,recipientHitRequests,takeDamageRequests} from './battle-character-hit-feedback.mjs';
import {nextRecoilKick,nextWeaponScale,receivedThrowingWeaponReset} from './battle-character-recoil-kick.mjs';
import {carryableRequests,characterStatePlan,holdAngle} from './battle-character-state-effects.mjs';
import {GADGET_EFFECTS,HIT_EFFECT_OVERRIDES} from './battle-gadget-effects.mjs';
import {defaultVisualResource} from './battle-fx-library.mjs';
import {conductorChargeFrameState,conductorChargeRenderPlan,isConductorChargeRenderLoop} from './battle-conductor-charge-fx.mjs';
import {belleStateFrameState,belleStateRenderPlan,isBelleStateLoop} from './battle-belle-state-fx.mjs';

// 84f804/84f898 read the owner's stored XYZ when it is not following a
// character. 84f89c..84f8d8 also forward its angle and its enemy/own flags.
// A child started at the same moment as its parent, needing no angle or bone of its own.
const plainHitEffect=(effect,loops=effect?.Loop!==false)=>Boolean(effect)&&!loops&&effect['Follow Parent Angle']===false&&effect['Angle To Spawn Offset']===false&&
  effect['Ignore Initial Angle']===false&&effect['Use Forced Z']===false&&effect['Effect Z']===0&&effect['Effect Space']===0&&!effect['Follow Bone'];
// Hits are created once (effectiveLoop false) whatever their Loop flag; only held state loops repeat.
export const hitEventLoops=(request,effect)=>request.role==='character-state-loop'&&(request.definitionLoop?effect?.Loop===true:true);
// 84f804..84f898: a child is placed at the parent's followed character (vtable +0x10/+0x18/+0x20 plus Effect Z)
// or at its stored XYZ, so at Delay 0 both equal the parent's start position (safe_hit, nuts_bolts_metal_small -> gen_hit).
export function inheritableHitChild(effect,child,parentLoops=true){
  return plainHitEffect(effect,effect?.Loop!==false&&parentLoops)&&plainHitEffect(child)&&!child['Enemy Version'];
}

export class CharacterHitEvents{
  constructor(scene,sources,manifest,profile,appearance,preparedProjectile){
    Object.assign(this,{scene,sources,manifest,profile,appearance,preparedProjectile});
    this.previous=new Map();this.running=new Map();this.instances=[];this.events=[];this.lastTick=null;
    this.diagnostics={wire:{},selected:{},unsupported:{},emptySources:0};
    this.layerProfiles=new Map();
    this.silentSkins=new Set(sources.silentMeleeSkinIds);
    // objectId -> loopKey -> removeNow, decided in frame order by prepareFrame().
    this.stateLoops=new Map();
    this.carriers=new Map();
    this.conductorChargeFrame=null;
    this.belleStateFrame=null;
    // Each player's equipped gadget, by playerIndex.
    this.gadgets=new Map((scene.roster??[]).flatMap(row=>{
      const effects=GADGET_EFFECTS[row.equipment?.gadget?.id];
      return effects?[[row.playerIndex,{use:effects[0],loop:effects[1],petUse:effects[2],petLoop:effects[3]}]]:[];
    }));
  }
  stopStateLoop({objectId,loopKey,removeNow},timeMs){
    for(const [id,{event,instance}] of this.running){
      if(event.loopOwner!==objectId||event.loopKey!==loopKey)continue;
      if(removeNow){
        event.removalTimeMs??=timeMs;event.parentRelease={visibleAfterRelease:false};
        instance.finished=true;this.running.delete(id);
      }else event.stopEmittingTimeMs??=timeMs;
    }
  }
  selectedName(request){return request.blue?request.name:this.profile.effects[request.name]?.['Enemy Version']?.name??request.name;}
  bindAppearance(request){
    let id=request.sourceId;
    if(this.scene.defaultAppearance===true||this.scene.assets?.defaultAppearance===true){
      if(!this.appearance)throw Error('recipient-default-appearance-unavailable');
      if(request.role==='projectile-hit-character'){
        const logic=this.appearance.resources?.[id]?.logic;
        const owners=this.scene.roster.filter(row=>{
          const owner=this.appearance.owners?.[row.brawlerId];
          return row.teamIndex===request.team&&Boolean(owner?.overrides?.projectile?.[logic]?.length||owner?.candidates?.projectile?.[logic]?.length);
        }).map(row=>row.brawlerId);
        const prepared=this.preparedProjectile?.(id);
        if(Number.isInteger(prepared))id=prepared;
        else try{id=defaultVisualResource(this.appearance,id,owners);}
        catch(error){
          const invariant=this.sources.invariantHitIds?.[id];
          if(!Number.isInteger(invariant))throw error;
          id=invariant;
        }
      }else{
        id=this.appearance.skinAliases?.[id];
        if(!Number.isInteger(id)){
          if(this.silentSkins.has(request.sourceId))return {...request,name:'',visualId:null};
          throw Error('recipient-default-melee-skin-unavailable');
        }
      }
    }
    const name=request.role==='projectile-hit-character'?this.sources.projectiles[id-6000000]
      :this.sources.skins[id-29000000]?.[request.meleeVariant];
    if(typeof name!=='string')throw Error('recipient-hit-data-ID-unavailable');
    return {...request,name,visualId:id};
  }
  // Each authored component owns its clock and seed, indexed in the original
  // definition. Inert entries preserve that index when rendering a single leaf.
  layerProfile(name,effect,index){
    const key=name+'#'+index;
    if(!this.layerProfiles.has(key)){
      const components=effect.components.map((c,i)=>i===index?c:{__class:'Sound',Delay:0});
      this.layerProfiles.set(key,{effects:{[name]:{...effect,components}},emitters:this.profile.emitters});
    }
    return this.layerProfiles.get(key);
  }
  count(collection,key){collection[key]=(collection[key]??0)+1;}
  startComponents(event,effect,allowChild){
    for(const [index,component] of effect.components.entries()){
      if(component.__class==='Sound')continue;
      try{
        if(component.__class==='Effect'){
          const name=component.Effect?.name,child=this.profile.effects[name];
          if(!allowChild||component.Delay!==0||!inheritableHitChild(effect,child,event.effectiveLoop!==false))
            throw Error('unresolved recipient child transform');
          const childEvent={...event,eventId:event.eventId+':child:'+index,sourceEffectName:name,effectName:name,
            parentEffectName:event.effectName,sourceRole:event.sourceRole+'-child',observations:[...event.observations]};
          this.events.push(childEvent);this.startComponents(childEvent,child,false);continue;
        }
        const profile=this.layerProfile(event.effectName,effect,index);
        const instance=buildCompiledAreaReference(event,profile,this.manifest,{environmentFlip:false,incremental:true});
        this.instances.push(instance);this.running.set(event.eventId+':'+index,{event,instance});
      }catch(error){this.count(this.diagnostics.unsupported,event.effectName+'#'+index+': '+error.message);}
    }
  }
  prepareFrame(frame){
    const contiguous=this.lastTick+1===frame.tick&&frame.complete!==false,previous=contiguous?this.previous:new Map();
    this.previous=new Map();this.lastTick=frame.tick;
    // Loops are decided here, in frame order; append() applies the result later and possibly in a batch.
    if(!contiguous){this.stateLoops.clear();this.carriers.clear();}
    const requests=[],loopStops=[],viewTeam=this.scene.observerContext?.loadingOwnPlayerTeam;
    const conductorFrame=conductorChargeFrameState(this.scene,frame,this.conductorChargeFrame);
    this.conductorChargeFrame=conductorFrame.state;
    if(conductorFrame.reset)for(const [objectId,running]of this.stateLoops){
      for(const loopKey of running.keys())if(isConductorChargeRenderLoop(loopKey)){
        loopStops.push({objectId,loopKey,removeNow:true});running.delete(loopKey);
      }
      if(!running.size)this.stateLoops.delete(objectId);
    }
    const belleFrame=belleStateFrameState(this.scene,frame,this.belleStateFrame);
    this.belleStateFrame=belleFrame.state;
    if(belleFrame.reset)for(const [objectId,running]of this.stateLoops){
      for(const loopKey of running.keys())if(isBelleStateLoop(loopKey)){
        loopStops.push({objectId,loopKey,removeNow:true});running.delete(loopKey);
      }
      if(!running.size)this.stateLoops.delete(objectId);
    }
    const gadgetStates=new Map((frame.gadgetState??[]).map(row=>[row.playerIndex,row]));
    if(frame.complete!==false)for(const object of frame.objects){
      if(object.kind!=='character'||!Number.isInteger(object.objectId)||object.bodyComplete===false)continue;
      const source=this.sources.characters[object.resourceId-16000000],old=previous.get(object.objectId);
      const prior=old?.resourceId===object.resourceId&&old.playerIndex===object.playerIndex?old:null;
      const pulse=nextCharacterHit(object,source,prior,frame.timeMs);
      if(pulse)object.characterHitPulse=pulse;
      const recoil=nextRecoilKick(object,prior?.recoil,frame.timeMs);
      if(recoil.kick)object.characterRecoilKick=recoil.kick;
      const weaponScale=nextWeaponScale(object,prior?.weaponScale,frame.timeMs);
      const throwingReset=receivedThrowingWeaponReset(object,frame);
      if(weaponScale&&throwingReset)weaponScale.throwingReset=throwingReset;
      // Attach it only while the bones can differ from 1; the state itself lives in this.previous.
      if(weaponScale&&(weaponScale.value!==1||weaponScale.mode==='rise'||throwingReset))object.characterWeaponScale=weaponScale;
      const gadgetState=gadgetStates.get(object.playerIndex);
      const plan=characterStatePlan(object,{gadget:this.gadgets.get(object.playerIndex),
        gadgetOn:gadgetState?.active===true,gadgetUseActive:gadgetState?.useActive===true,
        viewTeam,memo:prior?.stateMemo,gameMode:this.scene.gameMode,tick:frame.tick});
      const conductor=conductorFrame.select?conductorChargeRenderPlan(this.scene,frame,object):null;
      if(conductor?.reason)this.count(this.diagnostics.unsupported,conductor.reason);
      for(const request of conductor?.requests??[])plan.loops.set(request.loopKey,request);
      const belle=belleFrame.select?belleStateRenderPlan(this.scene,frame,object):null;
      for(const request of belle?.requests??[])if(![...plan.loops.values()].some(existing=>existing.name===request.name))
        plan.loops.set(request.loopKey,request);
      this.previous.set(object.objectId,{resourceId:object.resourceId,playerIndex:object.playerIndex,health:object.health,pulse,recoil,weaponScale,stateMemo:plan.memo});
      const own=[...takeDamageRequests(object,source,prior,pulse,viewTeam,HIT_EFFECT_OVERRIDES),...plan.once];
      const running=this.stateLoops.get(object.objectId)??new Map();
      for(const [loopKey,removeNow] of running)if(!plan.loops.has(loopKey)){
        const immediate=isBelleStateLoop(loopKey)&&!belle?.releaseKeys.includes(loopKey)?true:removeNow;
        loopStops.push({objectId:object.objectId,loopKey,removeNow:immediate});running.delete(loopKey);
      }
      for(const [loopKey,request] of plan.loops)if(!running.has(loopKey)){
        running.set(loopKey,request.removeNow);own.push(request);
      }
      if(running.size)this.stateLoops.set(object.objectId,running);else this.stateLoops.delete(object.objectId);
      for(const request of own){
        this.count(this.diagnostics.wire,request.role);
        requests.push({request,object});
      }
      for(const request of recipientHitRequests(object,this.scene,frame,this.sources)){
        this.count(this.diagnostics.wire,request.role);
        try{
          const selected=this.bindAppearance(request);
          if(selected.name)requests.push({request:selected,object});else this.diagnostics.emptySources++;
        }catch(error){this.count(this.diagnostics.unsupported,error.message);}
      }
    }
    if(frame.complete!==false)for(const ball of frame.objects){
      if(ball.kind!=='ball'||ball.ballState?.carrierObjectId===undefined)continue;
      for(const row of carryableRequests(ball,this.carriers.get(ball.objectId),frame.objects,viewTeam)){
        this.count(this.diagnostics.wire,row.request.role);requests.push(row);
      }
      this.carriers.set(ball.objectId,{carrier:ball.ballState.carrierObjectId,thrown:ball.ballState.flag_30c===true});
    }
    // A character that left the world takes its loops with it.
    if(frame.complete!==false)for(const [objectId,running] of this.stateLoops)if(!this.previous.has(objectId)){
      for(const loopKey of running.keys())loopStops.push({objectId,loopKey,removeNow:true});
      this.stateLoops.delete(objectId);
    }
    return {frame,requests,contiguous,loopStops};
  }
  append({frame,requests,contiguous,loopStops},modelAngle){
    if(!contiguous){
      for(const entry of this.running.values()){entry.event.removalTimeMs=frame.timeMs;entry.instance.finished=true;}
      this.running.clear();
    }
    for(const stop of loopStops)this.stopStateLoop(stop,frame.timeMs);
    const present=new Map(frame.objects.filter(o=>o.kind==='character').map(o=>[o.objectId,o]));
    // A frame can lack the displayed heading (a form change, a body not ready); the received move angle stands in.
    const displayedAngle=o=>modelAngle(o,frame)??(Number.isFinite(o.headingRadians)?referenceCharacterModelAngle(o):
      referenceCharacterModelAngle({headingRadians:(o.moveAngle??o.attackAngle??0)*Math.PI/180,headingEvidence:'native-base-facing-without-turn-smoothing'}));
    const observation=(o,followsAngle,hold=false)=>({tick:frame.tick,timeMs:frame.timeMs,position:{...o.position},
      ...(followsAngle?{parentAngleDegrees:Math.fround(180-displayedAngle(o))}:{}),
      ...(hold?{holdAngleDegrees:holdAngle(o.renderState)}:{})});
    for(const {request,object} of requests){
      try{
        if(request.blue===null)throw Error('recipient-melee-view-team-unavailable');
        const effectName=this.selectedName(request);
        const effect=this.profile.effects[effectName];
        const follow=effect?.['Follow Parent Angle']||effect?.['Angle To Spawn Offset'];
        const angle=request.role==='character-take-damage'&&Number.isInteger(object.deathState?.field_2c8)?object.deathState.field_2c8
          :Number.isInteger(request.angle)?request.angle:0;
        const event={eventId:`live-character-hit:${request.renderSelection?.generation??this.scene.generation}:${frame.tick}:${object.objectId}:${request.role}:${request.loopKey??request.name}`,
          eventKind:'character-hit',objectId:object.objectId,resourceId:object.resourceId,playerIndex:object.playerIndex,teamIndex:object.teamIndex,
          sourceRole:request.role,sourceDataId:request.sourceId,visualDataId:request.visualId,sourceEffectName:request.name,effectName,blue:request.blue,
          ...(request.renderSelection?{renderSelection:request.renderSelection}:{}),
          firstTick:frame.tick,startTimeMs:frame.timeMs,initialLogicPosition:{...object.position},nativeInitialAngleDegrees:angle,
          ...(request.role==='character-skill-use'&&Number.isInteger(request.angle)||request.holdAngle===true?{cameraAdjustedInitialAngle:true}:{}),
          initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,bonusScale:1,forceFollowParent:false,effectiveLoop:false,
          initialUpdateChunksMs:[],initialCatchupMs:0,observations:[observation(object,follow,request.holdAngle===true)],removalTimeMs:null,stopEmittingTimeMs:null,
          requiresParentAngleReference:Boolean(follow),parentAnglePolicy:CHARACTER_PARENT_ANGLE_REFERENCE};
        // Gadget slot 0x13 and status handles loop until released; skill loops follow their own definition.
        if(request.role==='character-state-loop')Object.assign(event,{eventKind:'character-state-loop',liveLifecycle:'observed-state-until-stop',
          effectiveLoop:hitEventLoops(request,effect),forceFollowParent:request.forceFollow===true,loopOwner:object.objectId,loopKey:request.loopKey});
        // AttackBuildUpEffect (battle-character-state-effects.mjs): created pre-advanced, turned to the hold angle.
        // AttackBuildUpMaxEffect turns to the hold angle too but has no catch-up chunks (Angelo's full charge
        // threw "catchupChunksMs is not iterable" and never showed; user 11/29).
        if(request.holdAngle===true)Object.assign(event,{holdAngleFollow:true,initialUpdateChunksMs:[...(request.catchupChunksMs??[])],
          catchupSoundEnabled:request.catchupSound===true});
        this.events.push(event);
        if(!effect)throw Error('recipient-hit-source-unavailable:'+request.name);
        this.count(this.diagnostics.selected,request.name);
        this.startComponents(event,effect,true);
      }catch(error){this.count(this.diagnostics.unsupported,error.message);}
    }
    for(const [id,{event,instance}] of this.running){
      const object=present.get(event.objectId),rows=event.observations;
      if(object?.resourceId===event.resourceId&&object.playerIndex===event.playerIndex&&event.removalTimeMs===null){
        if(rows.at(-1).tick!==frame.tick)rows.push(observation(object,event.requiresParentAngleReference,event.holdAngleFollow===true));
        if(rows.length>2)rows.shift();
      }else if(event.loopOwner!==undefined){
        this.stopStateLoop({objectId:event.loopOwner,loopKey:event.loopKey,removeNow:true},frame.timeMs);continue;
      }else if(event.removalTimeMs===null){
        event.removalTimeMs=frame.timeMs;event.parentRelease={visibleAfterRelease:true};
      }
      try{instance.advanceTo(frame.timeMs);if(instance.liveFailure)this.count(this.diagnostics.unsupported,instance.liveFailure);}
      catch(error){this.count(this.diagnostics.unsupported,error.message);instance.finished=true;}
      if(instance.finished)this.running.delete(id);
    }
  }
  prune(firstTimeMs){
    this.instances=this.instances.filter(item=>!item.finished||item.event.startTimeMs+item.durationMs>=firstTimeMs);
    if(this.events[0]?.startTimeMs<firstTimeMs)this.events=this.events.filter(event=>event.startTimeMs>=firstTimeMs);
  }
}
