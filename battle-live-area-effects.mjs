import {BattleAreaEffects} from './battle-area-effects.mjs';
import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {LiveAreaPlans,liveAreaTeamContext,liveAreaVisualObject} from './battle-live-area-plans.mjs';
import {nativeAreaDirectVisual} from './scene-battle-area-visuals.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys,liveWithin} from './battle-fx-library-bank.mjs';
import {FROG_TRIANGLE_AREAS,FrogTriangleBeamDisplay} from './battle-frog-triangle-beams.mjs';
import {GALE_GROUND_AREAS} from './battle-gale-gadget-ground.mjs';
import {MenderLinkDisplay,menderLinksOf} from './battle-mender-links.mjs';

export class BattleLiveAreaEffects {
  constructor(renderer,{capacity=24000}={}){this.renderer=renderer;this.capacity=capacity;this.keys={direct:new Set(),compiled:new Set()};this.pending=Promise.resolve();this.disposed=false;}
  async prepare(scene) {
    const response=await fetch('/live-area-fx/manifest.json');if(!response.ok)throw Error('Live area bank HTTP '+response.status);
    this.manifest=await response.json();if(this.manifest.assetVersion!==scene.assetVersion)throw Error('Live area asset version differs');
    const source=await fetch('/live-area-fx/effect-profile.json');if(!source.ok)throw Error('Live area profile HTTP '+source.status);
    const bytes=await source.arrayBuffer();if(await sha256Hex(bytes)!==this.manifest.files['effect-profile.json'].sha256)throw Error('Live area profile hash differs');
    this.profile=JSON.parse(new TextDecoder().decode(bytes));
    this.library=versionFxLibrary(scene.assetVersion);this.libraryBinding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.plans=new LiveAreaPlans(scene,this.manifest,this.profile,{capacity:this.capacity});
    this.direct=new BattleAreaEffects(this.renderer.scene,this.manifest);this.direct.bank.base='/live-area-fx/';this.direct.ready=true;
    this.compiled=new BattleCompiledEffects(this.renderer.scene,this.manifest,{enabled:true});this.compiled.bank.base='/live-area-fx/';this.compiled.ready=true;
    for(const adapter of [this.direct,this.compiled]){
      adapter.bank=withFxLibrary(adapter.bank,this.library);adapter.diagnostics.fxLibrary=this.libraryBinding.diagnostics;
    }
    Object.assign(this.direct.diagnostics,{status:'ready-live',live:this.plans.diagnostics});
    Object.assign(this.compiled.diagnostics,{status:'ready-live',live:this.plans.diagnostics});
    this.renderer.areaEffects=this.direct;this.renderer.compiledEffects=this.compiled;
    this.renderer.diagnostics.areaEffects=this.direct.diagnostics;this.renderer.diagnostics.compiledEffects=this.compiled.diagnostics;
    if(this.renderer.liveRealtime&&scene.gameMode===17&&scene.assetVersion==='70.820.1'){
      // The neutral field and both gauge faces can be prepared alongside the roster.
      // Object IDs, positions, team ownership and percentages still come from the frame.
      const objects=[17000300,17000302].map(resourceId=>({resourceId,kind:'areaEffect'}));
      const resources=await this.libraryBinding.resources([{objects}],'areaEffect',{direct:true,compiled:true});
      const keys=new Set(resources.flatMap(resource=>Object.values(resource.variants??{})).filter(Boolean));
      if(!this.disposed)await prepareLiveFxKeys(this.direct.bank,keys,this.keys.direct);
      this.zoneResources=new Map(resources.map(resource=>[resource.resourceId,resource]));
    }
  }
  async append(frames) {
    if(!this.frogBeams&&frames.some(frame=>(frame.objects??[]).some(o=>o.kind==='areaEffect'&&FROG_TRIANGLE_AREAS[o.resourceId]))){
      this.frogBeams=new FrogTriangleBeamDisplay(this.renderer,this.manifest,this.library);
      this.frogBeams.prepare().catch(error=>{this.frogBeams.diagnostics.error=error.message;});
      // frogs_def_atk_inner (and its Enemy Version) for LiveAreaPlans.observeFrogInner.
      this.frogInner=this.libraryBinding.once('frog-triangle-inner',async()=>{
        this.libraryBinding.commit(await this.library.effectClosure(['frogs_def_atk_inner']));return true;});
    }
    if(!this.menderLinks&&frames.some(frame=>(frame.objects??[]).some(o=>menderLinksOf(o)))){
      // Glowbert's links (renderState.menderLinks, kept by build-battle-timeline since deploy 140).
      this.menderLinks=new MenderLinkDisplay(this.renderer,this.manifest,this.library);
      this.menderLinks.prepare().catch(error=>{this.menderLinks.diagnostics.error=error.message;});
    }
    if(!this.galeGround&&frames.some(frame=>(frame.objects??[]).some(o=>o.kind==='areaEffect'&&GALE_GROUND_AREAS[o.resourceId]))){
      // Gale's gadget ground effects (and their Enemy Versions) for LiveAreaPlans.observeGaleGround.
      this.galeGround=this.libraryBinding.once('gale-gadget-ground',async()=>{
        this.libraryBinding.commit(await this.library.effectClosure(Object.values(GALE_GROUND_AREAS)));return true;});
    }
    for(const frame of frames){
      // displaySnapshot retains these arrays even when liveWithin stops waiting.
      const visuals=frame.areaVisuals??=[];
      if(frame.complete!==false)frame.areaFallbacks??=[];
      if(!this.zoneResources||frame.complete===false)continue;
      const context=liveAreaTeamContext(frame),original={...this.manifest,recordingBinding:context};
      visuals.length=0;
      for(const object of frame.objects??[]){
        const resource=this.zoneResources.get(object.resourceId);
        if(!resource)continue;
        // The ring is a single authored frame; the gauge is positioned by its wire percentage.
        try{const plan=nativeAreaDirectVisual(liveAreaVisualObject(frame,object,context),resource,original);
          if(this.keys.direct.has(plan.spriteKey))visuals.push({...plan,referenceAgeSeconds:0});
        }catch{/* The ordered area planner reports missing wire inputs. */}
      }
    }
    const resources=this.libraryBinding.resources(frames,'areaEffect',{direct:true,compiled:true});
    const task=Promise.all([this.pending,resources,this.frogInner,this.galeGround]).then(async()=>{
      if(this.disposed)return;
      // Keep the received frames available to playback during cold asset loads.
      // Plan each tick once, in order, and publish only sprites the bank can draw.
      const staged=frames.map(frame=>({...frame}));
      for(const frame of staged)this.plans.append(frame);
      const keys={direct:new Set(staged.flatMap(frame=>(frame.areaVisuals??[]).map(plan=>plan.spriteKey))),
        compiled:new Set(this.plans.instances.flatMap(instance=>instance.spriteKeys))};
      await Promise.all(['direct','compiled'].map(slot=>prepareLiveFxKeys(this[slot].bank,keys[slot],this.keys[slot])));
      if(this.disposed)return;
      for(const [i,frame] of frames.entries()){
        const {areaVisuals,areaFallbacks}=staged[i];
        frame.areaVisuals.splice(0,frame.areaVisuals.length,...areaVisuals.filter(plan=>this.keys.direct.has(plan.spriteKey)));
        if(areaFallbacks)frame.areaFallbacks.splice(0,frame.areaFallbacks.length,...areaFallbacks);
      }
      this.compiled.instances=this.plans.instances.filter(instance=>[...instance.spriteKeys].every(key=>this.keys.compiled.has(key)));
      this.compiled.sourceEvents=[...this.plans.instances.map(instance=>instance.event),...this.plans.soundOnlyEvents];
      this.compiled.frameTimes=this.plans.frameTimes;
    });
    this.pending=task.catch(error=>{if(!this.disposed)this.plans.skip(error.code??error.message);});
    await liveWithin(task,this.renderer.liveRealtime);
  }
  ownsObject(object){return Boolean(this.plans&&object?.kind==='areaEffect'&&this.manifest.resources[object.resourceId]);}
  setFrame(frame){const context=liveAreaTeamContext(frame);this.frogBeams?.setFrame(frame,context);this.menderLinks?.setFrame(frame,context);}
  dispose(){this.disposed=true;this.frogBeams?.dispose();this.frogBeams=null;this.menderLinks?.dispose();this.menderLinks=null;this.plans?.active.clear();this.plans?.running.clear();this.keys.direct.clear();this.keys.compiled.clear();}
}
