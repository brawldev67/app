import {carryableParentAngle} from './battle-ball-facing.mjs';
import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {BattleBallIndicator} from './battle-ball-indicator.mjs';

const laser={glow:'laser_ball_glow',superGlow:'laser_ball_glow_ulti',superThrow:'laser_ball_throw_ulti'};
const puck={glow:'carryable_glow',superGlow:'carryable_glow_ulti',fly:'airhockey_trail',superFly:'airhockey_ulti_trail',superThrow:'laser_ball_throw_ulti',chargeable:true};

export function carryableSource(o){
  if(o.carryableType==='LaserBall'||o.resourceId===16000128||o.resourceId===16000238)return laser;
  if(o.carryableType==='ChargePuck'||o.resourceId===16000383)return puck;
  return null;
}

// Character update 878624..878af4. Slots 6/7 are the two glows, 8/9 the two flight handles.
export function ballEffectState(o,frame,loadingViewTeam){
  const source=carryableSource(o),wire=o.ballState??o.renderState?.carryable;
  if(!source||!wire||!Number.isInteger(wire.field_300)||typeof wire.flag_30c!=='boolean')return null;
  const state=wire.field_300,charge=source.chargeable?wire.field_478:0;
  if(state===1&&!Number.isInteger(charge))return null;
  const override=frame.projectileContext?.playerTeamOverrides?.[o.playerIndex];
  const team=Number.isInteger(override)&&override>=0?override:o.teamIndex;
  const viewTeam=frame.projectileContext?.viewTeam??(o.playerIndex<0?loadingViewTeam:null);
  const friendly=Number.isInteger(team)&&team===viewTeam;
  const superKick=state===2||state===1&&charge>=100;
  // An absent instruction retains the native handle. Null releases it.
  const slots=state===2?{glow:null,superGlow:source.superGlow}:{superGlow:null,...(!friendly?{glow:source.glow}:{})};
  if(state===0)Object.assign(slots,{flight8:null,flight9:null});
  if(state===1&&charge<100)Object.assign(slots,{flight8:null,flight9:source.fly||'laser_ball_fly'});
  if(state===1&&charge>=100)Object.assign(slots,{flight8:source.superFly||'laser_ball_fly',flight9:null});
  if(state===2||state===5)Object.assign(slots,{flight8:null,flight9:source.superFly||'laser_ball_fly_ulti'});
  if(state===3)slots.flight8='laser_ball_fly_high';
  return {slots,throwEffect:superKick?source.superThrow:state===5?'laser_ball_throw_bouncer':null,
    flag:wire.flag_30c,tracksThrowFlag:[1,2,5].includes(state),friendly};
}

// The glow/ring (laser_ball_glow bb_round, Ground Basis) is centred on the drawn ball in the
// replay video (11/23, Pinball Dreams), not on the floor below it. The effects follow the
// carryable's drawn height: logic Z + CharacterData ZOffset (the effect placement applies the
// same .6 as the model matrix). Provisional; the native parent-position read is not traced.
// Red-side view (camera flipped): libg turns the map's own pieces 180 degrees (tile builders, 0x8879c8 spawns
// its effect at 180) so they look the same from either side. The ball's glow ring is turned with them (user 11/29:
// the ring looked reversed / off). 暫定: the native carryable effect path is not traced.
function observation(o,f,entry,zOffset,flip=false){
  const base=carryableParentAngle(o,f,entry);
  const angle=Number.isFinite(base)&&flip?(base+180)%360:base;
  const position={...o.position};
  if(Number.isInteger(zOffset)&&Number.isInteger(position.z))position.z+=zOffset;
  return {tick:f.tick,timeMs:f.timeMs,position,...(Number.isFinite(angle)?{parentAngleDegrees:angle}:{})};
}

export class BattleBallEffects{
  constructor(renderer,scene,capacity){
    this.renderer=renderer;this.scene=scene;this.capacity=capacity;this.entries=new Map();this.running=new Set();this.instances=[];
    this.frameTimes=new Map();this.keys=new Set();this.queue=Promise.resolve();this.closed=false;
    this.library=versionFxLibrary(scene.assetVersion);this.manifest={assetVersion:scene.assetVersion,exports:{},files:{},effectNameVariants:{},resources:{}};
    this.profile={effects:{},emitters:{}};this.binding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.adapter=new BattleCompiledEffects(renderer.scene,this.manifest,{enabled:true});this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);
    this.adapter.bank.base=this.library.baseURL;this.adapter.ready=true;this.adapter.frameTimes=this.frameTimes;
    this.indicator=new BattleBallIndicator(renderer,scene);
    this.diagnostics={events:{},unsupported:{},render:this.adapter.diagnostics,indicator:this.indicator.state};
    renderer.diagnostics.ballEffects=this.diagnostics;
  }
  countFailure(message){this.diagnostics.unsupported[message]=(this.diagnostics.unsupported[message]??0)+1;}
  load(name){return this.binding.once('carryable:'+name,async()=>{
    const closure=await this.library.effectClosure([name]);if(this.closed)return;
    this.binding.commit(closure);await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);
  });}
  append(frames){
    const rows=frames.map(f=>({f,balls:f.complete===false?[]:(f.objects??[]).filter(o=>carryableSource(o))
      .map(o=>({o,state:ballEffectState(o,f,this.scene.observerContext?.loadingOwnPlayerTeam)})).filter(v=>v.state)}));
    this.seenBall||=rows.some(row=>row.balls.length);if(!this.seenBall)return;
    this.queue=this.queue.then(async()=>{
      if(this.closed)return;
      const names=new Set(rows.flatMap(row=>row.balls.flatMap(({state:s})=>[...Object.values(s.slots),s.flag?s.throwEffect:null]).filter(Boolean)));
      const loads=await Promise.allSettled([...names].map(n=>this.load(n)));
      if(this.closed)return;
      for(const result of loads)if(result.status==='rejected')this.countFailure(result.reason?.message??'Ball effect source unavailable');
      for(const {f,balls} of rows)this.record(f,balls);
      this.adapter.instances=this.instances;
    }).catch(e=>{if(!this.closed)this.countFailure(e.message);});
  }
  start(o,f,name,slot,friendly,obs){
    if(!name)return null;
    const definition=this.profile.effects[name];if(!definition)return null;
    const followsAngle=definition['Follow Parent Angle']||definition['Angle To Spawn Offset'];
    if(followsAngle&&!Number.isFinite(obs.parentAngleDegrees))return null;
    const event={eventId:`carryable:${this.scene.generation}:${o.objectId}:${slot}:${f.tick}`,eventKind:'character-state-loop',
      liveLifecycle:'observed-state-until-stop',carryableSlot:slot,objectId:o.objectId,resourceId:o.resourceId,effectName:name,
      blue:friendly,firstTick:f.tick,startTimeMs:f.timeMs,initialCatchupMs:0,initialUpdateChunksMs:[],nativeInitialAngleDegrees:this.renderer.cameraFlip===true?180:0,
      initialParentAlpha:1,initialParentScale:1,defaultExtraScale:1,bonusScale:1,effectiveLoop:definition.Loop===true,
      forceFollowParent:false,removalTimeMs:null,observations:[obs],
      ...(followsAngle?{requiresParentAngleReference:true,parentAnglePolicy:'carryable model body angle (8835dc)'}:{})};
    try{
      const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{incremental:true});
      if(!instance.spriteKeys.every(k=>this.keys.has(k)))return null;
      this.running.add(instance);this.instances.push(instance);this.diagnostics.events[name]=(this.diagnostics.events[name]??0)+1;
      return instance;
    }catch(e){this.countFailure(name+': '+e.message);return null;}
  }
  stop(instance,time){
    if(!instance)return;
    instance.event.removalTimeMs=time;instance.event.parentRelease={visibleAfterRelease:false};instance.finished=true;this.running.delete(instance);
  }
  record(f,balls){
    this.frameTimes.set(f.tick,f.timeMs);
    const gap=f.complete===false||this.previousTick!=null&&f.tick!==this.previousTick+1;
    this.previousTick=f.tick;
    if(gap){for(const instance of this.running)this.stop(instance,f.timeMs);this.entries.clear();}
    const present=new Set();
    for(const {o,state} of balls){
      present.add(o.objectId);let entry=this.entries.get(o.objectId);
      if(!entry){entry={flag:false};this.entries.set(o.objectId,entry);}
      const obs=observation(o,f,entry,this.renderer.objectModels?.get(o.resourceId)?.spec?.carryable?.zOffset,this.renderer.cameraFlip===true);
      for(const slot of ['glow','superGlow','flight8','flight9']){
        const name=state.slots[slot];let instance=entry[slot];
        if(instance&&name===null){this.stop(instance,f.timeMs);entry[slot]=instance=null;}
        if(!instance&&name)entry[slot]=instance=this.start(o,f,name,slot,state.friendly,obs);
        if(instance&&!instance.finished&&instance.event.observations.at(-1).tick!==f.tick){
          instance.event.observations.push(obs);if(instance.event.observations.length>2)instance.event.observations.shift();
        }
      }
      if(state.tracksThrowFlag){
        if(state.flag&&!entry.flag&&state.throwEffect)this.start(o,f,state.throwEffect,'throw',state.friendly,obs);
        entry.flag=state.flag;
      }
    }
    for(const [id,entry] of this.entries)if(!present.has(id)){for(const slot of ['glow','superGlow','flight8','flight9'])this.stop(entry[slot],f.timeMs);this.entries.delete(id);}
    for(const instance of this.running){instance.advanceTo(f.timeMs);if(instance.finished){this.running.delete(instance);if(instance.liveFailure)this.countFailure(instance.event.effectName+': '+instance.liveFailure);}}
    while(this.frameTimes.size>this.capacity)this.frameTimes.delete(this.frameTimes.keys().next().value);
    const oldest=this.frameTimes.values().next().value;
    this.instances=this.instances.filter(i=>!i.finished||i.event.startTimeMs+i.liveReceivedThroughMs>=oldest);
  }
  setFrame(frame,context){if(!this.seenBall)return;this.adapter.setFrame(frame,context);this.indicator.setFrame(frame);}
  dispose(){this.closed=true;this.indicator.dispose();this.adapter.dispose();this.running.clear();this.entries.clear();this.instances=[];this.frameTimes.clear();}
}
