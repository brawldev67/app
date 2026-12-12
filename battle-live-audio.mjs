import {BattleAudio} from './battle-audio.mjs';
import {LiveAudioPlan,ballRoundReset} from './battle-live-audio-plan.mjs';
import {LiveActionAudio} from './battle-live-action-audio.mjs';
import {LiveModeAudio} from './battle-live-mode-audio.mjs';
import {LiveCarryCollect} from './battle-live-carry-collect.mjs';
import {SPRAY_ACTIVATE_SOUND} from './battle-live-spray-fx.mjs';
import {hasHeistSafeDeathSource,heistSafeExplosion} from './battle-live-death-plans.mjs';
import {LiveKillAudio,MATCH_END_JINGLES,RESULT_CHEERS,matchEndJingle} from './battle-result-audio.mjs';

// Between-rounds screen sounds (libg 0x9d637c, battle-rounds-screen.mjs). Brawl_Badgeflyhit_Result is not in the
// live bank; its file (sounds.csv: sfx/brawl_badgeflyhit_result_01.ogg, volume 85, pitch 100) is served with the screen.
export const ROUNDS_BADGE_SOUND={name:'Brawl_Badgeflyhit_Result',base:new URL('./replay-hud/rounds/',import.meta.url).href,
  rows:[{Name:'Brawl_Badgeflyhit_Result',FileNames:'sfx/brawl_badgeflyhit_result_01.ogg',MinVolume:'85',MaxVolume:'85',MinPitch:'100',MaxPitch:'100',
    Priority:'1',MaximumByType:'3',MaxRepeatMs:'',Loop:'',PlayOutsideOfView:''}],
  files:[{file:'ogg/brawl_badgeflyhit_result_01-73f48afb5ee52832.ogg',bytes:10095,
    sha256:'73f48afb5ee52832e1ec2f3e5c2f5278bebdac96402dae226a526387e363c9f7'}]};
const ROUNDS_SCREEN_SOUNDS=['ui_battle_end_victory','ui_battle_end_defeat','ui_battle_end_draw',ROUNDS_BADGE_SOUND.name];

export class BattleLiveAudio extends BattleAudio {
  constructor(){super({base:'/live-audio/'});this.decodeTasks=new Map();this.globalCues=new Map();this.diagnostics.plan='current generation; no recorded cue plans';}
  async load(){
    const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Live audio bank HTTP '+response.status);
    this.manifest=await response.json();if(this.manifest.format!=='bsinfo-live-audio-bank')throw Error('Unknown live audio bank');
    this.profile=await this.json(this.manifest.profileFile);this.sounds=this.profile.sounds;
    this.diagnostics.status='ready';this.diagnostics.sourceSoundCount=Object.keys(this.sounds).length;return this;
  }
  async prepareLive(scene){
    await this.ready;if(scene.assetVersion!==this.profile.assetVersion)throw Error('Live audio asset version differs');
    this.stopVoices();this.plan=new LiveAudioPlan(this.profile);this.actions=new LiveActionAudio(scene.generation);this.modeAudio=new LiveModeAudio(scene.generation,scene,this.profile.roundModes,this.profile.overtime);this.kills=new LiveKillAudio(scene);this.carryCollect=new LiveCarryCollect(scene.generation);this.globalCues.clear();this.cues=[];this.cursor=0;this.lastTime=null;
    this.preloadedSafeSounds=hasHeistSafeDeathSource(scene)?this.profile.effectSoundComponents[heistSafeExplosion]?.map(row=>row.soundName):undefined;
    // Both default Gray portal variants use this one bank sound at ready.
    const portalReady=scene.defaultAppearance===true&&scene.roster?.some(player=>player.brawlerId===16000064)
      ?this.profile.effectSoundComponents.gray_def_ulti_ready?.find(component=>!component.isStudioSound):null;
    this.portalReadySound=portalReady?this.sounds[portalReady.soundName]?.files?.[0]:undefined;
    if(this.enabled&&this.volume>0&&this.context?.state==='running'&&this.portalReadySound)void this.decode(this.portalReadySound);
    this.lastPlayed.clear();this.generation=scene.generation;this.diagnostics.live=this.plan.diagnostics;this.diagnostics.actions=this.actions.diagnostics;this.diagnostics.mode=this.modeAudio.diagnostics;this.diagnostics.kills=this.kills.diagnostics;this.diagnostics.carryCollect=this.carryCollect.diagnostics;this.diagnostics.matchEnd=null;
  }
  // "バトル終了" jingle at the match-over onset (battle-result-audio.mjs). It keeps playing into the stats screen.
  setMatchEnd(cue,resultCode){
    const soundName=matchEndJingle(resultCode);
    if(!cue||cue.generation!==this.generation||!Number.isFinite(cue.onsetMs)||!soundName||!this.sounds[soundName])return false;
    const id=`match-end:${cue.generation}`,previous=this.globalCues.get(id);
    if(previous?.timeMs===cue.onsetMs&&previous.soundName===soundName)return true;
    this.globalCues.set(id,{id,timeMs:cue.onsetMs,soundName,global:true,finishOnResult:true});
    this.diagnostics.matchEnd={soundName,timeMs:cue.onsetMs,resultCode};this.mergeLiveCues();return true;
  }
  async enable(){
    // Create/resume before awaiting network work so iPad's user gesture is used.
    if(!this.context){this.context=new (window.AudioContext??window.webkitAudioContext)();
      this.master=this.context.createGain();this.master.gain.value=this.enabled?this.volume:0;this.master.connect(this.context.destination);}
    const resumed=this.context.resume();await this.ready;await resumed;
    if(this.context.state!=='running')return false;
    await this.decodeCued();return true;
  }
  // The bank holds every library effect's sounds (over a thousand). Only the sounds of
  // cues still ahead are fetched and decoded; live cues arrive seconds before they play.
  decodeCued(){
    if(!this.context)return Promise.resolve();
    const files=new Map();
    const portal=this.enabled&&this.volume>0?this.portalReadySound:null;
    if(portal&&!this.buffers.has(portal.file))files.set(portal.file,portal);
    const slide=this.sounds.Stats_Screen_Slide?.files?.[0];
    if(slide&&!this.buffers.has(slide.file))files.set(slide.file,slide);
    const round=this.modeAudio?.roundMode;
    // Match-end jingles and stats screen cheers start as soon as the result is known.
    const prefetched=[...(this.preloadedSafeSounds??[]),...(round?[round.won,round.lost]:[]),
      ...(this.kills?[...MATCH_END_JINGLES,...Object.values(RESULT_CHEERS)]:[]),...(this.roundsScreenWanted?ROUNDS_SCREEN_SOUNDS:[])];
    for(const name of prefetched){
      const file=this.sounds[name]?.files?.[0];
      if(file&&!this.buffers.has(file.file))files.set(file.file,file);
    }
    for(let index=this.cursor;index<this.cues.length;index++){
      const group=this.sounds[this.cues[index].soundName]?.files,file=group?.[this.cues[index].fileIndex??0]??group?.[0];
      if(file&&!this.buffers.has(file.file))files.set(file.file,file);
    }
    return Promise.all([...files.values()].map(file=>this.decode(file))).then(()=>{this.diagnostics.decodedSounds=this.buffers.size;});
  }
  decode(file){
    if(!this.decodeTasks.has(file.file))this.decodeTasks.set(file.file,(async()=>{
      if(this.buffers.has(file.file))return;
      let buffer,format='ogg';
      try{buffer=await this.context.decodeAudioData(await this.bytes(file.file));}
      catch(error){if(!file.fallbackFile)throw error;buffer=await this.context.decodeAudioData(await this.bytes(file.fallbackFile));format='aac';}
      this.buffers.set(file.file,buffer);this.diagnostics.formats??={ogg:0,aac:0};this.diagnostics.formats[format]++;
    })().catch(error=>{this.diagnostics.errors.push({file:file.file,message:error.message});}));
    return this.decodeTasks.get(file.file);
  }
  addGlobalCues(cues,bank,base){
    // The parent also registers the supplied bank. Keep these cues outside the
    // incremental FX plan so registration works before or after its first append.
    super.addGlobalCues(cues,bank,base);
    for(const cue of cues)if(this.sounds[cue.soundName]&&!this.globalCues.has(cue.id))this.globalCues.set(cue.id,cue);
    this.mergeLiveCues();
  }
  mergeLiveCues(){
    const cues=new Map((this.plan?.cues??[]).map(cue=>[cue.id,cue]));
    for(const [id,cue]of this.globalCues)if(!cues.has(id))cues.set(id,cue);
    this.actions?.mergeInto(cues);
    this.modeAudio?.mergeInto(cues);
    this.kills?.mergeInto(cues);
    this.cues=[...cues.values()].sort((a,b)=>a.timeMs-b.timeMs||a.id.localeCompare(b.id));
    this.cursor=0;if(this.lastTime!==null)while(this.cursor<this.cues.length&&this.cues[this.cursor].timeMs<=this.lastTime)this.cursor++;
    this.diagnostics.cues=this.cues.length;void this.decodeCued();
  }
  // Pin sounds (emotes.csv SoundEffect/SfxIndex, profile.pinSounds), played unpositioned when the pin starts.
  addPinCues(events,minimumTimeMs=-Infinity){
    if(!events?.length)return;
    for(const event of events.splice(0)){
      const row=this.profile.pinSounds?.[event.emoteId];
      if(!row||!this.sounds[row.soundName]||this.globalCues.has(event.id)||event.timeMs<minimumTimeMs)continue;
      this.globalCues.set(event.id,{id:event.id,timeMs:event.timeMs,soundName:row.soundName,fileIndex:row.fileIndex??row.sfxIndex,global:true});
      this.diagnostics.pinCues=(this.diagnostics.pinCues??0)+1;
    }
  }
  appendLiveFrames(frames,renderer,hud,{minimumTimeMs,pins}={}){
    if(!this.plan||frames.some(frame=>frame.generation!==this.generation))return;
    const sources=[renderer.live?.projectilePlans?.effects?.adapter,renderer.live?.areaPlans?.compiled,renderer.live?.items?.effects,
      renderer.live?.deathEffects?.adapter,renderer.live?.shellyDash,renderer.live?.characterFx,
      renderer.healingEffects,renderer.hyperchargeEffects,renderer.attackUpEffects];
    // Gem pickup sound (collect_plasmoid) from the carried count, see battle-live-carry-collect.mjs.
    this.carryCollect?.append(frames);sources.push(this.carryCollect);
    const events=sources.flatMap(source=>source?.sourceEvents??[]);
    const goals=frames.map(frame=>hud?.liveState?.states.get(frame.tick)?.goal).filter(Boolean);
    const roundReset=(tick,timeMs)=>ballRoundReset(hud?.liveState?.states.get(tick)?.goal,tick,timeMs);
    this.plan.append(events,goals,{minimumTimeMs,roundReset});
    this.actions?.append(frames,{minimumTimeMs});
    this.kills?.append(frames,{deathEvents:renderer.live?.deathEffects?.adapter?.sourceEvents??[],minimumTimeMs,roundReset});
    this.modeAudio?.append(frames,tick=>hud?.liveState?.states.get(tick)?.gemCountdown,
      {minimumTimeMs,overtimeAt:tick=>hud?.liveState?.states.get(tick)?.ballOvertime,
        clockAt:hud?.clock?.bound?tick=>hud.liveState?.clocks.get(tick):null});
    this.addSprayCues(renderer.live?.items?.plans?.sprayCues);
    this.addPinCues(pins?.soundEvents,minimumTimeMs);
    this.mergeLiveCues();
  }
  // Spray_Activate (battle-live-spray-fx.mjs) is not in the live bank; its file is served from /spray-fx-ui/.
  addSprayCues(cues){
    if(!cues?.length)return;
    const spec=SPRAY_ACTIVATE_SOUND;
    if(!this.sounds[spec.name]){
      for(const file of spec.files)if(!this.additionalAssets.has(file.file))
        this.additionalAssets.set(file.file,{identity:{sha256:file.sha256,bytes:file.bytes},url:spec.base+file.file});
      this.sounds[spec.name]={rows:spec.rows,files:spec.files};
    }
    for(const cue of cues)if(!this.globalCues.has(cue.id))this.globalCues.set(cue.id,cue);
    this.diagnostics.sprayCues=cues.length;
  }
  playCue(cue){
    const event=cue.event;
    if(event?.removalTimeMs!=null&&cue.timeMs>=event.removalTimeMs
      &&(event.release?.removeInitial||event.parentRelease?.visibleAfterRelease===false))return;
    super.playCue(cue);
  }
  /** A UI sound (button taps) at once, not tied to the battle clock. */
  playUiSound(name){
    if(!this.enabled||this.context?.state!=='running'||!this.sounds?.[name])return;
    this.playCue({soundName:name,timeMs:this.context.currentTime*1000,global:true});
  }
  playResultSound(cue){
    if(!this.enabled||this.context?.state!=='running')return;
    this.playCue({soundName:cue.sound,timeMs:this.context.currentTime*1000,global:true,finishOnResult:true});
  }
  // Decodes the between-rounds screen sounds ahead of the screen (now if sound is running, else with decodeCued
  // when it starts).
  prepareRoundsScreen(){
    if(!this.sounds)return Promise.resolve();
    this.roundsScreenWanted=true;
    const spec=ROUNDS_BADGE_SOUND;
    if(!this.sounds[spec.name]){
      for(const file of spec.files)if(!this.additionalAssets.has(file.file))
        this.additionalAssets.set(file.file,{identity:{sha256:file.sha256,bytes:file.bytes},url:spec.base+file.file});
      this.sounds[spec.name]={rows:spec.rows,files:spec.files};
    }
    if(this.context?.state!=='running')return Promise.resolve();
    return Promise.all(ROUNDS_SCREEN_SOUNDS.map(name=>this.sounds[name]?.files?.[0]).filter(Boolean).map(file=>this.decode(file)));
  }
  // Played outside the battle voices: the next round's scene loads under the screen, and prepareLive / reset stop
  // every battle voice. A sound still decoding after 1.5 s is dropped rather than played late (the first decode
  // took 0.4 s on an idle page and longer while the next round loads).
  async playRoundsScreen(names){
    if(!this.enabled||this.context?.state!=='running')return;
    const asked=performance.now();
    await this.prepareRoundsScreen();
    if(performance.now()-asked>1500||!this.enabled||this.context?.state!=='running')return;
    this.screenVoices??=new Set();
    for(const name of names){
      const spec=this.sounds?.[name],row=spec?.rows?.[0],buffer=this.buffers.get(spec?.files?.[0]?.file);
      if(!row||!buffer)continue;
      const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=buffer;
      gain.gain.value=(Number(row.MinVolume||100)+Number(row.MaxVolume||100))/200;
      source.playbackRate.value=(Number(row.MinPitch||100)+Number(row.MaxPitch||100))/200;
      source.connect(gain);gain.connect(this.master);
      const voice={source,gain};this.screenVoices.add(voice);
      source.onended=()=>{this.screenVoices.delete(voice);source.disconnect();gain.disconnect();};
      source.start();
    }
    this.diagnostics.roundsScreen={names,at:Math.round(asked)};
  }
  stopRoundsScreen(){
    for(const voice of this.screenVoices??[]){try{voice.source.stop();}catch{}}
  }
}
