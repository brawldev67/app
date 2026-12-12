import {sha256Hex} from './battle-digest.mjs';
import {studioInstrumentMix,studioCueMatchesSource} from './battle-studio-audio.mjs';
import {Vector3} from '/assets/vendor/three/build/three.module.js';

const digest=async bytes=>await sha256Hex(bytes);
const number=(value,fallback)=>value===''||value==null?fallback:Number.isFinite(Number(value))?Number(value):fallback;
const sameRecording=(binding,timeline)=>binding&&binding.sourceSha256===timeline.source?.recordingSha256&&binding.mapId===timeline.mapId&&binding.gameMode===timeline.gameMode;
const positionOf=event=>event.initialLogicPosition??event.observations?.[0]?.position??
  (Array.isArray(event.logicPosition)?Object.fromEntries(['x','y','z'].map((key,index)=>[key,event.logicPosition[index]])):null);

export class BattleAudio {
  constructor({base='/audio/',volume=.55}={}) {
    this.base=base;this.volume=volume;this.enabled=true;this.context=null;this.master=null;this.buffers=new Map();this.additionalAssets=new Map();
    this.cues=[];this.goals=[];this.cursor=0;this.lastTime=null;this.voices=new Set();this.lastPlayed=new Map();this.point=new Vector3();
    this.diagnostics={status:'loading',played:0,skippedOffscreen:0,skippedCatchup:0,errors:[],sourceAudio:true,
      mixing:'legacy source range midpoints; Studio instrument reference draw .5; original event mix/RNG not recovered',spatialPanning:false,unresolvedStudioMix:0};
    this.ready=this.load();
  }
  async load(){
    const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Audio bank unavailable');
    this.manifest=await response.json();
    const tasks=[this.json(this.manifest.profileFile),this.json(this.manifest.goalCuePlanFile),
      this.json(this.manifest.mortisAudioProfileFile),this.json(this.manifest.mortisCuePlanFile)];
    [this.profile,this.goalPlan,this.mortisProfile,this.mortisPlan]=await Promise.all(tasks);
    if(this.manifest.deathAudioProfileFile&&this.manifest.deathCuePlanFile)
      [this.deathProfile,this.deathPlan]=await Promise.all([this.json(this.manifest.deathAudioProfileFile),this.json(this.manifest.deathCuePlanFile)]);
    this.sounds={...this.profile.sounds,...this.mortisProfile.sounds,...this.deathProfile?.sounds};
    this.diagnostics.status='ready';this.diagnostics.sourceSoundCount=Object.keys(this.sounds).length;
    return this;
  }
  async bytes(file){
    const additional=this.additionalAssets.get(file),identity=additional?.identity??this.manifest.files[file];if(!identity||!file||file.includes('..')||file.startsWith('/'))throw Error('Unlisted audio asset');
    const response=await fetch(additional?.url??this.base+file);if(!response.ok)throw Error('Audio asset unavailable');
    const bytes=await response.arrayBuffer();if(await digest(bytes)!==(typeof identity==='string'?identity:identity.sha256))throw Error('Audio asset hash mismatch');
    return bytes;
  }
  async json(file){return JSON.parse(new TextDecoder().decode(await this.bytes(file)));}
  async enable(){
    await this.ready;
    if(!this.context){
      this.context=new (window.AudioContext??window.webkitAudioContext)();
      this.master=this.context.createGain();this.master.gain.value=this.enabled?this.volume:0;this.master.connect(this.context.destination);
    }
    // Called from the play/sound button's user gesture.
    await this.context.resume();
    if(this.context.state!=='running')return false;
    if(!this.decoding)this.decoding=Promise.all([...new Set(Object.values(this.sounds).flatMap(sound=>sound.files.map(file=>file.file)))].map(async file=>{
      if(this.buffers.has(file))return;
      const buffer=await this.context.decodeAudioData(await this.bytes(file));this.buffers.set(file,buffer);
    }));
    await this.decoding;this.diagnostics.decodedSounds=this.buffers.size;return true;
  }
  setEnabled(enabled){this.enabled=!!enabled;if(this.master)this.master.gain.value=this.enabled?this.volume:0;if(!this.enabled)this.stopVoices();}
  setVolume(volume){this.volume=Math.max(0,Math.min(1,Number(volume)||0));if(this.master)this.master.gain.value=this.enabled?this.volume:0;}
  prepareTimeline(timeline,sourceEvents=[],sprayEffects){
    this.stopVoices();this.cues=[];this.goals=[];this.lastPlayed.clear();this.diagnostics.skippedCatchup=0;
    const components={...this.profile.effectSoundComponents,...this.mortisProfile.effectSoundComponents,...this.deathProfile?.effectSoundComponents};
    const events=[...sourceEvents];
    if(sameRecording(this.mortisPlan.recordingBinding,timeline))events.push(...this.mortisPlan.events.map(event=>({...event,startTimeMs:event.timeMs,eventId:event.id})));
    if(sameRecording(this.deathPlan?.recordingBinding,timeline)){
      const timeByTick=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));
      for(const event of this.deathPlan.events){const startTimeMs=timeByTick.get(event.tick);if(Number.isFinite(startTimeMs))events.push({...event,startTimeMs,eventId:event.id});}
    }
    const ids=new Set();
    for(const event of events){
      for(const sound of components[event.effectName]??[]){
        const id=`${event.eventId}:sound:${sound.componentIndex}`;if(ids.has(id))continue;ids.add(id);
        // Native catch-up advances with SoundEnabled=false and consumes the
        // one-shot; never replay that component on joining or seeking.
        if(event.initialUpdateChunksMs?.length){this.diagnostics.skippedCatchup++;continue;}
        if((sound.isStudioSound&&!sound.studioEvent)||!this.sounds[sound.soundName])continue;
        this.cues.push({id,timeMs:event.startTimeMs+sound.delayMs,soundName:sound.soundName,position:positionOf(event),global:false,
          ...(sound.isStudioSound?{effectName:event.sourceEffectName??event.effectName,componentIndex:sound.componentIndex}:{})});
      }
    }
    if(sprayEffects?.bound&&sprayEffects.diagnostics.binding==='source-bound'){
      const profile=sprayEffects.audioProfile;
      if(profile.soundName!=='Spray_Activate'||sprayEffects.base!=='/spray-fx-ui/')throw Error('Explicit Spray audio source required');
      for(const file of profile.files){
        const identity=sprayEffects.manifest.files[file.file];
        if(!identity||identity.sha256!==file.sha256||identity.bytes!==file.bytes)throw Error('Spray audio bank binding differs');
        if(!this.additionalAssets.has(file.file)){this.additionalAssets.set(file.file,{identity,url:sprayEffects.base+file.file});this.decoding=null;}
      }
      this.sounds[profile.soundName]={rows:profile.sourceRows,files:profile.files};
      for(const cue of sprayEffects.soundCues){if(ids.has(cue.id))continue;ids.add(cue.id);
        if(cue.nativeW2!==0xffffffff||cue.nativeW3!==0xffffffff)throw Error('Spray sound coordinate convention changed');
        this.cues.push({id:cue.id,timeMs:cue.startTimeMs,soundName:cue.soundName,global:true});
      }
      this.diagnostics.sprayCues=sprayEffects.soundCues.length;
    }else this.diagnostics.sprayCues=0;
    if(sameRecording(this.goalPlan.recordingBinding,timeline)){
      this.goals=this.goalPlan.events.map(event=>({...event,name:timeline.roster.find(row=>row.playerIndex===event.playerIndex)?.name??event.name}));
      for(const goal of this.goals)for(const [role,soundName]of [['sfx',goal.sfxSoundName],['voice',goal.voiceSoundName]])
        if(soundName&&this.sounds[soundName])this.cues.push({id:goal.id+':'+role,timeMs:goal.timeMs,soundName,global:true});
    }
    this.cues.sort((a,b)=>a.timeMs-b.timeMs||a.id.localeCompare(b.id));
    this.diagnostics.cues=this.cues.length;this.diagnostics.goals=this.goals.length;this.diagnostics.sourceSoundCount=Object.keys(this.sounds).length;this.reset(0);
  }
  // Extra global cues with their own verified bank (battle-intro sounds). Call after prepareTimeline.
  addGlobalCues(cues,bank,base){
    // Only the sounds this match's cues play (the bank holds every prepared skin's voice).
    for(const name of new Set(cues.map(cue=>cue.soundName))){
      const spec=bank.sounds[name];
      if(this.sounds[name]||!spec)continue;
      for(const file of spec.files){
        const identity=bank.files[file.file];
        if(!identity||identity.sha256!==file.sha256||identity.bytes!==file.bytes)throw Error('Intro audio bank binding differs');
        if(!this.additionalAssets.has(file.file)){this.additionalAssets.set(file.file,{identity,url:base+file.file});this.decoding=null;}
      }
      this.sounds[name]={rows:spec.rows,files:spec.files};
    }
    for(const cue of cues)if(this.sounds[cue.soundName]&&!this.cues.some(row=>row.id===cue.id))this.cues.push(cue);
    this.cues.sort((a,b)=>a.timeMs-b.timeMs||a.id.localeCompare(b.id));
    this.diagnostics.cues=this.cues.length;this.diagnostics.introCues=cues.length;this.reset(this.lastTime??0);
  }
  reset(timeMs){
    this.stopVoices();this.lastPlayed.clear();this.lastTime=timeMs;this.cursor=0;
    while(this.cursor<this.cues.length&&this.cues[this.cursor].timeMs<=timeMs)this.cursor++;
  }
  visible(cue,renderer){
    if(cue.global)return true;
    if(!cue.position||!renderer?.camera||!renderer.map)return false;
    const map=renderer.map,units=map.unitsPerTile;
    const y=renderer.mapYDirection==='row-up'?map.height-cue.position.y/units:cue.position.y/units;
    this.point.set(cue.position.x/units-map.width/2,(cue.position.z??0)*.6/units,y-map.height/2).project(renderer.camera);
    return this.point.z>=-1&&this.point.z<=1&&Math.abs(this.point.x)<=1&&Math.abs(this.point.y)<=1;
  }
  update(timeMs,{playing,ended=false,renderer}={}){
    if(this.lastTime===null||timeMs<this.lastTime){this.reset(timeMs);return;}
    const previous=this.lastTime;this.lastTime=timeMs;
    if(!playing&&!ended){this.stopVoices({result:this.atResult});while(this.cursor<this.cues.length&&this.cues[this.cursor].timeMs<=timeMs)this.cursor++;return;}
    if(playing)this.atResult=false;
    while(this.cursor<this.cues.length&&this.cues[this.cursor].timeMs<=timeMs){
      const cue=this.cues[this.cursor++];
      // Dropped render time must not produce a burst of old audio.
      if(!this.enabled||this.context?.state!=='running'||cue.timeMs<=previous||timeMs-cue.timeMs>300)continue;
      const row=this.sounds[cue.soundName]?.rows?.[0];
      if(!cue.global&&row?.PlayOutsideOfView?.toLowerCase()!=='true'&&!this.visible(cue,renderer)){
        this.diagnostics.skippedOffscreen++;continue;
      }
      this.playCue(cue);
    }
  }
  playCue(cue){
    // cue.fileIndex: a pin's SfxIndex selects one file of its sound row group.
    const spec=this.sounds[cue.soundName],row=spec?.rows?.[0],file=(spec?.files?.[cue.fileIndex??0]??spec?.files?.[0])?.file,buffer=this.buffers.get(file);
    if(!buffer||!row)return;
    const studioMix=studioInstrumentMix(cue.soundName,spec);
    if(studioMix===null||(studioMix&&!studioCueMatchesSource(cue,studioMix))){this.diagnostics.unresolvedStudioMix++;return;}
    const repeat=number(row.MaxRepeatMs,0),last=this.lastPlayed.get(cue.soundName);
    if(last!=null&&cue.timeMs-last<repeat)return;
    const maximum=number(row.MaximumByType,0);
    if(maximum>0&&[...this.voices].filter(voice=>voice.soundName===cue.soundName).length>=maximum)return;
    if(this.voices.size>=48)return;
    const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=buffer;
    gain.gain.value=studioMix?.gain??(number(row.MinVolume,100)+number(row.MaxVolume,100))/200;
    source.playbackRate.value=studioMix?.playbackRate??(number(row.MinPitch,100)+number(row.MaxPitch,100))/200;
    if(studioMix)this.diagnostics.studioInstrumentMix=studioMix;
    source.connect(gain);gain.connect(this.master);
    const voice={source,gain,soundName:cue.soundName,finishOnResult:cue.finishOnResult===true};this.voices.add(voice);
    source.onended=()=>{this.voices.delete(voice);source.disconnect();gain.disconnect();};
    source.start(0,Math.max(0,cue.offsetMs??0)/1000);this.lastPlayed.set(cue.soundName,cue.timeMs);this.diagnostics.played++;
  }
  stopVoices({result=false}={}){
    this.atResult=result;
    for(const voice of this.voices){
      if(result&&voice.finishOnResult)continue;
      this.voices.delete(voice);
      try{voice.source.stop();}catch{}
      voice.source.disconnect();voice.gain.disconnect();
    }
  }
  announcement(timeMs){
    const goal=this.goals.findLast(event=>event.timeMs<=timeMs);if(!goal)return null;
    const end=goal.roundResumeTimeMs??goal.timeMs+4000;
    if(timeMs>=end)return null;
    const template=this.profile.texts.ja[goal.textKey]??this.profile.texts.en[goal.textKey];
    return {text:template.replaceAll('<name>','\u2068'+goal.name+'\u2069').replaceAll('\\n','\n'),ageMs:timeMs-goal.timeMs,team:goal.team,matchOver:goal.matchOver};
  }
  dispose(){this.stopVoices();this.context?.close();this.buffers.clear();}
}
