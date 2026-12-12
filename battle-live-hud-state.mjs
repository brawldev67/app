import {nativeBallSnapshotClock} from './battle-native-clock.mjs';
import {ballOvertimeAt, ballOvertimeStep} from './battle-ball-overtime.mjs';
import {hasStandardHudClock, nativeSixModeSnapshotClock} from './battle-six-mode-clock.mjs';
import {deriveSixModeHudState,hasTwoTeamGemHUD} from './battle-six-mode-hud-state.mjs';
import {gemCountdownSnapshot} from './battle-gem-countdown.mjs';
import {createShowdownProgress} from './battle-showdown-hud.mjs';

const zoneEndTexts={
  TID_ZONE_CAPTURED_GAME_OVER:['味方チームがゾーンを支配しました！\nバトル終了','Team captured Hot Zone!\nMatch over'],
  TID_ZONE_CAPTURED_OPPONENT_GAME_OVER:['敵チームにゾーンを支配されました！\nバトル終了','Enemy captured Hot Zone!\nMatch over']
};
export function hotZoneEndNotice(scene,frame,zoneScore,timeMs,japanese){
  if(scene?.gameMode!==17||scene.modeData?.field_31c!==true||!zoneScore||timeMs<zoneScore.startMs||timeMs>=zoneScore.endMs)return null;
  const state=deriveSixModeHudState(scene,frame),own=scene.observerContext?.loadingOwnPlayerTeam;
  if(![0,1].includes(own)||!(state?.targetScore>0))return null;
  const a=state.teams[own]?.score,b=state.teams[1-own]?.score;
  if(![a,b].every(Number.isInteger)||Math.max(a,b)<state.targetScore||a===b)return null;
  // 905b54..905ba4 / 906304: team progress chooses the terminal TID.
  // The outline uses the team of the score entry selected from the queue.
  const textKey=a>b?'TID_ZONE_CAPTURED_GAME_OVER':'TID_ZONE_CAPTURED_OPPONENT_GAME_OVER';
  return {textKey,text:zoneEndTexts[textKey][japanese?0:1],ageMs:timeMs-zoneScore.startMs+zoneScore.initialAgeMs-10,
    outlineColor:zoneScore.team===own?'#000055':'#660000'};
}

// Current-generation wire snapshots only. Joining after a goal establishes a
// score baseline; it must not replay an announcement from before observation.
export class LiveBattleHudState {
  constructor(scene,{clockSource,goalProfile,capacity=24000}={}) {
    this.scene=scene;this.clockSource=clockSource;this.goalProfile=goalProfile;this.capacity=capacity;
    this.players=scene.roster.map(row=>({playerIndex:row.playerIndex,team:row.teamIndex,name:row.name??row.playerName??''}));
    this.ownTeam=scene.observerContext?.loadingOwnPlayerTeam;
    this.scores=new Map();this.states=new Map();this.clocks=new Map();this.order=[];this.lastTick=null;
    this.showdown=createShowdownProgress(scene.gameMode);
    this.previousTargetSeconds=0;this.currentGoal=null;this.overtimeTick=null;this.goalHistory=[];
    this.diagnostics={frames:0,goals:0,clockFrames:0,scoreFrames:0,missingClock:{},
      source:'current scene roster and received player score updates',firstSnapshotAnnouncements:false,
      originalRuntimeOverridesRecovered:false,originalPopupOnsetRecovered:false};
  }
  append(frames) {
    for(const frame of frames){
      if(frame.generation!==this.scene.generation||!Number.isInteger(frame.tick)
        ||!Number.isFinite(frame.timeMs)||this.lastTick!==null&&frame.tick<=this.lastTick)continue;
      const previousTick=this.lastTick;
      const continuous=frame.complete!==false&&this.lastTick!==null&&frame.tick===this.lastTick+1;
      const showdown=this.showdown?.append(frame);
      this.lastTick=frame.tick;this.diagnostics.frames++;
      if(frame.complete===false){this.lastTick=null;continue;}
      const changes=[];
      for(const row of frame.hudState?.playerUpdates??[]){
        if(typeof row.hasField_192!=='boolean'||!this.players.some(p=>p.playerIndex===row.playerIndex))continue;
        const score=row.hasField_192?row.field_193:0;
        if(!Number.isSafeInteger(score)||score<0)continue;
        const previous=this.scores.get(row.playerIndex);this.scores.set(row.playerIndex,score);
        if(continuous&&Number.isInteger(previous)&&(this.scene.gameMode===17?score>previous:score===previous+1))
          changes.push({playerIndex:row.playerIndex,score});
      }
      const totals=new Map();
      const allScores=this.players.every(row=>Number.isInteger(row.team)&&this.scores.has(row.playerIndex));
      if(allScores)for(const row of this.players)totals.set(row.team,(totals.get(row.team)??0)+this.scores.get(row.playerIndex));
      const enemy=[...totals.keys()].find(team=>team!==this.ownTeam),world=frame.hudState?.world;
      const ball=this.scene.gameMode===5&&totals.size===2&&totals.has(this.ownTeam)&&totals.has(enemy);
      if(ball){
        this.diagnostics.scoreFrames++;
        for(const change of changes){
          const player=this.players.find(p=>p.playerIndex===change.playerIndex),same=player.team===this.ownTeam;
          const config=this.goalProfile.brawlBall,maxScore=this.scene.modeData?.field_e0??Number(config.MaxScore);
          const teamScore=totals.get(player.team),otherScore=totals.get(same?enemy:this.ownTeam);
          const clock=this.clockSource.clock;
          // A goal that breaks a tie in sudden death ends the round below MaxScore as well.
          const goldenGoal=(this.scene.modeData?.field_32c??clock.hasOvertime)===true
            &&frame.tick>=clock.introTicks+clock.regulationTicks&&changes.length===1&&teamScore===otherScore+1;
          const matchOver=goldenGoal||(Number.isSafeInteger(maxScore)&&maxScore>0&&teamScore>=maxScore);
          const textKey=config[matchOver?(same?'ScoreTextEnd':'ScoreOpponentTextEnd'):(same?'ScoreText':'ScoreOpponentText')];
          const template=this.goalProfile.texts?.ja?.[textKey]??this.goalProfile.texts?.en?.[textKey];
          if(typeof template!=='string')continue;
          this.currentGoal={id:`goal:${this.scene.generation}:${frame.tick}:${player.playerIndex}`,
            tick:frame.tick,timeMs:frame.timeMs,text:template.replaceAll('<name>',player.name),textKey,
            playerIndex:player.playerIndex,team:player.team,score:change.score,matchOver,
            sfxSoundName:config[same?'ScoreSfx':'OpponentScoreSfx'],
            voiceSoundName:config[matchOver?(same?'VictoryVO':'DefeatVO'):(same?'ScoreVO':'OpponentScoreVO')],
            roundResumeTimeMs:null,onset:'first observed score increment'};
          // Team totals after this goal, for the arena scoreboard (blue = own team).
          this.goalHistory.push({timeMs:frame.timeMs,blue:totals.get(this.ownTeam),red:totals.get(enemy)});
          this.diagnostics.goals++;
        }
        if(this.currentGoal&&world?.flag_175===true&&frame.tick>this.currentGoal.tick
          &&this.currentGoal.roundResumeTimeMs===null)this.currentGoal.roundResumeTimeMs=frame.timeMs;
        const clock=nativeBallSnapshotClock(this.clockSource,{tick:frame.tick,
          raw:{world,worldPrelude:frame.hudState?.prelude}},
          {ownScore:totals.get(this.ownTeam),otherScore:totals.get(enemy),previousTargetSeconds:this.previousTargetSeconds});
        if(this.scene.modeData?.field_32c===true)this.ballOvertime=ballOvertimeStep(
          this.ballOvertime,previousTick===null?null:this.clocks.get(previousTick),clock,frame.timeMs);
        // First tick of the tied overtime second, or of a running overtime clock when joining later.
        if(clock.known&&this.overtimeTick===null&&this.scene.modeData?.field_32c===true
          &&(clock.overtimeTransition===true||clock.targetSeconds>clock.regulationEndSeconds))this.overtimeTick=frame.tick;
        if(clock.known){this.previousTargetSeconds=clock.targetSeconds;this.clocks.set(frame.tick,{...clock,timeMs:frame.timeMs});this.diagnostics.clockFrames++;}
        else this.diagnostics.missingClock[clock.reason]=(this.diagnostics.missingClock[clock.reason]??0)+1;
      }
      if(hasStandardHudClock(this.scene.gameMode)){
        const clock=nativeSixModeSnapshotClock(this.clockSource,this.scene,frame);
        if(clock.known){this.clocks.set(frame.tick,{...clock,timeMs:frame.timeMs});this.diagnostics.clockFrames++;}
        else this.diagnostics.missingClock[clock.reason]=(this.diagnostics.missingClock[clock.reason]??0)+1;
      }
      if(hasTwoTeamGemHUD(this.scene.gameMode)){
        const teams=deriveSixModeHudState(this.scene,frame).teams??[];
        this.gemCountdown=gemCountdownSnapshot(this.scene,frame,teams,continuous?this.gemCountdown:null);
      }
      if(this.scene.gameMode===17){
        if(!continuous)this.zoneQueue=[];
        this.zoneQueue=(this.zoneQueue??[]).filter(entry=>frame.timeMs<entry.endMs);
        // 908630..908704 adds each increasing received player score. At game
        // over 905a10 selects the last queued entry while the first clock runs.
        for(const player of this.players){
          if(!changes.some(change=>change.playerIndex===player.playerIndex)||![0,1].includes(player.team))continue;
          const previous=this.zoneQueue.at(-1),startMs=previous?.endMs??frame.timeMs;
          // 908704 starts an empty queue at .01s; 8f6a64 starts its next entry at .001s.
          const initialAgeMs=previous?1:10;
          this.zoneQueue.push({team:player.team,startMs,initialAgeMs,endMs:startMs+3500-initialAgeMs});
        }
      }
      this.states.set(frame.tick,{scores:ball?Object.fromEntries(this.scores):null,goal:ball?this.currentGoal:null,
        ...(this.zoneQueue?.length?{zoneQueue:this.zoneQueue}:{}),
        ...(ball&&this.ballOvertime?{ballOvertime:this.ballOvertime}:{}),
        ...(showdown?{showdown}:{}),...(this.gemCountdown?{gemCountdown:this.gemCountdown}:{})});
      this.order.push(frame.tick);
      if(this.order.length>this.capacity)for(const tick of this.order.splice(0,this.order.length-this.capacity)){
        this.states.delete(tick);this.clocks.delete(tick);
      }
    }
    return this.diagnostics;
  }
  /** Stunt Show arena scoreboard (score_blue_N / score_red_N). The ground model starts at 0-0
   * (0x8412f4); CombatHUD 0x8f6934..0x8f6970 sets the team scores once the goal queue age
   * (+c38, created at .01 s) reaches 1.0 s. Blue = own team (provisional, matches the replay video). */
  scoreboardAt(timeMs){
    if(this.scene.gameMode!==5)return null;
    let board={blue:0,red:0};
    for(const goal of this.goalHistory){
      if(timeMs+10<goal.timeMs+1000)break;
      if(Number.isInteger(goal.blue)&&Number.isInteger(goal.red))board={blue:goal.blue,red:goal.red};
    }
    return board;
  }
  /** Ball overtime has begun at or before this tick (battle music switches to 30_sec_panic). */
  overtimeAt(tick){return this.overtimeTick!==null&&Number.isInteger(tick)&&tick>=this.overtimeTick;}
  at(tick,timeMs) {
    const state=this.states.get(tick),cue=state?.goal,age=cue?timeMs-cue.timeMs:-1;
    const visible=cue&&age>=0&&age<3500&&(cue.roundResumeTimeMs===null||timeMs<cue.roundResumeTimeMs);
    const zoneHead=state?.zoneQueue?.find(e=>timeMs>=e.startMs&&timeMs<e.endMs),zoneLast=state?.zoneQueue?.at(-1);
    const zoneScore=zoneHead?{...zoneHead,team:zoneLast.team}:null;
    return {scores:state?.scores,goal:visible?{...cue,ageMs:age}:null,scoreboard:this.scoreboardAt(timeMs),clock:this.clocks.get(tick),ballOvertime:ballOvertimeAt(state?.ballOvertime,timeMs),gemCountdown:state?.gemCountdown,zoneScore,showdown:state?.showdown};
  }
}
