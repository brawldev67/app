import {nativeCompiledSoundAttempt} from './scene-battle-audio.mjs';
const positionOf=event=>event.initialLogicPosition??event.observations?.[0]?.position??
  (Array.isArray(event.logicPosition)?Object.fromEntries(['x','y','z'].map((key,index)=>[key,event.logicPosition[index]])):null);

// Brawl Ball round reset: after a goal the server sets every hero's HP to 0 at once, with no
// killer (save b0328c61 round 2, tick 1487). The game shows the death FX but plays no death
// sounds then (user report 11/23). A hero reaching 0 HP after the goal and before the round
// resumes, without a killer, is treated as that reset (provisional; the native gate is not found).
export function ballRoundReset(goal,tick,timeMs){
  return Boolean(goal&&Number.isInteger(goal.tick)&&tick>goal.tick&&Number.isFinite(timeMs)&&timeMs>=goal.timeMs
    &&timeMs-goal.timeMs<=6000&&(goal.roundResumeTimeMs===null||timeMs<goal.roundResumeTimeMs));
}

export class LiveAudioPlan {
  constructor(profile){this.profile=profile;this.seen=new Map();this.goals=new Set();this.cues=[];
    this.diagnostics={compiledCues:0,goalCues:0,catchupConsumed:0,unresolved:0,
      timing:'current source effect onset plus native component delay; original render cadence unavailable'};}
  append(events,goals,{minimumTimeMs=-Infinity,roundReset=null}={}){
    const activeIds=new Set(events.map(event=>event.eventId));
    for(const event of events){
      if(!event.eventId||!Number.isFinite(event.startTimeMs)||this.seen.has(event.eventId))continue;
      this.seen.set(event.eventId,event.startTimeMs);
      // Ball round reset (battle-live-audio.mjs): the death FX stays, its sounds and the death VO do not play.
      if(event.eventKind==='character-death'&&event.playerIndex>=0&&event.provenance?.killerSkinId==null
        &&roundReset?.(event.firstTick,event.startTimeMs)){this.diagnostics.roundResetDeaths=(this.diagnostics.roundResetDeaths??0)+1;continue;}
      const catchup=(event.initialUpdateChunksMs??[]).reduce((sum,ms)=>sum+ms,0)||event.initialCatchupMs||0;
      for(const component of this.profile.effectSoundComponents[event.effectName]??[]){
        // Studio components play only when the audio bank resolved their event (studioEvent).
        if((component.isStudioSound&&!component.studioEvent)||!this.profile.sounds[component.soundName]){this.diagnostics.unresolved++;continue;}
        if(!Number.isInteger(component.delayMs)||component.delayMs<0){this.diagnostics.unresolved++;continue;}
        // AttackBuildUpEffect keeps its sounds during the catch-up while the hold is below 3 (0x84e250).
        if(catchup>0&&event.catchupSoundEnabled!==true){
          const state=nativeCompiledSoundAttempt({elapsedMs:Math.trunc(catchup),delayMs:component.delayMs,started:false,
            audioEnabled:false,gamePresent:true,screenPresent:true,inView:true,playOutsideOfView:false,forceOutside:false,sourceResolved:true});
          if(state.startedAfter){this.diagnostics.catchupConsumed++;continue;}
        }
        this.cues.push({id:`${event.eventId}:sound:${component.componentIndex}`,
          timeMs:event.startTimeMs+Math.max(0,component.delayMs-catchup),soundName:component.soundName,
          position:positionOf(event),global:false,event,componentIndex:component.componentIndex});this.diagnostics.compiledCues++;
      }
      // 0x87a874..0x87ad94: a Hero on the viewing team (ClientCharacter+0x760, set at 0x870578 from
      // battle+0x100) queues its DeathSoundVO on the forced voice slot, unpositioned. Enemy Heroes
      // only reach the boss branch (0x87c0cc). Gates battle+0x14c / mode 34 are not received (provisional).
      if(event.eventKind==='character-death'&&event.blue===true&&event.playerIndex>=0&&this.profile.sounds[event.deathVoice]){
        this.cues.push({id:`${event.eventId}:death-vo`,timeMs:event.startTimeMs,soundName:event.deathVoice,global:true});
        this.diagnostics.deathVoices=(this.diagnostics.deathVoices??0)+1;
      }
    }
    for(const goal of goals){
      if(!goal?.id||this.goals.has(goal.id))continue;this.goals.add(goal.id);
      for(const [role,soundName]of [['sfx',goal.sfxSoundName],['voice',goal.voiceSoundName]]){
        if(!soundName||!this.profile.sounds[soundName])continue;
        this.cues.push({id:`${goal.id}:${role}`,timeMs:goal.timeMs,soundName,global:true,
          finishOnResult:role==='voice'&&goal.matchOver===true});this.diagnostics.goalCues++;
      }
    }
    this.cues=this.cues.filter(cue=>cue.timeMs>=minimumTimeMs-300).sort((a,b)=>a.timeMs-b.timeMs||a.id.localeCompare(b.id));
    for(const [id,time]of this.seen)if(time<minimumTimeMs&&!activeIds.has(id))this.seen.delete(id);
    return this.cues;
  }
}
