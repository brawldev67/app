export const LIVE_BATTLE_MUSIC_BASE='/live-intro-audio/music/';
const INTRO_END_SECONDS=553/60;
// libg 0x8fcfdc..0x8fcfec: the tied overtime second switches the battle music to MusicData
// '30_sec_panic' (0xf3c388..0xf3c3b4, getter 0xf3d980) right after the Overtime jingle.
export const OVERTIME_MUSIC='30_sec_panic';

export function selectBattleMusic(bank,scene){
  const unavailable=reason=>({available:false,reason});
  if(!bank||scene?.assetVersion!==bank.assetVersion)return unavailable('music-version-unavailable');
  const mode=bank.modeOverrides?.[String(scene.gameMode)];if(!mode)return unavailable('music-mode-unavailable');
  const theme=scene.map?.theme;
  if(!mode.music&&(typeof theme!=='string'||!Object.hasOwn(bank.themeMusic??{},theme)))return unavailable('music-theme-unavailable');
  const requested=mode.music||bank.themeMusic[theme];if(!requested)return unavailable('source-music-empty');
  let name=requested;const visited=new Set(),fallbacks=[];
  while(name){
    if(visited.has(name))return unavailable('music-fallback-cycle');visited.add(name);
    const group=bank.music?.[name];if(!group)return unavailable('music-source-not-prepared');
    if(group.disabled){if(!group.fallbackMusic)return unavailable('music-source-disabled');fallbacks.push(name);name=group.fallbackMusic;continue;}
    const variants=group.variants?.filter(row=>row.file&&bank.files?.[row.file]&&Number.isFinite(row.volumePercent)&&row.volumePercent>=0);
    if(!variants?.length)return unavailable('music-source-files-unavailable');
    return {available:true,name,requested,source:mode.music?'ModeData.BattleMusicOverride':'LocationTheme.Music',theme,fallbacks,variants};
  }
  return unavailable('source-music-empty');
}

// One independent channel sharing only the existing audio context/master.
// Scene/intro state is explicit; no voice, player or unknown music is guessed.
export class LiveBattleMusic{
  constructor({getAudio,base=LIVE_BATTLE_MUSIC_BASE}={}){
    if(typeof getAudio!=='function')throw new TypeError('getAudio callback required');
    this.getAudio=getAudio;this.base=new URL(base,globalThis.location?.href??'http://localhost/').href;
    this.buffers=new Map();this.tasks=new Map();this.history=new Map();this.token=0;this.active=false;this.voice=null;
    this.offsets={};this.finished=new Set();
    this.diagnostics={status:'unprepared',played:0,errors:[],variantPolicy:'per-scene round-robin reference; native RNG/history/PlayCount scheduling not recovered',
      timing:'supplied intro clock inactive/end or mid-match join; native HUD gate timing not independently recovered'};
  }
  async prepare(scene){
    this.reset();const token=this.token;this.scene=scene;this.active=true;
    try{
      const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Music bank HTTP '+response.status);
      const bank=await response.json();if(token!==this.token)return false;
      if(bank.format!=='bsinfo-live-battle-music'||bank.version!==1)throw Error('Unsupported music bank');this.bank=bank;
      this.selection=selectBattleMusic(bank,scene);
      if(!this.selection.available){this.diagnostics.status='unavailable';this.diagnostics.reason=this.selection.reason;return false;}
      const next=((this.history.get(this.selection.name)??-1)+1)%this.selection.variants.length;
      this.variantIndex=next;this.variant=this.selection.variants[next];
      Object.assign(this.diagnostics,{status:'ready',music:this.selection.name,selectionSource:this.selection.source,theme:this.selection.theme,
        fallbackPath:this.selection.fallbacks,sourceVariantIndex:this.variant.sourceIndex,preparedVariants:this.selection.variants.length,
        backgroundFile:this.variant.backgroundFile,sourcePlayCount:this.variant.playCount,loop:this.variant.loop});
      // Only Ball-style scenes that can reach overtime fetch the panic track.
      const panic=scene.modeData?.field_32c===true?bank.music?.[OVERTIME_MUSIC]:null;
      this.panicVariant=panic&&!panic.disabled?panic.variants?.find(row=>row.file&&bank.files?.[row.file]
        &&Number.isFinite(row.volumePercent)&&row.volumePercent>=0)??null:null;
      this.diagnostics.overtimeMusic=this.panicVariant?OVERTIME_MUSIC:null;
      this.enable().catch(error=>this.error(error));return true;
    }catch(error){this.error(error);this.diagnostics.status='unavailable';return false;}
  }
  error(error){this.diagnostics.errors.push({message:error.message});if(this.diagnostics.errors.length>12)this.diagnostics.errors.shift();}
  async bytes(file){
    if(typeof file!=='string'||file.includes('..')||file.startsWith('/')||!this.bank?.files?.[file])throw Error('Unlisted music asset');
    const response=await fetch(new URL(file,this.base));if(!response.ok)throw Error('Music asset HTTP '+response.status);return response.arrayBuffer();
  }
  async enable(){
    const context=this.getAudio()?.context,token=this.token;
    if(!this.active||!this.variant||context?.state!=='running')return false;
    const [main]=await Promise.all([this.variant,this.panicVariant].filter(Boolean).map(variant=>this.decode(context,variant,token)));
    return token===this.token&&main;
  }
  async decode(context,variant,token){
    if(!this.tasks.has(variant.file))this.tasks.set(variant.file,(async()=>{
      let buffer,format='ogg';try{buffer=await context.decodeAudioData(await this.bytes(variant.file));}
      catch(error){if(!variant.fallbackFile)throw error;buffer=await context.decodeAudioData(await this.bytes(variant.fallbackFile));format='aac';}
      // Battle and overtime tracks of the current scene stay decoded together.
      this.buffers.set(variant.file,buffer);while(this.buffers.size>2){const key=this.buffers.keys().next().value;this.buffers.delete(key);this.tasks.delete(key);}
      if(token===this.token&&variant===this.variant)this.diagnostics.format=format;return buffer;
    })().catch(error=>{this.error(error);return null;}));
    return Boolean(await this.tasks.get(variant.file));
  }
  _stop(reason,retainOffset=true){
    const voice=this.voice;this.voice=null;
    if(voice){
      if(retainOffset){const age=Math.max(0,voice.context.currentTime-voice.startedAt);this.offsets[voice.track]=voice.buffer.duration>0?(voice.offset+age)%voice.buffer.duration:0;}
      try{voice.source.stop();}catch{}try{voice.source.disconnect();voice.gain.disconnect();}catch{}
    }
    this.diagnostics.phase=reason;
  }
  update({scene=this.scene,frame,introSeconds,playing=true,ended=false,overtime=false}={}){
    if(ended){this.stop('ended');return this.diagnostics;}
    if(!this.active||scene!==this.scene||!this.selection?.available)return this.diagnostics;
    const audio=this.getAudio(),context=audio?.context;
    if(!playing||audio?.enabled===false){this._stop('paused-or-muted');return this.diagnostics;}
    if(!Number.isInteger(frame?.tick))return this.diagnostics;
    const introActive=!scene.introBypass&&Number.isFinite(introSeconds)&&introSeconds>=0&&introSeconds<INTRO_END_SECONDS;
    if(introActive){this.seenIntro=true;this._stop('intro-active');return this.diagnostics;}
    const allowed=scene.introBypass===true||Number.isFinite(introSeconds)&&introSeconds>=INTRO_END_SECONDS
      ||introSeconds==null&&(this.seenIntro||frame.tick*50-55>=INTRO_END_SECONDS*1000);
    if(!allowed){this._stop('waiting-intro');return this.diagnostics;}
    // Seeking back before overtime returns to the battle track at its retained offset.
    const track=overtime===true&&this.panicVariant?'overtime':'battle',variant=track==='overtime'?this.panicVariant:this.variant;
    if(this.voice&&this.voice.track!==track)this._stop('track-change');
    if(this.voice||this.finished.has(track)||context?.state!=='running'||!audio.master)return this.diagnostics;
    const buffer=this.buffers.get(variant.file);
    if(!buffer){this.enable().catch(error=>this.error(error));return this.diagnostics;}
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.loop=variant.loop;
    gain.gain.value=variant.volumePercent/100;source.connect(gain);gain.connect(audio.master);
    const offset=buffer.duration>0?(this.offsets[track]??0)%buffer.duration:0,voice={source,gain,context,buffer,offset,startedAt:context.currentTime,track};this.voice=voice;
    source.onended=()=>{if(this.voice===voice){this.voice=null;this.finished.add(track);}try{source.disconnect();gain.disconnect();}catch{}};
    source.start(0,offset);if(track==='battle')this.history.set(this.selection.name,this.variantIndex);
    this.diagnostics.played++;this.diagnostics.phase='playing';this.diagnostics.track=track;
    return this.diagnostics;
  }
  stop(reason='stopped'){this.active=false;this._stop(reason,false);}
  // Stats screen loop by result (libg 0x9bb088..0x9bb0e8: Win_loop / Lose_loop / Draw_loop), independent of the battle track.
  async playResultLoop(name){
    this.stopResultLoop();const serial=this.resultSerial=(this.resultSerial??0)+1;
    try{
      if(!this.bank){const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Music bank HTTP '+response.status);
        const bank=await response.json();if(bank.format!=='bsinfo-live-battle-music'||bank.version!==1)throw Error('Unsupported music bank');this.bank??=bank;}
      const group=this.bank.music?.[name],variant=group&&!group.disabled?group.variants?.find(row=>row.file&&this.bank.files?.[row.file]
        &&Number.isFinite(row.volumePercent)&&row.volumePercent>=0):null;
      const audio=this.getAudio(),context=audio?.context;
      if(!variant||context?.state!=='running'||!audio.master){this.diagnostics.result={music:name,status:variant?'audio-not-running':'not-prepared'};return false;}
      if(!await this.decode(context,variant,this.token)||serial!==this.resultSerial)return false;
      const buffer=this.buffers.get(variant.file);if(!buffer)return false;
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.loop=variant.loop;
      gain.gain.value=variant.volumePercent/100;source.connect(gain);gain.connect(audio.master);source.start();
      this.resultVoice={source,gain};this.diagnostics.result={music:name,status:'playing'};return true;
    }catch(error){this.error(error);return false;}
  }
  stopResultLoop(){
    this.resultSerial=(this.resultSerial??0)+1;const voice=this.resultVoice;this.resultVoice=null;
    if(voice){try{voice.source.stop();}catch{}try{voice.source.disconnect();voice.gain.disconnect();}catch{}if(this.diagnostics.result)this.diagnostics.result.status='stopped';}
  }
  reset(){this.stopResultLoop();this.token++;this.active=false;this._stop('inactive',false);this.scene=null;this.selection=null;this.variant=null;this.panicVariant=null;this.offsets={};this.finished=new Set();this.seenIntro=false;}
  dispose(){this.reset();this.buffers.clear();this.tasks.clear();this.diagnostics.status='disposed';}
}
