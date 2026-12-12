import {IntroCardAudioCues, INTRO_CARD_ASSET_VERSION} from './battle-intro-card-audio.mjs';
import {assetUrl} from './asset-runtime.mjs';

// Independent intro channel. The context/master belong to BattleLiveAudio;
// neither its FX cue plan nor Claude's intro/audio modules are modified here.
export const LIVE_INTRO_AUDIO_BASE=assetUrl('/live-intro-audio/');
export class LiveIntroAudio{
  constructor({getAudio,base=LIVE_INTRO_AUDIO_BASE}={}){
    if(typeof getAudio!=='function')throw new TypeError('getAudio callback required');
    this.getAudio=getAudio;this.base=new URL(base,globalThis.location?.href??'http://localhost/').href;
    this.buffers=new Map();this.voices=new Set();this.decodeTask=null;this.scene=null;this.latest=null;
    this.cardCues=new IntroCardAudioCues();
    this.diagnostics={status:'loading',played:0,stopped:0,skippedWindow:0,decodedSounds:0,errors:[],events:[],
      voice:'not-scheduled; no speaker inference',music:'not-connected',clock:'shared intro b8 clock; 60fps, final552 before cues'};
    this.reset();this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.errors.push({message:error.message});return null;});
  }
  async load(){
    const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Live intro bank HTTP '+response.status);
    const bank=await response.json();if(bank.format!=='bsinfo-live-intro-audio'||bank.version!==1||bank.fps!==60||bank.endFrame!==552)throw Error('Unsupported live intro source contract');
    this.bank=bank;this.diagnostics.status='ready';return this;
  }
  async prepare(scene){
    this.reset();this.scene=scene;await this.ready;
    if(!this.bank)return false;
    if(scene.assetVersion!==this.bank.assetVersion){this.diagnostics.status='unsupported-version';return false;}
    this.diagnostics.status='ready';
    if(this.getAudio()?.context?.state==='running')await this.enable();return this;
  }
  async bytes(file){
    if(typeof file!=='string'||file.includes('..')||file.startsWith('/')||!this.bank.files[file])throw Error('Unlisted intro audio asset');
    const response=await fetch(new URL(file,this.base));if(!response.ok)throw Error('Intro audio HTTP '+response.status);return response.arrayBuffer();
  }
  async enable(){
    await this.ready;if(!this.bank)return false;const audio=this.getAudio(),context=audio?.context;
    if(!context||context.state!=='running'||!audio.master)return false;
    this.decodeTask??=Promise.all(Object.entries(this.bank.sounds).map(async([name,sound])=>{
      if(this.buffers.has(name))return;
      try{
        let buffer,format='ogg';
        try{buffer=await context.decodeAudioData(await this.bytes(sound.file));}
        catch(error){if(!sound.fallbackFile)throw error;buffer=await context.decodeAudioData(await this.bytes(sound.fallbackFile));format='aac';}
        this.buffers.set(name,buffer);this.diagnostics.formats??={};this.diagnostics.formats[name]=format;
      }catch(error){this.diagnostics.errors.push({sound:name,message:error.message});}
    })).then(()=>{this.diagnostics.decodedSounds=this.buffers.size;return Object.keys(this.bank.sounds).every(name=>this.buffers.has(name));});
    return this.decodeTask;
  }
  play(name,frame,detail={}){
    const audio=this.getAudio(),context=audio?.context,buffer=this.buffers.get(name),sound=this.bank?.sounds[name];
    if(audio?.enabled!==true||context?.state!=='running'||!audio.master||!buffer||!sound)return false;
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;
    gain.gain.value=(sound.volumePercent[0]+sound.volumePercent[1])/200;
    source.playbackRate.value=(sound.pitchPercent[0]+sound.pitchPercent[1])/200;
    source.connect(gain);gain.connect(audio.master);
    const voice={source,gain,name,card:detail.card===true};this.voices.add(voice);
    source.onended=()=>{this.voices.delete(voice);try{source.disconnect();gain.disconnect();}catch{}};
    source.start();this.diagnostics.played++;
    this.diagnostics.events.push({sound:name,frame,generation:this.scene?.generation,gain:gain.gain.value,...detail});
    if(this.diagnostics.events.length>16)this.diagnostics.events.shift();return true;
  }
  stop(name){
    for(const voice of [...this.voices])if(!name||voice.name===name){
      this.voices.delete(voice);try{voice.source.stop();}catch{}try{voice.source.disconnect();voice.gain.disconnect();}catch{}
      this.diagnostics.stopped++;
    }
  }
  stopCards(){
    for(const name of new Set([...this.voices].filter(voice=>voice.card).map(voice=>voice.name)))this.stop(name);
  }
  updateCards(sample){
    const latest=this.latest,audio=this.getAudio();
    if(!latest||!sample||sample.seconds!==latest.introSeconds||latest.scene!==this.scene||
        !Number.isFinite(sample.seconds)||sample.seconds<0||sample.seconds>=552/60||this.scene?.introBypass){
      this.cardCues.reset();this.stopCards();return [];
    }
    const active=latest.playing===true&&!this.finished&&latest.frame?.preview!==true&&latest.frame?.complete!==false&&
      latest.frame?.generation===this.scene?.generation&&audio?.enabled===true&&audio.context?.state==='running'&&
      this.diagnostics.status==='ready'&&this.bank?.assetVersion===INTRO_CARD_ASSET_VERSION&&
      this.scene?.assetVersion===INTRO_CARD_ASSET_VERSION;
    if(!active)this.stopCards();
    const cues=this.cardCues.advance({scene:this.scene,sample,active});
    this.diagnostics.cardAudio.observedClips=sample.clips?.length??0;
    for(const cue of cues){
      if(!this.bank.sounds[cue.sound]||!this.buffers.has(cue.sound)){
        this.diagnostics.cardAudio.skippedMissing++;
        if(!this.diagnostics.cardAudio.missingSounds.includes(cue.sound))this.diagnostics.cardAudio.missingSounds.push(cue.sound);
        continue;
      }
      const now=audio.context.currentTime,previous=this.cardLastPlayed.get(cue.sound);
      if((cue.maxRepeatMs>0&&previous!==undefined&&(now-previous)*1000<cue.maxRepeatMs)||
          (cue.maximumByType>0&&[...this.voices].filter(voice=>voice.name===cue.sound).length>=cue.maximumByType)){
        this.diagnostics.cardAudio.suppressed++;continue;
      }
      if(this.play(cue.sound,cue.observedFrame,{card:true,instancePath:cue.instancePath,clip:cue.key,labelFrame:cue.frame,introSeconds:cue.seconds})){
        this.cardLastPlayed.set(cue.sound,now);this.diagnostics.cardAudio.played++;
      }
    }
    return cues;
  }
  reset(){
    this.cardCues?.reset();this.cardLastPlayed=new Map();
    this.diagnostics.cardAudio={observedClips:0,played:0,skippedMissing:0,missingSounds:[],suppressed:0,
      clock:'selected displayed card local clock; native player order/delay not claimed'};
    this.stop();this.started=false;this.brawlerDone=false;this.goDone=false;this.finished=false;this.lastSeconds=null;this.latest=null;
    this.diagnostics.phase='inactive';
  }
  update({scene=this.scene,frame,introSeconds,playing=true}={}){
    if(scene&&scene!==this.scene){this.reset();this.scene=scene;}
    this.latest={scene,frame,introSeconds,playing};
    if(!this.bank||this.diagnostics.status==='unsupported-version'||this.diagnostics.status==='disposed')return this.diagnostics;
    const header=frame?.hudState?.header?.field_28;
    this.diagnostics.voice=header===0?'spectator-header-zero: no VO':header==null?'speaker-unknown: no VO':'speaker-nonzero: VO not prepared by fixed bank';
    if(!playing||this.getAudio()?.enabled===false){this.stop();this.diagnostics.phase='paused-or-muted';return this.diagnostics;}
    if(scene?.introBypass||!Number.isFinite(introSeconds)||introSeconds<0){
      this.cardCues.reset();this.stopCards();this.stop('Brawl_intro');this.diagnostics.phase='inactive';if(this.lastSeconds!==null)this.finished=true;return this.diagnostics;
    }
    if(this.lastSeconds!==null&&introSeconds<this.lastSeconds-.02){this.reset();this.latest={scene,frame,introSeconds,playing};}
    this.lastSeconds=introSeconds;const current=Math.floor(introSeconds*60+1e-7);this.diagnostics.frame=current;
    // Native final-frame branch precedes both label gates. Never replay all
    // missed sounds when the first observation already reaches the end.
    if(current>=552){this.cardCues.reset();this.stopCards();this.stop('Brawl_intro');this.finished=true;this.diagnostics.phase='ended';return this.diagnostics;}
    if(this.finished)return this.diagnostics;
    if(this.getAudio()?.context?.state==='running'&&!this.decodeTask)this.enable().catch(error=>this.diagnostics.errors.push({message:error.message}));
    if(!this.started&&this.play('Brawl_intro',current))this.started=true;
    if(!this.brawlerDone&&current>=159&&current<=169&&this.play('Brawler_intro',current))this.brawlerDone=true;
    if(!this.brawlerDone&&current>169){this.brawlerDone=true;this.diagnostics.skippedWindow++;}
    if(current>=487){
      if(!this.goDone&&this.play('Slugfest_go',current))this.goDone=true;
      this.stop('Brawl_intro');this.diagnostics.phase='brawl';
    }else this.diagnostics.phase='intro';
    return this.diagnostics;
  }
  dispose(){this.reset();this.buffers.clear();this.scene=null;this.diagnostics.status='disposed';}
}
