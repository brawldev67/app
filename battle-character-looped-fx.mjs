import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {liveAreaTeamContext} from './battle-live-area-plans.mjs';

// characters.csv LoopedEffect (70.820.1): an effect that runs on the character for as long as it exists, e.g.
// Tara's shadows (sparkle_trail_dark_minion = the magenta ground glow tara_minion_glow + dark sparkles).
// Source: libg 70.757, CharacterData+0x128 (loader 0xf0fa48..0xf0fa60, accessor 0xf0eef0).
// The effects are authored Loop=true and Follow Parent=true. Start at the first frame that has the character and
// stop when it is gone are viewer choices (the native spawn site 0x878418 is not traced further).
export const CHARACTER_LOOPED_EFFECTS=new Map([
  [16000145,'sparkle_trail_dark_minion'],[16000177,'sparkle_trail_dark_minion'],[16000197,'sparkle_trail_dark_minion'],
  [16000239,'twin_def_pet_indicator'],[16000243,'gen_trail_small'],[16000251,'sparkle_trail_dark_minion'],
  [16000254,'toy_angel_pet_glow'],[16000255,'toy_angel_pet_glow'],[16000256,'petwars_pet_glow'],[16000257,'petwars_pet_glow'],
  [16000276,'wasabipoweringame'],[16000318,'spike_def_key_gadget2_looping'],[16000374,'spike_def_key_gadget2_looping'],
  [16000395,'sparkle_trail_dark_minion'],[16000397,'sparkle_trail_dark_minion'],
  ...[431,432,433,434,435,436,437,438,439,440].map(n=>[16000000+n,'nano_ingredient_fx'])]);

// The character outline colour (view+0xb40 bytes 9..12, drawn by the impostor outline shader). 0x870c24..0x870c8c:
// a character with a LoopedEffect whose name contains "BlackHole" and whose type is not Hero (0) or 26 takes the
// constructor triplet +0x1e0 = (0.9, 0.1, 0.9) -> bytes 229,25,229 (magenta) instead of the ordinary black.
// Rows: BlackHolePet, BlackHolePet2, BlackHolePetGadget, MegaBossBlackHoleShieldPet, MegaBossBlackHoleExplodePet.
// The same block checks two cases first (0x870bc0, 0x870bf0): the ghost view (modifier 4, w22) takes (0.7, 1, 1) and
// the duplicate view (type Minion_Duplicate 18 / Minion_Percenter 22, w24) takes (0.9, 0.1, 0.9). Those views also get
// the ghost/duplicate body shader, so battle-npcs.mjs stores the bytes on the model root when it binds that shader
// (battle-duplicate-pets.mjs).
const BLACK_HOLE_OUTLINE=new Set([16000145,16000177,16000197,16000395,16000397]);
export function characterOutlineColorBytes(object,root=null){
  const bound=root?.userData?.nativeOutlineColorBytes;
  if(Array.isArray(bound))return bound;
  return object?.kind==='character'&&BLACK_HOLE_OUTLINE.has(object.resourceId)?[229,25,229,255]:null;
}

// Spawn pads (libg 0xc2e904, called from 0xc2d65c while the mode respawns, 1108914): every spawn tile gets the looping
// 'spawnpoint' effect (mode_hold_spawnBase + ring waves), blue for the viewing team and its Enemy Version otherwise.
// Modes with ModeHasSecondaryRespawnPoints (+0x334) use the ReSpawnPoint tiles '6'/'7', the others '1'/'2'
// ('1'/'6' = team 0). GunGame (39) marks only '1' tiles, in blue. Not handled (provisional): the 4-team colours
// (orange/yellow), Godzilla's '8'/'9', and the +0x31d/+0x54 parts of the respawn gate.
const NO_RESPAWN_VARIATIONS=new Set([6,20,24,34,35,42,43,50,67,71,72,75,83,84]);
const SECONDARY_RESPAWN_VARIATIONS=new Set([5,23,32,37,45,49,53,57,76,79,85]);
export function spawnPadTiles(map,gameMode){
  if(!Array.isArray(map?.rows)||!Number.isInteger(gameMode)||NO_RESPAWN_VARIATIONS.has(gameMode))return [];
  const codes=gameMode===39?{'1':0}:SECONDARY_RESPAWN_VARIATIONS.has(gameMode)?{'6':0,'7':1}:{'1':0,'2':1};
  const pads=[];
  map.rows.forEach((line,row)=>{for(let column=0;column<line.length;column++){
    const team=codes[line[column]];
    if(team!==undefined)pads.push({index:row*line.length+column,team,forceBlue:gameMode===39,
      position:{x:(column+.5)*300,y:(row+.5)*300,z:0}});
  }});
  return pads;
}

export class BattleCharacterLoopedFx{
  constructor(renderer,scene,capacity){
    this.renderer=renderer;this.scene=scene;this.capacity=capacity;
    this.instances=[];this.running=new Map();this.frameTimes=new Map();this.keys=new Set();this.loaded=new Map();
    this.queue=Promise.resolve();this.closed=false;
    this.diagnostics={status:'ready',events:0,active:0,unsupported:{}};
    renderer.diagnostics.characterLoopedFx=this.diagnostics;
    this.library=versionFxLibrary(scene.assetVersion);
    this.manifest={assetVersion:scene.assetVersion,exports:{},files:{},effectNameVariants:{},resources:{}};
    this.profile={effects:{},emitters:{}};this.binding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.adapter=new BattleCompiledEffects(renderer.scene,this.manifest,{enabled:true});this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);
    this.adapter.bank.base=this.library.baseURL;this.adapter.ready=true;this.adapter.frameTimes=this.frameTimes;
    this.diagnostics.render=this.adapter.diagnostics;
  }
  countFailure(message){this.diagnostics.unsupported[message]=(this.diagnostics.unsupported[message]??0)+1;}
  load(name){
    if(!this.loaded.has(name))this.loaded.set(name,this.binding.once('character-looped:'+name,async()=>{
      const closure=await this.library.effectClosure([name]);if(this.closed)return;
      this.binding.commit(closure);await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);
    }).then(()=>true,error=>{this.countFailure(name+': '+error.message);return false;}));
    return this.loaded.get(name);
  }
  append(frames){
    const batch=frames.filter(f=>f.complete!==false&&Number.isInteger(f.tick)&&Number.isFinite(f.timeMs));
    const names=new Set();
    for(const f of batch)for(const o of f.objects??[])if(o?.kind==='character'&&CHARACTER_LOOPED_EFFECTS.has(o.resourceId))names.add(CHARACTER_LOOPED_EFFECTS.get(o.resourceId));
    this.pads??=spawnPadTiles(this.renderer.map,this.scene.gameMode);
    if(this.pads.length)names.add('spawnpoint');
    const loads=[...names].map(name=>this.load(name));
    this.queue=this.queue.then(async()=>{
      await Promise.all(loads);if(this.closed)return;
      for(const f of batch)this.record(f);
      this.adapter.instances=this.instances;
    }).catch(e=>{if(!this.closed)this.countFailure(e.message);});
  }
  record(f){
    if(this.lastTick!=null&&f.tick<=this.lastTick)return;
    // A gap (seek or lost packets) ends every loop; the next frame starts them again.
    if(this.lastTick!=null&&f.tick!==this.lastTick+1)for(const entry of [...this.running.values()])this.remove(entry,f);
    this.lastTick=f.tick;this.frameTimes.set(f.tick,f.timeMs);
    const context=liveAreaTeamContext(f),present=new Set();
    for(const object of f.objects??[]){
      const name=object?.kind==='character'?CHARACTER_LOOPED_EFFECTS.get(object.resourceId):null;
      if(!name||!Number.isInteger(object.objectId)||!Number.isFinite(object.position?.x)||!Number.isFinite(object.position?.y))continue;
      const key=object.objectId+':'+object.resourceId;present.add(key);
      const observation={tick:f.tick,timeMs:f.timeMs,position:{x:object.position.x,y:object.position.y,z:object.position.z??0},controllerScale:1};
      const entry=this.running.get(key);
      if(entry){entry.event.observations.push(observation);if(entry.event.observations.length>2)entry.event.observations.shift();continue;}
      this.start(key,name,object,observation,f,context);
    }
    for(const pad of this.pads??[]){
      const key='pad:'+pad.index;present.add(key);
      if(this.running.has(key))continue;
      const team=pad.forceBlue?context?.viewTeam:pad.team;
      this.start(key,'spawnpoint',{objectId:-1-pad.index,resourceId:0,teamIndex:team},
        {tick:f.tick,timeMs:f.timeMs,position:{...pad.position},controllerScale:1},f,context,
        // Ground decals turned 180 with the flipped map like the tile models (0x848788) (provisional).
        this.renderer.cameraFlip===true?180:0);
    }
    for(const [key,entry]of this.running)if(!present.has(key))this.remove(entry,f);
    for(const entry of this.running.values())entry.instance.advanceTo(f.timeMs);
    for(const [key,entry]of this.running)if(entry.instance.finished)this.running.delete(key);
    this.diagnostics.active=this.running.size;
    this.prune();
  }
  start(key,name,object,observation,f,context,angle=0){
    const definition=this.profile.effects[name];if(!definition){this.countFailure(name+': not loaded');return;}
    const viewTeam=context?.viewTeam,blue=!(Number.isInteger(viewTeam)&&Number.isInteger(object.teamIndex)&&object.teamIndex!==viewTeam);
    const effectName=!blue&&definition['Enemy Version']?.name&&this.profile.effects[definition['Enemy Version'].name]?definition['Enemy Version'].name:name;
    const event={eventId:`character-looped:${this.scene.generation}:${object.objectId}:${f.tick}`,eventKind:'area-loop',
      liveLifecycle:'observed-area-until-removal',objectId:object.objectId,resourceId:object.resourceId,effectName,blue,
      firstTick:f.tick,startTimeMs:f.timeMs,initialCatchupMs:0,initialUpdateChunksMs:[],nativeInitialAngleDegrees:angle,
      initialParentAlpha:1,initialParentScale:1,defaultExtraScale:1,bonusScale:1,sourceSkinScaleApplied:false,
      forceFollowParent:false,effectiveLoop:true,removalTimeMs:null,observations:[observation]};
    try{
      const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{incremental:true});
      if(!instance.spriteKeys.every(spriteKey=>this.keys.has(spriteKey))){this.countFailure(effectName+': sprites unavailable');return;}
      this.running.set(key,{event,instance});this.instances.push(instance);this.diagnostics.events++;
    }catch(e){this.countFailure(effectName+': '+e.message);}
  }
  remove(entry,f){
    if(!entry.instance.finished)try{entry.instance.advanceTo(f.timeMs);}catch{}
    entry.event.removalTimeMs=f.timeMs;entry.event.parentRelease={visibleAfterRelease:false};entry.instance.finished=true;
    for(const [key,value]of this.running)if(value===entry)this.running.delete(key);
  }
  prune(){
    while(this.frameTimes.size>this.capacity)this.frameTimes.delete(this.frameTimes.keys().next().value);
    const oldest=this.frameTimes.values().next().value;
    this.instances=this.instances.filter(i=>!i.finished||i.event.startTimeMs+i.liveReceivedThroughMs>=oldest);
    // Loops live for minutes; keep only the samples the retained frames can still show.
    for(const instance of this.instances){let cut=0;while(cut+1<instance.samples.length&&instance.event.startTimeMs+instance.samples[cut+1].timeMs<oldest)cut++;
      if(cut)instance.samples.splice(0,cut);}
  }
  setFrame(frame,context){this.adapter.setFrame(frame,context);}
  dispose(){this.closed=true;this.adapter?.dispose();this.running.clear();this.instances=[];this.frameTimes.clear();}
}
