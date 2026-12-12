import {BattleScSprites} from './battle-sc-sprites.mjs';
import {BattleHealingEffects} from './battle-healing-effects.mjs';
import {BattleHyperchargeEffects} from './battle-hypercharge-effects.mjs';
import {BattleAttackUpEffects} from './battle-attack-up-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {observedCompiledObservation} from './battle-compiled-timeline.mjs';
import {observedHyperchargeStyle} from './battle-hypercharge-state.mjs';
import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,liveWithin} from './battle-fx-library-bank.mjs';
import {characterLoopStatus,stunOwnerVisible} from './battle-stun-status.mjs';

const identity=o=>`${o.playerIndex}:${o.objectId}:${o.resourceId}:${o.skinOverride?.id}`;
const slots={healing:'healingEffects',hypercharge:'hyperchargeEffects',attackUp:'attackUpEffects',stun:'stunEffects'};
const position=o=>({x:o.position.x,y:o.position.y,z:o.position.z});

// Each generation owns its renderer adapters and effect lifetimes.
// Only newly received frames enter append(); recording plans/sidecars are absent.
export class BattleLiveEffects{
  constructor(renderer,{scene,modelManifest,fxManifest,assetBase='/fx/',capacity=24000}={}){
    if(scene?.assetVersion!=='70.820.1'||modelManifest?.assetVersion!==scene.assetVersion||fxManifest?.assetVersion!==scene.assetVersion)
      throw Error('Live FX source asset versions differ');
    this.renderer=renderer;this.scene=scene;this.modelManifest=modelManifest;this.generation=scene.generation;this.capacity=Math.max(2,capacity);
    this.roster=new Map(scene.roster.map(row=>[row.playerIndex,row]));this.bank=new BattleScSprites(fxManifest,{assetBase});
    const library=versionFxLibrary(scene.assetVersion),stunManifest={assetVersion:scene.assetVersion,exports:{},files:{}};
    this.stunProfile={effects:{},emitters:{}};
    this.stunBinding=new LiveFxLibraryBinding(library,stunManifest,{profile:this.stunProfile,scene});
    const stun=new BattleCompiledEffects(renderer.scene,stunManifest,{enabled:true});
    stun.bank=withFxLibrary(stun.bank,library);
    this.adapters={healing:new BattleHealingEffects(renderer.scene,fxManifest,{sharedBank:this.bank}),
      hypercharge:new BattleHyperchargeEffects(renderer.scene,fxManifest,{sharedBank:this.bank,modelManifest}),
      attackUp:new BattleAttackUpEffects(renderer.scene,fxManifest,{sharedBank:this.bank,modelManifest}),stun};
    this.running=new Map();this.lives=new Map();this.previous=new Map();this.hypercharge=new Map();this.attackUp=new Map();this.received=[];
    this.preparedKeys={healing:new Set(),hypercharge:new Set(),attackUp:new Set(),stun:new Set()};this.stuns=new Map();
    this.serial=0;this.lastTick=null;this.lastTimeMs=null;this.disposed=false;this.ready=false;
    this.diagnostics={status:'preparing',generation:this.generation,appendedFrames:0,droppedFrames:0,discontinuities:0,
      events:{healing:0,hypercharge:0,attackUp:0,stun:0},skipped:{},recordingSidecarUsed:false,fullHistoryPrepareCalls:0,
      futureFramesUsed:false,originalSeedRecovered:false,originalActivationClockRecovered:false,
      clock:'retained source particle core; deterministic60Hz reference advances only to received time',
      liveEdge:'hold latest received visual sample; no extrapolated particle steps',
      healing:'observed continuous net HP rise; no healing ability inferred'};
  }
  prepare(){
    if(this.task)return this.task;
    this.task=(async()=>{
      const [healing,hypercharge,attackUp]=await Promise.all([this.adapters.healing.healingProfile(),this.adapters.hypercharge.sources(),
        this.adapters.attackUp.sources({includeSidecar:false})]);
      if(this.disposed){for(const adapter of Object.values(this.adapters))adapter.dispose();return this.diagnostics;}
      this.profiles={healing,hypercharge:hypercharge.profile,attackUp:attackUp.profile,stun:this.stunProfile};
      for(const [slot,adapter]of Object.entries(this.adapters)){
        adapter.ready=true;this.renderer[slots[slot]]=adapter;this.renderer.diagnostics[slots[slot]]=adapter.diagnostics;
        Object.assign(adapter.diagnostics,{status:'ready',live:true,recordingSidecarUsed:false,incremental:true,sourceEvents:0});
      }
      this.ready=true;this.diagnostics.status='ready';
      if(this.scene.roster.some(player=>player.brawlerId===16000030))void this._loadStatus('stunned');
      return this.diagnostics;
    })().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;throw error;});return this.task;
  }
  _skip(reason){this.diagnostics.skipped[reason]=(this.diagnostics.skipped[reason]??0)+1;}
  _loadStatus(name){
    return this.stunBinding.once(name,async()=>{
      const closure=await this.stunBinding.library.effectClosure([name]);
      if(this.disposed)return;
      this.stunBinding.commit(closure);
      await Promise.all(Object.keys(closure.exports).map(async key=>{
        await this.adapters.stun.bank.prepare(key);
        this.preparedKeys.stun.add(key);
      }));
    });
  }
  _observeStatuses(frame,object,life){
    const entries=object.statusEffectEntries;
    if(!Array.isArray(entries))return;
    const visible=stunOwnerVisible(object,this.modelManifest.models?.[object.skinOverride?.id]);
    const current=new Map();
    if(visible)for(const state of entries){
      const name=characterLoopStatus(state);
      if(name&&state.flag_10&&!current.has(name))current.set(name,state);
    }
    let handles=this.stuns.get(life.id);
    if(!handles&&!current.size)return;
    if(!handles){handles=new Map();this.stuns.set(life.id,handles);}
    // 895e38..895ec4 reuses the live handle for the same named effect.
    for(const [name,entry] of handles)if(!current.has(name)||!entries.some(row=>row.flag_10===true&&row.field_00===entry.event.statusInstance)){
      this._stop(entry,frame,'status-ended'); handles.delete(name);
    }
    for(const [name,state] of current){
      if(handles.has(name)||!this.stunProfile.effects[name])continue;
      const event=this._base('stun',object,frame,life);
      Object.assign(event,{eventId:event.eventId+':'+name,eventKind:'character-status-loop',effectName:name,effectiveLoop:true,
        statusInstance:state.field_00,statusEffectIndex:state.statusEffectIndex,liveLifecycle:'observed-status-until-end'});
      const entry=this._start('stun',event,life);
      if(entry)handles.set(name,entry);
    }
    if(!handles.size)this.stuns.delete(life.id);
  }
  _hero(object){
    const row=this.roster.get(object.playerIndex),skin=object.skinOverride?.id,model=this.modelManifest.models?.[skin];
    return object.kind==='character'&&object.renderState?.characterType===0&&row&&model&&row.brawlerId===object.resourceId&&row.skinId===skin&&
      model.brawlerId===object.resourceId&&model.skinId===skin&&Number.isSafeInteger(object.objectId)&&Number.isFinite(object.health)&&object.health>0&&
      object.dead!==true&&object.alive!==false&&object.bodyComplete!==false&&object.partial!==true&&object.complete!==false&&['x','y','z'].every(k=>Number.isInteger(object.position?.[k]));
  }
  _base(slot,object,frame,life){
    const observer=this.scene.observerContext?.loadingOwnPlayerTeam,view=this.renderer.viewTeamIndex;
    const team=Number.isInteger(view)&&view>=0?view:Number.isInteger(observer)&&observer>=0?observer:null;
    const knownTeam=team!==null&&Number.isInteger(object.teamIndex)&&object.teamIndex>=0;
    return {eventId:`live:${this.generation}:${slot}:${life.id}:${frame.tick}`,objectId:object.objectId,resourceId:object.resourceId,
      ownerIdentity:life.key,ownerLife:life.id,blue:knownTeam?object.teamIndex===team:true,firstTick:frame.tick,startTimeMs:frame.timeMs,
      initialUpdateChunksMs:[],initialCatchupMs:0,nativeInitialAngleDegrees:0,initialParentScale:1,initialParentAlpha:1,
      defaultExtraScale:1,bonusScale:1,forceFollowParent:false,effectiveLoop:false,sourceSkinScaleApplied:false,
      observations:[{tick:frame.tick,timeMs:frame.timeMs,position:position(object)}],removalTimeMs:null,stopEmittingTimeMs:null,
      provenance:{source:'live observed frame',teamColorSource:knownTeam?'observed-view-team':'default-source-color-reference',
        originalActivationClockRecovered:false,originalRandomSeedRecovered:false,originalRenderCadenceRecovered:false,recordingSidecarUsed:false}};
  }
  _start(slot,event,life){
    // An effect outside the audited context is skipped and counted instead of stopping the live page.
    const adapter=this.adapters[slot];let instance;
    try{instance=buildCompiledAreaReference(event,this.profiles[slot],adapter.manifest,{environmentFlip:false,incremental:true});}
    catch(error){this._skip(slot+': '+error.message);return null;}
    const entry={slot,event,instance,life,decorated:0};this.running.set(event.eventId,entry);adapter.instances.push(instance);adapter.sourceEvents.push(event);
    this._decorate(entry);this.diagnostics.events[slot]++;return entry;
  }
  _decorate(entry){
    const {instance,event,slot}=entry;
    for(let i=entry.decorated;i<instance.samples.length;i++){
      const sample=instance.samples[i],owner=observedCompiledObservation(event,event.startTimeMs+sample.timeMs)?.position;
      if(slot!=='healing'&&owner)sample.bindReferenceOwner(owner);
    }
    entry.decorated=instance.samples.length;
  }
  _stop(entry,frame,reason,remove=false){
    if(!entry)return;const event=entry.event;
    if(event.stopTick===undefined){event.stopTick=frame.tick;event.stopReason=reason;if(entry.slot!=='healing')event.stopEmittingTimeMs=frame.timeMs;}
    if(remove){event.removalTimeMs??=frame.timeMs;if(entry.slot!=='healing')event.parentRelease={visibleAfterRelease:false};}
  }
  _break(frame,reason){
    // End at this new observation without simulating the unobserved gap; prior
    // retained samples remain unchanged and end at their last received time.
    for(const entry of this.running.values()){this._stop(entry,frame,reason,true);entry.instance.finished=true;}
    this.running.clear();this.lives.clear();this.previous.clear();this.hypercharge.clear();this.attackUp.clear();this.stuns.clear();this.diagnostics.discontinuities++;
  }
  _append(frame){
    const gap=this.lastTick!==null&&frame.tick!==this.lastTick+1;
    if(gap||frame.complete===false)this._break(frame,frame.complete===false?'partial-frame':'tick-gap');
    for(const adapter of Object.values(this.adapters))adapter.frameTimes.set(frame.tick,frame.timeMs);
    this.received.push({tick:frame.tick,timeMs:frame.timeMs});
    if(frame.complete===false){this.lastTick=frame.tick;this.lastTimeMs=frame.timeMs;return;}
    const owners=new Map(),duplicates=new Set(),currentLives=new Map(),currentHP=new Map();
    for(const object of frame.objects){if(!this._hero(object))continue;const key=identity(object);
      if(owners.has(key)||duplicates.has(key)){owners.delete(key);duplicates.add(key);this._skip('ambiguous-Hero-identity');continue;}owners.set(key,object);
    }
    for(const [key,object]of owners){const life=this.lives.get(key)??{key,id:++this.serial};currentLives.set(key,life);
      currentHP.set(key,{life:life.id,tick:frame.tick,health:object.health,maxHealth:object.maxHealth});}
    for(const entry of this.running.values())if(currentLives.get(entry.life.key)?.id!==entry.life.id){
      this._stop(entry,frame,'owner-removed-or-dead',entry.slot!=='stun');
      if(entry.slot==='stun'){entry.event.removalTimeMs??=frame.timeMs;this.stuns.delete(entry.life.id);}
    }
    for(const [id,entry]of this.hypercharge)if(currentLives.get(entry.life.key)?.id!==id){this._stop(entry,frame,'owner-removed-or-dead',true);this.hypercharge.delete(id);}
    for(const [key,entry]of this.attackUp)if(currentLives.get(entry.life.key)?.id!==entry.life.id){this._stop(entry,frame,'owner-removed-or-dead',true);this.attackUp.delete(key);}
    for(const [key,object]of owners){
      const life=currentLives.get(key),raw=object.renderState,old=this.previous.get(key);
      this._observeStatuses(frame,object,life);
      let hc=this.hypercharge.get(life.id);
      if(raw.flag_346===true){
        if(!hc){const style=observedHyperchargeStyle(object,frame.tick,null);
          if(!style.known)this._skip('active-HC-flag468-unavailable');
          else{const event=this._base('hypercharge',object,frame,life);Object.assign(event,{eventKind:'character-status-active',referenceStateField:'flag_346',
              nativeStyleField:'flag_468',buffy:style.buffy,styleSource:style.source,liveLifecycle:'observed-active-until-stop',effectiveLoop:true,
              // In the game an ordinary hypercharge is purple on both teams (capture 2026-11-19); only Buffy's has a team colour.
              effectName:style.buffy?'overchargebuddyactive'+(event.blue?'':'_red'):'overchargeactive'});
            hc=this._start('hypercharge',event,life);if(hc)this.hypercharge.set(life.id,hc);}
        }
      }else if(hc){this._stop(hc,frame,raw.flag_346===false?'flag-cleared':'active-state-unavailable',raw.flag_346!==false);this.hypercharge.delete(life.id);}
      if(object.resourceId===16000106){
        const entries=Object.hasOwn(object,'statusEffectEntries')?(Array.isArray(object.statusEffectEntries)?object.statusEffectEntries:null):Array.isArray(object.raw?.components)?object.raw.components:
          object.raw?.componentCount===0?[]:null,selected=new Set();
        if(entries)for(const status of entries){
          if(status.statusEffectIndex!==426||status.flag_10!==true||!Number.isSafeInteger(status.field_00)||status.field_00<0)continue;
          const statusKey=`${life.id}:${status.field_00}`;if(selected.has(statusKey))continue;selected.add(statusKey);
          if(!this.attackUp.has(statusKey)){const event=this._base('attackUp',object,frame,life);Object.assign(event,{eventId:event.eventId+':'+status.field_00,
              eventKind:'character-status-effect',statusEffectIndex:426,statusEntryId:status.field_00,effectName:'bolt_def_atk'+(event.blue?'':'_red')});
            const started=this._start('attackUp',event,life);if(started)this.attackUp.set(statusKey,started);}
        }
        else this._skip('Bolt-status-entries-unavailable');
        for(const [statusKey,entry]of this.attackUp)if(entry.life.id===life.id&&!selected.has(statusKey)){
          this._stop(entry,frame,entries?'entry-disabled-or-removed':'entry-state-unavailable',true);this.attackUp.delete(statusKey);}
      }
      if(old?.life===life.id&&old.tick===frame.tick-1&&old.health>0&&Number.isFinite(object.maxHealth)&&old.maxHealth===object.maxHealth&&object.health>old.health){
        const event=this._base('healing',object,frame,life);Object.assign(event,{eventKind:'observed-hp-healing',effectName:'observed_hp_healing_particles',
          observedHPIncrease:object.health-old.health,previousHP:old.health,currentHP:object.health});
        event.provenance.trigger='observed net HP increase in continuous alive identity/maxHP; no healing action inferred';this._start('healing',event,life);
      }
    }
    for(const [id,entry]of this.running){
      const object=owners.get(entry.life.key),event=entry.event;
      if(object&&currentLives.get(entry.life.key)?.id===entry.life.id){const observations=event.observations;
        if(observations.at(-1).tick!==frame.tick)observations.push({tick:frame.tick,timeMs:frame.timeMs,position:position(object)});
        // Previous/current endpoints suffice for forward-only source stepping.
        if(observations.length>2)observations.splice(0,observations.length-2);
      }
      entry.instance.advanceTo(frame.timeMs);this._decorate(entry);
      if(entry.instance.finished)this.running.delete(id);
    }
    this.lives=currentLives;this.previous=currentHP;this.lastTick=frame.tick;this.lastTimeMs=frame.timeMs;
  }
  async append(frames){
    await this.prepare();if(this.disposed)return this.diagnostics;
    if(!Array.isArray(frames))throw Error('Live FX frame batch required');
    const statusNames=new Set();
    for(const frame of frames)for(const object of frame.objects??[]){
      for(const state of object.statusEffectEntries??[]){
        const name=characterLoopStatus(state);
        if(name&&!this.stunProfile.effects[name])statusNames.add(name);
      }
    }
    if(statusNames.size){
      await liveWithin(Promise.all([...statusNames].map(name=>this._loadStatus(name))),this.renderer.liveRealtime);
      if(this.disposed)return this.diagnostics;
    }
    for(const frame of frames){
      if(frame.generation!==this.generation||this.lastTick!==null&&frame.tick<=this.lastTick){this.diagnostics.droppedFrames++;continue;}
      if(!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)||!Array.isArray(frame.objects)||this.lastTimeMs!==null&&frame.timeMs<this.lastTimeMs)
        throw Error('Invalid or non-monotonic live FX input');
      this._append(frame);this.diagnostics.appendedFrames++;
    }
    const pending=[];
    for(const [slot,adapter]of Object.entries(this.adapters)){
      const keys=new Set(adapter.instances.flatMap(instance=>instance.spriteKeys));
      for(const key of keys)if(!this.preparedKeys[slot].has(key))pending.push(adapter.bank.prepare(key).then(()=>this.preparedKeys[slot].add(key)));
      Object.assign(adapter.diagnostics,{sourceEvents:this.diagnostics.events[slot],retainedEvents:adapter.sourceEvents.length,liveLastTick:this.lastTick,
        sourceSpriteKeys:[...keys],phasePolicy:'source core retained across received batches; clock/RNG are viewer references'});
    }
    await Promise.all(pending);if(this.disposed)return this.diagnostics;this._prune();
    Object.assign(this.diagnostics,{lastTick:this.lastTick,lastTimeMs:this.lastTimeMs,runningEffects:this.running.size,retainedFrames:this.received.length});return this.diagnostics;
  }
  _prune(){
    if(this.received.length<=this.capacity)return;
    const removed=this.received.splice(0,this.received.length-this.capacity),first=this.received[0].timeMs;
    for(const adapter of Object.values(this.adapters)){
      for(const row of removed)adapter.frameTimes.delete(row.tick);
      adapter.instances=adapter.instances.filter(instance=>!instance.finished||instance.event.startTimeMs+instance.durationMs>=first);
      adapter.sourceEvents=adapter.instances.map(instance=>instance.event);
      for(const instance of adapter.instances){const samples=instance.samples;let cut=0;
        while(cut+1<samples.length&&instance.event.startTimeMs+samples[cut+1].timeMs<first)cut++;
        if(cut){samples.splice(0,cut);const entry=this.running.get(instance.event.eventId);if(entry)entry.decorated=Math.max(0,entry.decorated-cut);}
      }
    }
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;this.ready=false;
    for(const [slot,adapter]of Object.entries(this.adapters)){adapter.dispose();if(this.renderer[slots[slot]]===adapter)this.renderer[slots[slot]]=null;}
    this.bank.dispose();this.running.clear();this.lives.clear();this.previous.clear();this.hypercharge.clear();this.attackUp.clear();this.stuns.clear();this.received=[];
    this.diagnostics.status='disposed';
  }
}
