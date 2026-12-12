import {BattleProjectiles} from './battle-projectiles.mjs';
import {LiveProjectilePlans} from './battle-live-projectile-plans.mjs';
import {BattleLiveProjectileEffects} from './battle-live-projectile-effects.mjs';
import {LiveProjectileModels} from './battle-live-projectile-models.mjs';
import {versionFxLibrary,LiveFxLibraryBinding,liveProjectileResource} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {LiveRicoProjectileMotion} from './battle-projectile-motion.mjs';
import {MenderBeamDisplay} from './battle-mender-display.mjs';
export class BattleLiveProjectiles {
  // capacity: received frames whose effect samples are kept (live: 240; the effects' own default
  // of 24000 kept every sample of the match, about 0.5 GB of plan objects by the end).
  constructor(renderer,{capacity=24000}={}) {
    this.renderer=renderer;this.capacity=capacity;this.keys=new Set();this.pending=Promise.resolve();this.disposed=false;
    this.liveQueues={bodies:[],sprites:[],models:[],effects:[]};this.liveVisualFrames=[];
  }
  async prepare(scene) {
    this.library=versionFxLibrary(scene.assetVersion);
    if(this.renderer.liveRealtime){
      // These indexes are used by the first visible projectile. Start them
      // alongside scene assets so a cold cache does not add another round trip.
      void Promise.allSettled([scene.defaultAppearance===true?this.library.defaultAppearance():null,
        this.library.index('nativeResources'),this.library.index('exports')]);
    }
    const response=await fetch('/live-fx/manifest.json');if(!response.ok)throw Error('Live projectile bank HTTP '+response.status);
    this.manifest=await response.json();if(this.manifest.assetVersion!==scene.assetVersion)throw Error('Live projectile asset version differs');
    this.libraryBinding=new LiveFxLibraryBinding(this.library,this.manifest,{scene});
    this.plans=new LiveProjectilePlans(this.manifest);
    this.motion=new LiveRicoProjectileMotion();
    const manager=new BattleProjectiles(this.renderer.scene,this.manifest);manager.bank.base='/live-fx/';manager.ready=true;
    manager.bank=withFxLibrary(manager.bank,this.library);manager.diagnostics.fxLibrary=this.libraryBinding.diagnostics;
    manager.diagnostics.status='ready-live';manager.diagnostics.live=this.plans.diagnostics;
    this.renderer.projectiles=manager;this.renderer.diagnostics.projectiles=manager.diagnostics;this.manager=manager;
    this.models=new LiveProjectileModels(this.renderer.scene,this.library.baseURL);manager.diagnostics.models=this.models.diagnostics;
    this.effects=new BattleLiveProjectileEffects(this.renderer,{capacity:this.capacity});await this.effects.prepare(scene);
  }
  append(frames) {
    // displaySnapshot copies the frame, but retains these arrays. Fill them
    // in place as each resource becomes ready.
    const batches=frames.map(frame=>{
      frame.projectileVisuals=[];
      frame.modelOnlyProjectiles=[];
      frame.projectileShadows=[];
      frame.projectileFallbacks=[];
      frame.projectileReflectionsFromPrevious=[];
      return {source:frame, planned:{...frame}};
    });
    if(this.renderer.liveRealtime){
      this.queueLive('bodies',batches,rows=>this.prepareBatch(rows));
      return Promise.resolve();
    }
    const task=this.pending.then(()=>this.prepareBatch(batches));
    this.pending=task.catch(error=>{if(!this.disposed)this.plans.diagnostics.loadError=error.message;});
    return task;
  }
  queueLive(name,rows,prepare){
    if(this.disposed)return;
    const queue=this.liveQueues[name];
    queue.push(...rows.slice(-this.capacity));
    if(queue.length>this.capacity)queue.splice(0,queue.length-this.capacity);
    if(queue.running)return;
    queue.running=true;
    void (async()=>{
      // One in-flight batch and one bounded tail per stage. A dropped interval
      // is handled by the existing timeline discontinuity checks.
      while(!this.disposed&&queue.length){
        try{await prepare(queue.splice(0));}
        catch(error){if(!this.disposed)this.plans.diagnostics.loadError=error.message;}
      }
      queue.running=false;
    })();
  }
  publishLiveVisuals(batches,key){
    if(this.disposed)return;
    for(const {source,planned} of batches){
      const rows=planned.projectileVisuals;
      if(key&&!rows.some(plan=>plan.spriteKey===key)&&!planned.projectileShadows.some(plan=>plan.spriteKey===key))continue;
      source.modelOnlyProjectiles.splice(0,source.modelOnlyProjectiles.length,...rows.filter(plan=>plan.modelOnly));
      source.projectileVisuals.splice(0,source.projectileVisuals.length,...rows.filter(plan=>!plan.modelOnly&&this.keys.has(plan.spriteKey)));
      source.projectileShadows.splice(0,source.projectileShadows.length,...planned.projectileShadows.filter(plan=>this.keys.has(plan.spriteKey)));
    }
  }
  async prepareLiveSprites(batches){
    const keys=new Set();
    for(const {planned} of batches)for(const plan of [...planned.projectileVisuals,...planned.projectileShadows])
      if(plan.spriteKey&&!this.keys.has(plan.spriteKey))keys.add(plan.spriteKey);
    await Promise.all([...keys].map(async key=>{
      await prepareLiveFxKeys(this.manager.bank,[key],this.keys);
      if(this.keys.has(key))this.publishLiveVisuals(this.liveVisualFrames,key);
    }));
  }
  async prepareLiveModels(frames){
    const beamKeys=new Set();
    for(const frame of frames)for(const plan of frame.projectileVisuals)if(plan.menderBeam)beamKeys.add(plan.menderBeam.key);
    if(beamKeys.size&&!this.mender)this.mender=new MenderBeamDisplay(this.renderer,this.manifest,this.library);
    await Promise.all([this.models.prepare(frames),beamKeys.size?this.mender.prepareKeys(beamKeys):null]);
  }
  async prepareBatch(batches) {
    if(this.disposed)return;
    const frames=batches.map(batch=>batch.planned);
    const stages=this.plans.diagnostics.prepareStages??={};let mark=performance.now();
    const stage=name=>{const now=performance.now();stages[name]=Math.round((stages[name]??0)+now-mark);mark=now;};
    await this.libraryBinding.bindProjectileAppearances(frames);stage('appearances');
    if(this.disposed)return;
    const resources=await this.libraryBinding.resources(frames,'projectile',{direct:true});stage('resources');
    if(this.disposed)return;
    for(const resource of resources)this.plans.bind(resource);
    const keys=new Set();
    for(const [index,{source,planned}] of batches.entries()){
      for(const key of this.plans.append(planned,batches[index+1]?.planned))keys.add(key);
      source.projectileFallbacks.push(...planned.projectileFallbacks);
      const turns=this.motion.append(planned,object=>liveProjectileResource(this.manifest,planned,object));
      source.projectileReflectionsFromPrevious.push(...turns);
    }
    if(this.renderer.liveRealtime){
      // Compiled particle closures and unrelated meshes can take longer than
      // the direct sprite; let each resolved key become visible independently.
      this.liveVisualFrames.push(...batches);
      if(this.liveVisualFrames.length>this.capacity)this.liveVisualFrames.splice(0,this.liveVisualFrames.length-this.capacity);
      this.publishLiveVisuals(batches);
      this.queueLive('sprites',batches,rows=>this.prepareLiveSprites(rows));
      this.queueLive('models',frames,rows=>this.prepareLiveModels(rows));
      this.queueLive('effects',frames,rows=>this.effects.append(rows));
      stage('plansRealtime');
      return;
    }
    stage('plans');
    const beamKeys=new Set();
    for(const {planned} of batches)for(const p of planned.projectileVisuals)if(p.menderBeam)beamKeys.add(p.menderBeam.key);
    if(beamKeys.size&&!this.mender)this.mender=new MenderBeamDisplay(this.renderer,this.manifest,this.library);
    const sprites=Promise.all([prepareLiveFxKeys(this.manager.bank,keys,this.keys),this.models.prepare(frames),beamKeys.size?this.mender.prepareKeys(beamKeys):null]).then(()=>{
      if(this.disposed)return;
      for(const {source,planned} of batches){
        for(const plan of planned.projectileVisuals){
          if(plan.modelOnly) source.modelOnlyProjectiles.push(plan);
          else if(this.keys.has(plan.spriteKey)) source.projectileVisuals.push(plan);
        }
        source.projectileShadows.push(...planned.projectileShadows.filter(plan=>this.keys.has(plan.spriteKey)));
      }
    });
    await Promise.all([sprites.then(()=>stage('spritesModels')),this.effects.append(frames).then(()=>stage('effects'))]);
  }
  setFrame(frame,context){this.effects?.setFrame(frame,context);this.models?.setFrame(frame,context,this.manager);}
  dispose(){this.disposed=true;for(const queue of Object.values(this.liveQueues))queue.length=0;this.liveVisualFrames.length=0;
    this.effects?.dispose();this.mender?.dispose();this.models?.dispose();this.plans?.history.clear();this.keys.clear();}
}
