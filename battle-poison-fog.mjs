import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';

// The closing poison gas (Knockout, Duels, Hunters, the Sudden Death modifier), drawn as the game draws it:
// poison_fog / poison_skull particles spawned on poisoned tiles. Source: libg 70.757.
//
// Poison depth (tiles from each edge) at a battle tick, 0x1108d18 (mode data +0x54 = variation):
//   +0x2fb set (Hunters, 83): max(0, tick - 440) / 20 / 5 on both axes (one tile per 5 s).
//   Knockout 20/35/43/50: y max(0, tick - 900), x max(0, tick - 1140); / 20 / 2 (one tile per 2 s).
//   Duels 24: y from tick 300, x from tick 540; / 20 / 2. Other variations: none (88 has its own path, not drawn).
//   GasSpeedPercent (+0x2fc) scales the ticks when >= 1 (empty for all of these).
// Sudden Death (event modifier 26) uses 0x1108df8 instead: (max(tick, 100) - 100) / 140, at most
//   (side - margin) / 2 with margin 10, or the whole height on a map taller than wide (y then stays clear).
// The tick is battle+0x190 when the mode has 2+ rounds else +0x4c. +0x190 is the round tick the HUD mode block
// carries as field_12f: it starts after the battle intro (tick 183 in ea134e57 round 1) and after each
// intermission, and holds during the intermission. Until 2026-11-28 the viewer counted from the first frame,
// which put round 1's gas about 9 s (4-5 tiles) ahead. +0x4c is the battle tick (frame.tick).
// A tile is poisoned when x < depthX or x > W-1-depthX or y < depthY or y > H-1-depthY (0x1108bd4, no centre).
//
// Spawning, 0xc43ec8 (update) / 0xc43f04: two timers advance with the frame time.
//   Every 0.8 s: every poisoned tile in the camera's tile range (+-2, clamped; here the whole map) whose row is
//     even and (x + y + c1) % 6 == 0, except the innermost poisoned ring, gets poison_fog at its centre, and
//     poison_skull there too when rand() % 3 == 0. c1 += 2.
//   Every 0.9 s: the innermost poisoned ring tiles with (x + y + c2) even get poison_fog. c2 += 1.
// The theme override (location_themes FogVFXExportName / SkullsVFXExportName) is only used by Stranger
// Things themes and is not applied. Timer phase (taken from the round's first frame), the whole-map range
// and the hash standing in for rand() are viewer choices.
const KNOCKOUT=new Set([20,35,43,50]);
const FOG='poison_fog',SKULL='poison_skull';
const FOG_MS=800,EDGE_MS=900,TILE=300;

export function poisonDepthRule(scene){
  const mode=scene?.gameMode;
  if(scene?.eventModifiers?.includes?.(26))return {suddenDeath:true};
  if(mode===83)return {start:[440,440],secondsPerTile:5};
  if(KNOCKOUT.has(mode))return {start:[1140,900],secondsPerTile:2};
  if(mode===24)return {start:[540,300],secondsPerTile:2};
  return null;
}

/** [x depth, y depth] in tiles at a round tick. */
export function poisonDepth(rule,tick,width,height){
  if(!rule||!Number.isInteger(tick))return [0,0];
  if(rule.suddenDeath){
    const steps=Math.floor(Math.floor((Math.max(tick,100)-100)/4)/35);
    const marginY=height>width?height:10;
    return [Math.min(steps,Math.trunc((width-10)/2)),Math.min(steps,Math.trunc((height-marginY)/2))];
  }
  return rule.start.map(start=>Math.floor(Math.floor(Math.max(0,tick-start)/20)/rule.secondsPerTile));
}

const poisoned=(x,y,[bx,by],w,h)=>x<bx||x>w-1-bx||y<by||y>h-1-by;
// The innermost poisoned ring next to the safe area (0xc443b8..0xc44448 / 0xc44620..0xc446b4).
function ring(x,y,[bx,by],w,h){
  const inY=y>=by&&y<=h-1-by,inX=x>=bx&&x<=w-1-bx;
  return (x===bx-1||x===w-bx)&&inY||(y===by-1||y===h-by)&&inX;
}
const hash=(a,b,c)=>{let h=Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b+0x632be5ab,0xc2b2ae35)^Math.imul(c+0x165667b1,0x27d4eb2f);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;return h>>>0;};

/** Spawns for one timer firing: [{name,x,y}] in tiles. */
export function poisonSpawns(kind,counter,depth,width,height,salt=0){
  const out=[];
  if(!(depth[0]>0||depth[1]>0))return out;
  for(let x=0;x<width;x++)for(let y=0;y<height;y++){
    if(!poisoned(x,y,depth,width,height))continue;
    const edge=ring(x,y,depth,width,height);
    if(kind==='fog'){
      if(y%2!==0||(x+y+counter)%6!==0||edge)continue;
      out.push({name:FOG,x,y});
      if(hash(x*64+y,counter,salt)%3===0)out.push({name:SKULL,x,y});
    }else if(edge&&(x+y+counter)%2===0)out.push({name:FOG,x,y});
  }
  return out;
}

export class BattlePoisonFog{
  constructor(renderer,scene,capacity){
    this.renderer=renderer;this.scene=scene;this.capacity=capacity;this.rule=poisonDepthRule(scene);
    this.instances=[];this.running=new Set();this.frameTimes=new Map();this.keys=new Set();this.queue=Promise.resolve();this.closed=false;
    this.diagnostics={status:this.rule?'loading':'mode-without-poison',spawned:0,depth:null,roundStartTick:null,unsupported:{}};
    renderer.diagnostics.poisonFog=this.diagnostics;
    if(!this.rule)return;
    this.library=versionFxLibrary(scene.assetVersion);this.manifest={assetVersion:scene.assetVersion,exports:{},files:{},effectNameVariants:{},resources:{}};
    this.profile={effects:{},emitters:{}};this.binding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.adapter=new BattleCompiledEffects(renderer.scene,this.manifest,{enabled:true});this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);
    this.adapter.bank.base=this.library.baseURL;this.adapter.ready=true;this.adapter.frameTimes=this.frameTimes;
    this.diagnostics.render=this.adapter.diagnostics;
    this.ready=this.binding.once('poison-fog',async()=>{
      const closure=await this.library.effectClosure([FOG,SKULL]);if(this.closed)return;
      this.binding.commit(closure);await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);
    }).then(()=>{this.diagnostics.status='ready';},error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;});
  }
  countFailure(message){this.diagnostics.unsupported[message]=(this.diagnostics.unsupported[message]??0)+1;}
  append(frames){
    if(!this.rule)return;
    const batch=frames.filter(f=>f.complete!==false&&Number.isInteger(f.tick)&&Number.isFinite(f.timeMs));
    this.queue=this.queue.then(async()=>{
      await this.ready;if(this.closed||this.diagnostics.status!=='ready')return;
      for(const f of batch)this.record(f);
      this.adapter.instances=this.instances;
    }).catch(e=>{if(!this.closed)this.countFailure(e.message);});
  }
  record(f){
    const map=this.renderer.map;if(!map?.width||!map?.height)return;
    if(this.lastTick!=null&&f.tick<=this.lastTick)return;
    this.frameTimes.set(f.tick,f.timeMs);
    const mode=f.hudState?.mode,intermission=mode?.family==='rounds'?mode.field_130===true:false;
    // A new round starts when the intermission ends (Knockout keeps one generation for all rounds).
    if(this.roundStartTick==null||this.intermission&&!intermission){
      this.roundStartTick=f.tick;this.clockStartMs=f.timeMs;this.fired={fog:0,edge:0};
      for(const instance of this.running)this.stop(instance,f.timeMs);
    }
    this.intermission=intermission;this.lastTick=f.tick;
    const roundTick=mode?.family==='rounds'?mode.field_12f:f.tick;
    if(!Number.isInteger(roundTick))this.countFailure('round-tick-unavailable');
    const depth=Number.isInteger(roundTick)?poisonDepth(this.rule,roundTick,map.width,map.height):[0,0];
    this.diagnostics.depth=depth;this.diagnostics.roundStartTick=this.roundStartTick;
    for(const [kind,period] of [['fog',FOG_MS],['edge',EDGE_MS]]){
      while(this.clockStartMs+(this.fired[kind]+1)*period<=f.timeMs){
        const k=this.fired[kind]++,at=this.clockStartMs+(k+1)*period;
        const counter=kind==='fog'?2*k:k;
        for(const spawn of poisonSpawns(kind,counter,depth,map.width,map.height,this.roundStartTick))this.start(spawn,at,f.tick,kind,k);
      }
    }
    for(const instance of this.running){instance.advanceTo(f.timeMs);if(instance.finished)this.running.delete(instance);}
    while(this.frameTimes.size>this.capacity)this.frameTimes.delete(this.frameTimes.keys().next().value);
    const oldest=this.frameTimes.values().next().value;
    this.instances=this.instances.filter(i=>!i.finished||i.event.startTimeMs+i.liveReceivedThroughMs>=oldest);
  }
  start({name,x,y},timeMs,tick,kind,k){
    const position={x:x*TILE+TILE/2,y:y*TILE+TILE/2,z:0};
    const event={eventId:`poison:${this.scene.generation}:${this.roundStartTick}:${kind}:${k}:${name}:${x}:${y}`,eventKind:'area-effect',
      liveLifecycle:'one-shot',effectName:name,blue:true,firstTick:tick,startTimeMs:timeMs,initialCatchupMs:0,initialUpdateChunksMs:[],
      nativeInitialAngleDegrees:0,initialParentAlpha:1,initialParentScale:1,defaultExtraScale:1,bonusScale:1,effectiveLoop:false,
      forceFollowParent:false,removalTimeMs:null,observations:[{tick,timeMs,position}]};
    try{
      const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{incremental:true});
      if(!instance.spriteKeys.every(key=>this.keys.has(key)))return;
      this.running.add(instance);this.instances.push(instance);this.diagnostics.spawned++;
    }catch(e){this.countFailure(name+': '+e.message);}
  }
  stop(instance,time){instance.event.removalTimeMs=time;instance.finished=true;this.running.delete(instance);}
  setFrame(frame,context){if(this.rule&&this.diagnostics.status==='ready')this.adapter.setFrame(frame,context);}
  dispose(){this.closed=true;this.adapter?.dispose();this.running.clear();this.instances=[];this.frameTimes.clear();}
}
