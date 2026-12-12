import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {referenceCharacterModelAngle} from './battle-character-visual-reference.mjs';
import {ShellyDashPlans} from './battle-shelly-dash-plans.mjs';
import {shellyDashState} from './scene-shelly-dash.mjs';

export class BattleLiveShellyDash{
  constructor(renderer,{capacity=24000}={}){this.renderer=renderer;this.capacity=capacity;this.keys=new Set();}
  async prepare(scene,modelManifest){
    this.scene=scene;this.modelManifest=modelManifest;
    this.manifest={assetVersion:scene.assetVersion,exports:{},files:{},effectNameVariants:{},resources:{}};
    this.profile={effects:{},emitters:{}};this.library=versionFxLibrary(scene.assetVersion);
    this.binding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.plans=new ShellyDashPlans(scene,modelManifest,this.manifest,this.profile,{capacity:this.capacity,
      parentModelAngleForObject:(object,frame)=>this.renderer.characterOrientation?.sample(frame,object)?.sample.model[0]??referenceCharacterModelAngle(object)});
    this.adapter=new BattleCompiledEffects(this.renderer.scene,this.manifest,{enabled:true});
    this.adapter.bank.base=this.library.baseURL;this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);this.adapter.ready=true;
    this.adapter.diagnostics.shellyDash=this.plans.diagnostics;this.adapter.diagnostics.fxLibrary=this.binding.diagnostics;
    this.renderer.diagnostics.shellyDash=this.adapter.diagnostics;
    if(scene.roster.some(row=>row.brawlerId===16000000))
      await Promise.all(['gadget_max_dash','shelly_def_buddy_gadget_dash'].map(name=>this.load(name)));
  }
  async load(name){
    return this.binding.once('shelly-charge:'+name,async()=>{
      const closure=await this.library.effectClosure([name]);this.binding.commit(closure);
      await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);return true;
    });
  }
  async append(frames){
    const names=new Set();for(const frame of frames)for(const object of frame.objects??[]){
      const state=shellyDashState(object,this.modelManifest.animationSkills);if(state.known&&state.charging)names.add(state.effectName);}
    await Promise.all([...names].map(name=>this.load(name)));
    for(const frame of frames)this.plans.append(frame);
    await prepareLiveFxKeys(this.adapter.bank,new Set(this.plans.instances.flatMap(instance=>instance.spriteKeys)),this.keys);
    this.adapter.instances=this.plans.instances.filter(instance=>instance.spriteKeys.every(key=>this.keys.has(key)));
    this.adapter.sourceEvents=this.plans.instances.map(instance=>instance.event);this.adapter.frameTimes=this.plans.frameTimes;
  }
  get sourceEvents(){return this.adapter?.sourceEvents??[];}
  setFrame(frame,context){this.adapter?.setFrame(frame,context);}
  dispose(){this.adapter?.dispose();this.plans?.previous.clear();this.plans?.active.clear();this.keys.clear();}
}
