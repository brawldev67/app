import {shellyDashState} from './scene-shelly-dash.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {referenceCharacterModelAngle,CHARACTER_PARENT_ANGLE_REFERENCE} from './battle-character-visual-reference.mjs';

const identity=object=>`${object.objectId}:${object.playerIndex}:${object.resourceId}`;
export class ShellyDashPlans{
  constructor(scene,modelManifest,manifest,profile,{capacity=24000,parentModelAngleForObject=referenceCharacterModelAngle}={}){
    Object.assign(this,{scene,modelManifest,manifest,profile,capacity,parentModelAngleForObject});
    this.previous=new Map();this.active=new Map();this.instances=[];this.frameTimes=new Map();this.received=[];this.lastTick=null;
    this.diagnostics={starts:0,stops:0,unknown:{},originalActivationClockRecovered:false,originalSeedRecovered:false,
      source:'native881994 charge edge;880494 LoopEffect;862560 force-follow;8817ac immediate removal'};
  }
  skip(reason){this.diagnostics.unknown[reason]=(this.diagnostics.unknown[reason]??0)+1;}
  stop(entry,frame,reason){
    entry.event.removalTimeMs=frame.timeMs;entry.event.stopReason=reason;
    entry.event.parentRelease={visibleAfterRelease:false};entry.instance.finished=true;
    entry.instance.durationMs=Math.max(entry.instance.durationMs,frame.timeMs-entry.event.startTimeMs);
    this.diagnostics.stops++;
  }
  append(frame){
    const adjacent=this.lastTick===null||frame.tick===this.lastTick+1;
    this.frameTimes.set(frame.tick,frame.timeMs);this.received.push({tick:frame.tick,timeMs:frame.timeMs});
    if(!adjacent||frame.complete===false){
      for(const entry of this.active.values())this.stop(entry,frame,'incomplete-observed-history');
      this.active.clear();this.previous.clear();
    }
    this.lastTick=frame.tick;if(frame.complete===false)return;
    const current=new Map(),present=new Set();
    for(const object of frame.objects??[]){
      const state=shellyDashState(object,this.modelManifest.animationSkills);if(!state.applicable)continue;
      const key=identity(object);present.add(key);current.set(key,{tick:frame.tick,state});
      let entry=this.active.get(key);
      if(!state.known||!state.charging||object.health<=0){
        if(entry){this.stop(entry,frame,state.known?'charge-ended':'charge-state-unavailable');this.active.delete(key);}
        if(!state.known)this.skip(state.reason);continue;
      }
      try{
        const modelAngle=this.parentModelAngleForObject(object,frame);
        if(!Number.isFinite(modelAngle)||!Number.isInteger(object.moveAngle)||!Number.isInteger(object.teamIndex))throw Error('charge-angle-or-team-unavailable');
        const observation={tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},parentAngleDegrees:Math.fround(180-modelAngle)};
        if(!entry){
          const prior=this.previous.get(key);
          if(prior?.tick!==frame.tick-1||prior.state.known!==true||prior.state.charging!==false){this.skip('charge-start-not-observed');continue;}
          const context=frame.projectileContext;
          if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam))throw Error('charge-view-team-unavailable');
          const blue=object.teamIndex===context.viewTeam,variants=this.manifest.effectNameVariants[state.effectName];
          const effectName=variants?.[blue?'blue':'red'],definition=this.profile.effects[effectName];
          if(!definition||definition.Loop!==false||definition['Follow Parent']!==true||definition['Follow Parent Angle']!==true)
            throw Error('charge-source-effect-pending');
          const event={eventId:`shelly-dash:${this.scene.generation}:${object.objectId}:${frame.tick}`,eventKind:'character-charge-loop',
            referenceStateField:'flag_240',liveLifecycle:'observed-charge-until-stop',objectId:object.objectId,resourceId:object.resourceId,
            playerIndex:object.playerIndex,effectName,sourceEffectName:state.effectName,skillDataIds:state.skillIds,blue,
            firstTick:frame.tick,startTimeMs:frame.timeMs,initialUpdateChunksMs:[],initialCatchupMs:0,
            nativeInitialAngleDegrees:object.moveAngle,initialParentAlpha:1,initialParentScale:1,defaultExtraScale:1,bonusScale:1,
            forceFollowParent:true,effectiveLoop:false,requiresParentAngleReference:true,
            parentAnglePolicy:CHARACTER_PARENT_ANGLE_REFERENCE,observations:[observation],removalTimeMs:null,
            provenance:{chargeEdgeAndSourceVerified:true,nativeInitialAngleSource:'actor moveAngle at880f60',
              originalRenderClockRecovered:false,originalSeedRecovered:false,directClipAngle:'native initial move angle; dynamic clip parent-angle parity not claimed'}};
          const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{incremental:true,environmentFlip:false});
          entry={event,instance};this.instances.push(instance);this.active.set(key,entry);this.diagnostics.starts++;
        }else{
          entry.event.observations.push(observation);
          if(entry.event.observations.length>2)entry.event.observations.splice(0,entry.event.observations.length-2);
        }
        entry.instance.advanceTo(frame.timeMs);
      }catch(error){this.skip(error.message);if(entry){this.stop(entry,frame,'charge-presentation-unavailable');this.active.delete(key);}}
    }
    for(const[key,entry]of this.active)if(!present.has(key)){this.stop(entry,frame,'owner-no-longer-observed');this.active.delete(key);}
    this.previous=current;
    if(this.received.length>this.capacity){
      for(const row of this.received.splice(0,this.received.length-this.capacity))this.frameTimes.delete(row.tick);
      const first=this.received[0].timeMs;this.instances=this.instances.filter(instance=>!instance.finished||instance.event.removalTimeMs>=first);
    }
  }
}
