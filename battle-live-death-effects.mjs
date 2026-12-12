import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {LiveDeathPlans,hasHeistSafeDeathSource,heistSafeExplosion} from './battle-live-death-plans.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {deployableDeathEffects} from './battle-deployable-death-fx.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys,liveWithin} from './battle-fx-library-bank.mjs';

export class BattleLiveDeathEffects {
  constructor(renderer,{capacity=24000}={}){this.renderer=renderer;this.capacity=capacity;this.keys=new Set();}
  async prepare(scene) {
    const response=await fetch('/live-death-fx/manifest.json');if(!response.ok)throw Error('Live death source HTTP '+response.status);
    this.manifest=await response.json();if(this.manifest.assetVersion!==scene.assetVersion)throw Error('Live death asset version differs');
    const read=async file=>{
      const response=await fetch('/live-death-fx/'+file);if(!response.ok)throw Error('Live death profile HTTP '+response.status);
      const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!==this.manifest.files[file].sha256)throw Error('Live death profile hash differs');
      return JSON.parse(new TextDecoder().decode(bytes));
    };
    [this.profile,this.sources]=await Promise.all([read('effect-profile.json'),read('source-profile.json')]);
    this.scene=scene;this.library=versionFxLibrary(scene.assetVersion);
    this.libraryBinding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,sources:this.sources,scene});
    this.plans=new LiveDeathPlans(scene,this.manifest,this.profile,this.sources,{capacity:this.capacity});
    this.adapter=new BattleCompiledEffects(this.renderer.scene,this.manifest,{enabled:true});this.adapter.bank.base='/live-death-fx/';this.adapter.ready=true;
    this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);this.adapter.diagnostics.fxLibrary=this.libraryBinding.diagnostics;
    await Promise.all([this.libraryBinding.death(scene),this.prepareHeistSafe(),this.prepareDeployables([])]);
    Object.assign(this.adapter.diagnostics,{status:'ready-live',live:this.plans.diagnostics});this.renderer.diagnostics.deathEffects=this.adapter.diagnostics;
  }
  prepareHeistSafe() {
    if(!hasHeistSafeDeathSource(this.scene))return;
    return this.libraryBinding.once(heistSafeExplosion,async()=>{
      const closure=await this.library.effectClosure([heistSafeExplosion]);
      this.libraryBinding.commit(closure);
      await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);
    });
  }
  async prepareDeployables(frames) {
    await Promise.all(deployableDeathEffects(this.scene,frames).map(name=>this.libraryBinding.once('deployable-death:'+name,async()=>{
      const closure=await this.library.effectClosure([name]);
      this.libraryBinding.commit(closure);
      await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);
    })));
  }
  async append(frames) {
    const realtime=this.renderer.liveRealtime;
    await liveWithin(Promise.all([this.libraryBinding.death(this.scene,frames),this.prepareHeistSafe(),this.prepareDeployables(frames)]),realtime);
    for(const frame of frames)this.plans.append(frame);
    const keys=new Set(this.plans.instances.flatMap(instance=>instance.spriteKeys));
    await liveWithin(prepareLiveFxKeys(this.adapter.bank,keys,this.keys),realtime);
    this.adapter.instances=this.plans.instances.filter(instance=>[...instance.spriteKeys].every(key=>this.keys.has(key)));
    this.adapter.sourceEvents=this.plans.instances.map(instance=>instance.event);this.adapter.frameTimes=this.plans.frameTimes;
  }
  get sourceEvents(){return this.adapter?.sourceEvents??[];}
  setFrame(frame,context){this.adapter?.setFrame(frame,context);}
  dispose(){this.adapter?.dispose();this.plans?.previous.clear();this.plans?.running.clear();this.keys.clear();}
}
