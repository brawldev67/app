import {hasStandardHudClock} from './battle-six-mode-clock.mjs';
import {BattleCornerScoreHUD} from './battle-corner-score-hud.mjs';
import {BattleTopHUD} from './battle-top-hud.mjs';
import {drawBallOvertime} from './battle-ball-overtime.mjs';
import {StandardMatchOverHUD} from './battle-heist-game-over.mjs';
import {RoundEndClock, hasStandardMatchOver, isKnockoutMode} from './battle-round-end-clock.mjs';
import {LiveBattleHudState,hotZoneEndNotice} from './battle-live-hud-state.mjs';
import {BattleSixModeHUD} from './battle-six-mode-hud.mjs';
import {GemCountdownNotifications} from './battle-gem-countdown.mjs';
import {drawShowdownNotice} from './battle-showdown-hud.mjs';
import {BattleMinimapUI} from './battle-minimap-ui.mjs';
import {nativeStartingCameraFlip} from './battle-camera.mjs';
import {hasTwoTeamGemHUD} from './battle-six-mode-hud-state.mjs';
import {BattleKillNotice} from './battle-kill-notice.mjs';
import {knockoutRoundState} from './battle-knockout-hud.mjs';
import {nativeCountdownTextGeometry} from './battle-native-goal.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';

// Reuse Claude's SC artwork/placement. The offline score plan and clock
// sidecar are replaced with maps made from this generation's received frames.
export class BattleLiveHUD extends BattleTopHUD {
  constructor(surface, options = {}) {
    super(surface, options);
    this.modelRenderer=options.modelRenderer;
    this.onMinimapChange=options.onMinimapChange;
  }
  releaseMinimap() {
    this.minimap?.dispose();
    this.minimap=null;
  }
  async prepareLive(scene,{capacity=24000}={}) {
    this.releaseMinimap();
    await this.ready;
    if(this.diagnostics.status!=='ready')return false;
    if(!this.goalProfile){
      const response=await fetch('/audio/profile.json');if(!response.ok)throw Error('Goal source HTTP '+response.status);
      this.goalProfile=await response.json();
    }
    if(this.clock.diagnostics.status!=='ready'||this.goalProfile.librarySha256!==this.clock.source.librarySha256)
      throw Error('Live HUD native source versions differ');
    this.liveState=new LiveBattleHudState(scene,{clockSource:this.clock.source,goalProfile:this.goalProfile,capacity});
    this.diagnostics.ballOvertime=null;
    this.diagnostics.showdown=null;
    this.matchEnd=hasStandardMatchOver(scene.gameMode)?new StandardMatchOverHUD(scene):null;
    this.heistEnd=scene.gameMode===2?this.matchEnd:null;
    this.roundEnd=this.matchEnd??(isKnockoutMode(scene.gameMode)?new RoundEndClock(scene):null);
    this.diagnostics.matchEnd=this.matchEnd?.diagnostics??null;
    this.diagnostics.heistEnd=this.heistEnd?.diagnostics??null;
    this.diagnostics.knockoutEnd=isKnockoutMode(scene.gameMode)?this.roundEnd?.diagnostics??null:null;
    this.gemNotices?.dispose();this.gemNotices=hasTwoTeamGemHUD(scene.gameMode)?new GemCountdownNotifications():null;
    this.modeHUD.prepareTimeline(scene);
    if(this.modeHUD.binding?.part==='showdown_mega'&&this.modelRenderer) {
      const observerFlip=nativeStartingCameraFlip(scene.observerContext?.loadingOwnPlayerTeam,scene.gameMode)??false;
      const minimap=new BattleMinimapUI(this.surface,{modelRenderer:this.modelRenderer,modeHUD:this.modeHUD,
        captureOptions:{observerFlip,allowReferenceMap:true}});
      this.minimap=minimap;
      minimap.onChange=this.onMinimapChange;
      void minimap.ready.then(ready=>{if(ready&&this.minimap===minimap)this.onMinimapChange?.();});
    }
    this.sixModeHUD??=new BattleSixModeHUD();this.cornerScores??=new BattleCornerScoreHUD();
    await Promise.all([this.sixModeHUD.prepareTimeline(scene),this.cornerScores.prepare(scene,capacity)]);
    this.diagnostics.cornerScores=this.cornerScores.diagnostics;
    // Kill notices exist only under the two team score panels.
    const twoTeams=(scene.roster??[]).length>0&&scene.roster.every(row=>[0,1].includes(row.teamIndex));
    this.killNotice??=new BattleKillNotice();
    if(twoTeams)await this.killNotice.prepare(scene);else this.killNotice.manifest=null;
    this.killNoticeActive=twoTeams;this.diagnostics.killNotice=this.killNotice.diagnostics;
    this.diagnostics.sixModes=this.sixModeHUD.diagnostics;
    this.clock.states=this.liveState.clocks;
    this.clock.bound=(scene.gameMode===5||hasStandardHudClock(scene.gameMode))&&scene.assetVersion===this.clock.source.assetVersion;
    this.clock.diagnostics.binding='current-generation-wire-clock';
    this.plan=null;this.diagnostics.mode=scene.gameMode;this.diagnostics.live=this.liveState.diagnostics;
    this.diagnostics.scores='current-generation-player-score-updates';return true;
  }
  appendLiveFrames(frames){
    const result=this.liveState?.append(frames);
    this.sixModeHUD?.knockout?.append(frames);
    if(this.liveState)this.cornerScores?.append(frames,this.liveState);
    if(this.liveState)this.sixModeHUD?.objectiveHUD?.append(this.liveState.scene,frames,this.liveState);
    if(this.liveState)this.sixModeHUD?.gemScores?.append(frames,this.liveState);
    if(this.liveState&&this.killNoticeActive)this.killNotice.append(frames,this.liveState.ownTeam);
    return result;
  }
  renderLive(frame,timeMs,cursorMs=timeMs) {
    if(!this.liveState)return;
    const ending=this.matchEnd?.at(frame,cursorMs);
    const state=this.liveState.at(frame.tick,ending?cursorMs:timeMs);
    // A Knockout result that arrives while the last frame is still mid-round (no intermission, both teams
    // alive) ends only the spectated player's battle: they left after dying and the stream stopped
    // (save ea134e57, 2026-11-28). The match is not over there, so no "バトル終了" caption.
    const roundEndCue=this.matchEnd?null:this.roundEnd?.at(frame,cursorMs);
    const knockoutEnd=roundEndCue&&knockoutRoundState(this.liveState.scene,frame)?.phase==='in-round'?null:roundEndCue;
    const japanese=(document.documentElement.lang||navigator.language).toLowerCase().startsWith('ja');
    const zoneNotice=ending&&hotZoneEndNotice(this.liveState.scene,frame,state.zoneScore,cursorMs,japanese);
    const goal=ending&&state.goal?.ageMs>=3490?null:state.goal;
    let scoreNotice=state.ballOvertime?null:goal??zoneNotice;
    if(ending&&state.goal&&scoreNotice){
      const pattern=this.goalProfile.texts?.[japanese?'ja':'en']?.[state.goal.textKey];
      const scorer=this.liveState.players.find(p=>p.playerIndex===state.goal.playerIndex);
      if(typeof pattern==='string'&&scorer)scoreNotice={...scoreNotice,text:pattern.replaceAll('<name>',scorer.name)};
    }
    if(!frame.preview)this.gemNotices?.present(state.gemCountdown);
    const hasCorners=this.cornerScores?.states.has(frame.tick)===true;
    this.plan=state.scores&&!hasCorners?{recordingBinding:{gameMode:5},nativeOwnTeam:this.liveState.ownTeam,
      players:this.liveState.players,events:[],observedScoreBaselines:Object.fromEntries(
        Object.entries(state.scores).map(([id,score])=>[id,{score}]))}:null;
    super.render(timeMs,{frame,tick:frame.tick,preview:false,goal:scoreNotice});
    if(hasCorners)this.cornerScores.draw(this.ctx,frame,this.surface.clientWidth,this.surface.clientHeight,this.diagnostics.stage);
    if(this.killNoticeActive&&this.diagnostics.stage){
      // Score panel origins as BattleTopHUD.render places the left/right panels.
      const scale=this.diagnostics.stage.cssScale,width=this.surface.clientWidth,[bl,bt]=this.manifest.variants.blue.bounds,[rl,rt,rr]=this.manifest.variants.red.bounds;
      this.killNotice.draw(this.ctx,timeMs,{scale,ratio:Math.min(2,devicePixelRatio||1),preview:frame.preview===true,
        origins:{blue:{x:10-bl*scale,y:8-bt*scale},red:{x:width-(rr-rl)*scale-10-rl*scale,y:8-rt*scale}}});
    }
    if(!hasCorners || this.liveState.scene.gameMode!==3)this.sixModeHUD?.draw(this.ctx,{frame,gemCountdown:state.gemCountdown,suppressGemCountdown:Boolean(ending),knockoutResultCode:knockoutEnd?.resultCode??null,width:this.surface.clientWidth,height:this.surface.clientHeight,
      ratio:Math.min(2,devicePixelRatio||1),stage:this.diagnostics.stage});
    if(this.liveState.showdown)this.diagnostics.showdown=frame.preview?null:drawShowdownNotice(this,state.showdown,timeMs);
    if(this.liveState.scene.gameMode===5)this.diagnostics.ballOvertime=frame.preview?null:drawBallOvertime(this,state.ballOvertime);
    this.diagnostics.finalCountdown=frame.preview?null:this.drawFinalCountdown(state,
      Boolean(ending||knockoutEnd||scoreNotice||state.ballOvertime||state.gemCountdown?.active));
    // The 3D pass runs before this HUD pass; the terrain reads the board itself on its next setFrame
    // (a paused seek draws only once).
    const terrain=this.modelRenderer?.terrain;
    if(terrain&&state.scoreboard){
      terrain.scoreboardSource=next=>this.liveState?.scoreboardAt(next?.presentationTimeMs??next?.timeMs);
      terrain.setBallScoreboard?.(state.scoreboard);
    }
    if(this.diagnostics.knockoutEnd){
      const highlight=knockoutEnd?this.sixModeHUD?.diagnostics.knockout?.highlight:null;
      this.diagnostics.knockoutEnd.visible=Boolean(highlight);
      this.diagnostics.knockoutEnd.text=highlight?.text??null;
    }
    this.matchEnd?.draw(this,frame,cursorMs,scoreNotice,Boolean(state.ballOvertime));
    this.minimap?.update({preview:frame.preview===true});
  }
  // CombatHUD 0x8fdbb0..0x8fe0a0 (user 12/03 "残り15秒の半透明の数字が出てこない"): with fewer than 16 whole
  // seconds left (max(target - elapsed, 0), the clock's own count) and no score notice, overtime or result text in it,
  // ingame_countdown's timer shows the number: the field's own colour (semi-transparent), black outline 0x99, and
  // timer_container scaled by countdown_cont's pulse + .38 (0x8fe05c..0x8fe090). At 0 the game shows a result text
  // or nothing, never the number.
  drawFinalCountdown(state,blocked){
    const clock=state.clock,stage=this.diagnostics.stage;
    if(blocked||!this.clock.diagnostics.visible||!stage||!this.goalSource||!Number.isInteger(clock?.targetSeconds)||!Number.isInteger(clock?.elapsedSeconds))return null;
    const remaining=Math.max(clock.targetSeconds-clock.elapsedSeconds,0);
    if(remaining<1||remaining>15)return null;
    const pulse=this.clock.diagnostics.pulse,scale=(pulse?.remaining===remaining?pulse.scale:1)+.38;
    const s=stage.cssScale,g=nativeCountdownTextGeometry(this.goalSource,scale,[s,0,0,s,this.surface.clientWidth/2,0]);
    const ctx=this.ctx;
    ctx.save();ctx.transform(...g.matrix);
    this.text.draw(ctx,String(remaining),g.textX,g.textY,{fontSize:g.fontSize,rasterScale:nativeTextRasterScale(stage.pointSize),
      color:g.color,fillAlpha:g.fillAlpha,outline:true,outlineColor:'#000000',outlineAlpha:153/255});
    ctx.restore();
    return {remaining,scale,fillAlpha:g.fillAlpha,field:g.sourceTextId};
  }
  dispose(){this.releaseMinimap();this.gemNotices?.dispose();this.killNotice?.dispose();this.sixModeHUD?.dispose();super.dispose();}
}
