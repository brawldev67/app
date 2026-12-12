import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {LiveProjectileLifecycle} from './battle-live-projectile-lifecycle.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {versionFxLibrary,LiveFxLibraryBinding,liveProjectileResource} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {otisTileHitSource} from './battle-otis-tile-hit.mjs';
import {TileDestructionWatch,tileExplosionCandidates} from './battle-tile-explosions.mjs';

export class BattleLiveProjectileEffects {
  constructor(renderer,{capacity=24000}={}){this.renderer=renderer;this.capacity=capacity;this.keys=new Set();}
  async prepare(scene) {
    const response=await fetch('/live-projectile-fx/manifest.json');if(!response.ok)throw Error('Live projectile effects HTTP '+response.status);
    this.manifest=await response.json();if(this.manifest.assetVersion!==scene.assetVersion)throw Error('Projectile effect asset version differs');
    const source=await fetch('/live-projectile-fx/effect-profile.json');if(!source.ok)throw Error('Projectile effect profile HTTP '+source.status);
    const bytes=await source.arrayBuffer();if(await sha256Hex(bytes)!==this.manifest.files['effect-profile.json'].sha256)throw Error('Projectile effect profile hash differs');
    this.profile=JSON.parse(new TextDecoder().decode(bytes));
    this.library=versionFxLibrary(scene.assetVersion);this.libraryBinding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.plans=new LiveProjectileLifecycle(scene,this.manifest,this.profile,{capacity:this.capacity,
      terrain:this.renderer.terrain?.manifest?.maps?.[scene.mapId]});
    this.adapter=new BattleCompiledEffects(this.renderer.scene,this.manifest,{enabled:true});this.adapter.bank.base='/live-projectile-fx/';this.adapter.ready=true;
    this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);this.adapter.diagnostics.fxLibrary=this.libraryBinding.diagnostics;
    Object.assign(this.adapter.diagnostics,{status:'ready-live',live:this.plans.diagnostics});this.renderer.diagnostics.projectileEffects=this.adapter.diagnostics;
  }
  async append(frames) {
    await this.libraryBinding.resources(frames,'projectile',{compiled:true});
    if(this.disposed)return;
    const impacts=new Set();
    for(const frame of frames)for(const object of frame.objects??[]){
      const source=otisTileHitSource(this.plans.scene,this.plans.terrain,object,liveProjectileResource(this.manifest,frame,object));
      if(source&&!this.profile.effects[source.effect])impacts.add(source.effect);
    }
    await Promise.all([...impacts].map(name=>this.libraryBinding.once('tile-hit:'+name,async()=>{
      this.libraryBinding.commit(await this.library.effectClosure([name]));
    })));
    // Destroyed tiles: the themed explosion, else the tile's own (0x1105690 checks the effect exists).
    this.tileWatch??=new TileDestructionWatch();
    const explosions=new Map();
    let known=null;
    for(const frame of frames){
      const opened=this.tileWatch.observe(frame);
      if(!opened.length)continue;
      known??=await this.library.index('effects').catch(()=>({}));
      const rows=opened.map(index=>({index,effectName:tileExplosionCandidates(this.plans.scene,this.plans.terrain,index).find(name=>known[name])}))
        .filter(row=>row.effectName);
      if(rows.length)explosions.set(frame,rows);
    }
    const blasts=new Set([...explosions.values()].flat().map(row=>row.effectName).filter(name=>!this.profile.effects[name]));
    await Promise.all([...blasts].map(name=>this.libraryBinding.once('tile-explosion:'+name,async()=>{
      this.libraryBinding.commit(await this.library.effectClosure([name]));
    }).catch(()=>{})));
    if(this.disposed)return;
    for(const frame of frames){
      this.plans.append(frame);
      for(const row of explosions.get(frame)??[])if(this.profile.effects[row.effectName])this.plans.tileExplosion(frame,row.index,row.effectName);
    }
    const keys=new Set(this.plans.instances.flatMap(instance=>instance.spriteKeys));
    await prepareLiveFxKeys(this.adapter.bank,keys,this.keys);
    if(this.disposed)return;
    this.adapter.instances=this.plans.instances.filter(instance=>[...instance.spriteKeys].every(key=>this.keys.has(key)));
    this.adapter.sourceEvents=this.plans.instances.map(instance=>instance.event);this.adapter.frameTimes=this.plans.frameTimes;
  }
  setFrame(frame,context){this.adapter?.setFrame(frame,context);}
  dispose(){this.disposed=true;this.adapter?.dispose();this.plans?.active.clear();this.plans?.running.clear();this.keys.clear();}
}
