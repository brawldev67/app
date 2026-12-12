import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {versionFxLibrary,LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys,liveWithin} from './battle-fx-library-bank.mjs';
import {referenceCharacterModelAngle} from './battle-character-visual-reference.mjs';
import {CharacterImmediatePlans,defaultCharacterFxSource} from './battle-character-immediate-plans.mjs';
import {CharacterHitEvents,inheritableHitChild,hitEventLoops} from './battle-character-hit-events.mjs';

export class BattleLiveCharacterFx{
  constructor(renderer,{capacity=24000}={}){this.renderer=renderer;this.capacity=capacity;this.keys=new Set();}
  async prepare(scene){
    this.scene=scene;this.library=versionFxLibrary(scene.assetVersion);
    this.manifest={assetVersion:scene.assetVersion,exports:{},files:{},effectNameVariants:{},resources:{}};
    this.profile={effects:{},emitters:{}};
    const response=await fetch(this.library.baseURL+'default-character-fx.json',{cache:'no-store'});
    if(!response.ok)throw Error('Default Character FX source HTTP '+response.status);
    this.sources=await response.json();
    if(this.sources.format!=='bsinfo-default-character-fx-sources'||this.sources.assetVersion!==scene.assetVersion)throw Error('Default Character FX source version differs');
    let hitSources;
    try{
      const hitResponse=await fetch(this.library.baseURL+'character-hits.json');
      if(!hitResponse.ok)throw Error('Character hit source HTTP '+hitResponse.status);
      hitSources=await hitResponse.json();
      if(hitSources.assetVersion!==scene.assetVersion)throw Error('Character hit source version differs');
    }catch(error){hitSources={characters:[],projectiles:[],skins:[],error:error.message};}
    const appearance=scene.defaultAppearance===true||scene.assets?.defaultAppearance===true?await this.library.defaultAppearance().catch(()=>null):null;
    this.hits=new CharacterHitEvents(scene,hitSources,this.manifest,this.profile,appearance,id=>{
      const projectiles=this.renderer.live?.projectilePlans;
      return projectiles?.manifest.resources[id]?.visualResourceId??projectiles?.effects?.manifest.resources[id]?.visualResourceId;
    });
    if(hitSources.error)this.hits.diagnostics.unsupported[hitSources.error]=1;
    this.hitQueue=Promise.resolve();
    this.binding=new LiveFxLibraryBinding(this.library,this.manifest,{profile:this.profile,scene});
    this.plans=new CharacterImmediatePlans(scene,this.sources,this.manifest,this.profile,{capacity:this.capacity,
      parentModelAngleForObject:(object,frame)=>this.renderer.characterOrientation?.sample(frame,object)?.sample.model[0]??referenceCharacterModelAngle(object)});
    this.adapter=new BattleCompiledEffects(this.renderer.scene,this.manifest,{enabled:true});
    this.adapter.bank.base=this.library.baseURL;this.adapter.bank=withFxLibrary(this.adapter.bank,this.library);this.adapter.ready=true;
    this.adapter.diagnostics.characterPrimary=this.plans.diagnostics;this.adapter.diagnostics.fxLibrary=this.binding.diagnostics;
    this.adapter.diagnostics.recipientHits=this.hits.diagnostics;
    this.renderer.diagnostics.characterPrimaryFx=this.adapter.diagnostics;
    // append() resolves the actually observed attack. Waiting here for every
    // possible attack of the roster delays the very first playable pose.
    // The game loads every roster hero's effects before the battle starts, so
    // start the same loads now without waiting: the first attack then finds its
    // source ready instead of being skipped as not ready.
    const roster=new Set((scene.roster??[]).map(row=>String(row.brawlerId)));
    for(const [key,name] of Object.entries(this.sources.cases))
      if(name&&roster.has(key.split(':')[0]))this.load(name).catch(()=>{});
  }
  load(name){return this.binding.once('character-primary:'+name,async()=>{
    const closure=await this.library.effectClosure([name]);this.binding.commit(closure);
    await prepareLiveFxKeys(this.adapter.bank,Object.keys(closure.exports),this.keys);return true;
  });}
  loadHit(request,allowChild=true){
    return this.binding.once('recipient-hit:'+request.name+':'+request.blue+':'+allowChild,async()=>{
      const {value:source}=await this.library.record('effects',request.name);
      this.profile.effects[request.name]=source;
      const name=this.hits.selectedName(request);
      const effect=name===request.name?source:(await this.library.record('effects',name)).value;
      this.profile.effects[name]=effect;
      const prepareKey=async key=>{
        const exported=await this.library.export(key);
        this.binding.commit({exports:{[key]:exported.spec},files:exported.files});
        await prepareLiveFxKeys(this.adapter.bank,[key],this.keys);
      };
      const loaded=await Promise.allSettled(effect.components.map(async c=>{
        if(c.__class==='Effect'&&allowChild&&c.Delay===0&&c.Effect?.name){
          const child=(await this.library.record('effects',c.Effect.name)).value;
          if(inheritableHitChild(effect,child,hitEventLoops(request,effect)))return this.loadHit({...request,name:c.Effect.name},false);
          return;
        }
        if(c.__class==='MovieClip')return prepareKey(c.SC.name+'#'+c.MovieClip.name);
        if(c.__class!=='Emitter')return;
        const base=c.Emitter.name,{value}=await this.library.record('emitters',base);
        this.profile.emitters[base]=value;
        const chosen=!request.blue&&value.enemyVersion||base;
        if(chosen!==base)this.profile.emitters[chosen]=(await this.library.record('emitters',chosen)).value;
        await Promise.all(this.profile.emitters[chosen].movieclip.map(clip=>prepareKey(clip.swf+'#'+clip.name)));
      }));
      const failure=loaded.find(result=>result.status==='rejected');
      if(failure)throw failure.reason;
      return true;
    });
  }
  async append(frames){
    const hitFrames=frames.map(frame=>this.hits.prepareFrame(frame));
    const names=new Set();let previousFrame=this.plans.lastFrame;
    for(const frame of frames){
      for(const object of frame.objects??[]){
        const raw=characterFxRenderState(object);if(!raw||![2,3].includes(raw.field_a8)||raw.field_d0>=1)continue;
        try{const source=defaultCharacterFxSource(object,this.sources,{frame,previousFrame});if(source?.name)names.add(source.name);}catch{}
      }
      previousFrame=frame;
    }
    const realtime=this.renderer.liveRealtime;
    // Keep recorded event times when the first use of a hit asset outlasts the live I/O budget.
    // Process hit batches in arrival order without holding back the rest of the match.
    this.hitQueue=this.hitQueue.then(async()=>{
      const requests=hitFrames.flatMap(row=>row.requests.map(({request})=>request));
      // One missing effect must not cost the other hits of the batch; append() counts it.
      const loads=await Promise.allSettled(requests.map(request=>this.loadHit(request)));
      for(const load of loads)if(load.status==='rejected')this.hits.count(this.hits.diagnostics.unsupported,load.reason?.message??'recipient-hit-load-failed');
      if(this.closed)return;
      for(const row of hitFrames)this.hits.append(row,(o,f)=>this.renderer.characterOrientation?.sample(f,o)?.sample.model[0]);
      const first=this.plans.received[0]?.timeMs;if(Number.isFinite(first))this.hits.prune(first);
      this.bindInstances();
    }).catch(error=>this.hits.count(this.hits.diagnostics.unsupported,error.message));
    await liveWithin(Promise.all([...names].map(name=>this.load(name))),realtime);
    for(const frame of frames)this.plans.append(frame);
    await liveWithin(prepareLiveFxKeys(this.adapter.bank,new Set(this.plans.instances.flatMap(instance=>instance.spriteKeys)),this.keys),realtime);
    await liveWithin(this.hitQueue,realtime);
    this.bindInstances();
  }
  bindInstances(){
    if(this.closed)return;
    const instances=[...this.plans.instances,...this.hits.instances];
    this.adapter.instances=instances.filter(instance=>instance.spriteKeys.every(key=>this.keys.has(key)));
    this.adapter.sourceEvents=[...this.plans.instances.map(instance=>instance.event),...this.hits.events];
    this.adapter.frameTimes=this.plans.frameTimes;
  }
  get sourceEvents(){return this.adapter?.sourceEvents??[];}
  setFrame(frame,context){this.adapter?.setFrame(frame,context);}
  dispose(){this.closed=true;this.adapter?.dispose();this.plans?.running.clear();this.plans?.lives.clear();this.hits?.running.clear();this.keys.clear();}
}
