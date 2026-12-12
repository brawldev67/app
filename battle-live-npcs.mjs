import {LiveNpcReferenceHistory,liveNpcPair} from './battle-live-npc-history.mjs';
import {stationaryNpcSourceType,mobileNpcSourceType} from './scene-battle-npc-transform.mjs';

// The existing BattleNpcs owns rendering/materials/pools. This adapter supplies
// source bindings and a live clock, leaving original decoded positions intact.
export class BattleLiveNpcs{
  constructor(npcs,scene,manifest,{capacity=24000,profile=null}={}){
    this.npcs=npcs;this.scene=scene;this.manifest=manifest;this.capacity=capacity;this.profile=profile;
    this.bindings=new Map();this.failures=new Map();this.disposed=false;
    this.diagnostics={status:'unprepared',sourcePairs:[],loadedPairs:[],unsupportedPairs:[],sourceErrors:{},
      identity:'current resourceId plus explicit skinOverride.id; owner/appearance inference disabled',recordingSidecarUsed:false};
  }
  async prepare(){
    this.npcs.diagnostics.live=this.diagnostics;
    if(!this.npcs.enabled){this.diagnostics.status='disabled';return this.diagnostics;}
    if(!this.profile){
      const url=this.scene.assets?.npcSources?.profile??new URL('./default-npc-sources.json',import.meta.url);
      const response=await fetch(url);if(!response.ok)throw Error('Live NPC source HTTP '+response.status);
      this.profile=await response.json();
    }
    if(this.disposed)return this.diagnostics;
    if(this.profile.profile?.stationaryBindings || this.profile.profile?.additionalBindings || this.profile.profile?.specializedBindings){
      const {stationaryBindings=[],additionalBindings=[],specializedBindings={},...base}=this.profile.profile;
      const bossBindings=[...(specializedBindings.bossAttackLayers??[]),...(specializedBindings.percenterGhost??[])], duplicateBindings=specializedBindings.duplicate??[];
      this.profile={...this.profile,profile:{...base,bindings:[...base.bindings,...stationaryBindings,...additionalBindings,...bossBindings,...duplicateBindings,...(specializedBindings.mobileBossForms??[]),...(specializedBindings.splitterHead??[])]}};
    }
    const proof=this.profile;
    if(proof.format!=='bsinfo-live-npc-sources'||proof.version!==1||proof.assetVersion!==this.scene.assetVersion
      ||proof.fingerprintSha256!==this.manifest.fingerprint?.fileSha256||Object.hasOwn(proof,'recordingBinding'))
      throw Error('Current source-only NPC profile required');
    for(const binding of proof.profile.bindings){
      const key=`${binding.resourceId}:${binding.skinId}`,model=this.manifest.npcModels?.[key],basis=proof.rendererBasis.bindings[key];
      if(!model)continue;
      if(binding.mobileBossForm&&!model.clips?.bossLose)continue;
      if(binding.characterType===18&&!Array.isArray(this.scene.eventModifiers))continue;
      const stationaryType=stationaryNpcSourceType(binding.characterType);
      const staticBase=Boolean(stationaryType&&stationaryType===model.characterTypeSource&&binding.idleAnimReferences?.length===0);
      // Older banks recorded a default of 100 for an empty CSV Scale. A scene
      // holding that bank can still prepare the other source pairs during an update.
      if(staticBase&&binding.characterScalePercent===0&&model.characterScalePercent===100&&!Object.keys(model.clips??{}).length)continue;
      const sourceType=mobileNpcSourceType(binding.characterType)??stationaryType;
      const mobile=Boolean(binding.motion&&sourceType===model.characterTypeSource
        &&binding.motion.clips?.includes('idle')&&binding.motion.clips.every(role=>model.clips?.[role])&&binding.motion.speed>0);
      const stationaryAnimated=Boolean(binding.stationaryClips?.includes('idle')&&!binding.motion&&sourceType===model.characterTypeSource
        &&binding.stationaryClips.every(role=>model.clips?.[role]));
      if(model.resourceId!==binding.resourceId||model.skinId!==binding.skinId||model.characterScalePercent!==binding.characterScalePercent
        ||model.geo.sourceSha256!==binding.geometry.sourceSha256||model.geo.sha256!==binding.geometry.preparedSha256
        ||basis?.sourceSha256!==model.geo.sourceSha256||basis.preparedSha256!==model.geo.sha256
        ||typeof basis.basisConversionEnabled!=='boolean'||basis.extraScale218!==1
        ||binding.stationaryClips&&!stationaryAnimated
        ||(![4,7].includes(binding.characterType)&&!staticBase&&!mobile&&!stationaryAnimated)||binding.itemReference!==null||binding.petRotatable!==false
        ||binding.sourceSkinOverrideRequired!==(!staticBase&&!mobile))
        throw Error('Live NPC source binding differs: '+key);
      this.bindings.set(key,binding);
    }
    this.clock=new LiveNpcReferenceHistory(this.bindings,{capacity:this.capacity,gameMode:this.scene.gameMode,
      scaleNeutralTraitIndices:proof.profile.scaleNeutralTraitIndices,petScaleTraits:proof.profile.petScaleTraits});
    this.npcs.duplicateGhost=this.scene.eventModifiers?.includes(4)===true;
    this.npcs.ownPlayerIndex=this.scene.observerContext?.ownPlayerIndex;
    this.npcs.referenceHistory=this.clock.history;this.npcs.ready=true;
    this.diagnostics.clock=this.clock.diagnostics;this.diagnostics.sourcePairs=[...this.bindings.keys()];
    this.npcs.diagnostics.status=this.diagnostics.status=this.bindings.size?'waiting-for-bound-npc':'source-scope-unavailable';
    this.npcs.diagnostics.referenceCadenceHz=60;this.npcs.diagnostics.originalCadenceRecovered=false;
    this.npcs.diagnostics.initialization=this.clock.history.initialization;return this.diagnostics;
  }
  async append(frames){
    if(this.disposed||!this.clock)return;
    const needed=new Set();
    for(const frame of frames)if(frame.complete!==false)for(const object of frame.objects??[]){
      const key=liveNpcPair(object);
      if(key&&this.manifest.npcModels?.[key]&&!this.bindings.has(key)&&!this.diagnostics.unsupportedPairs.includes(key))
        this.diagnostics.unsupportedPairs.push(key);
      if(this.bindings.has(key)&&!this.npcs.templates.has(key)
        &&Date.now()-(this.failures.get(key)??-Infinity)>5000)needed.add(key);
    }
    // Only newly observed source pairs load. No NPC roster/all-bank preload.
    for(const key of needed){
      if(this.disposed)return;
      try{await this.npcs.prepareSources([key],this.profile);this.failures.delete(key);delete this.diagnostics.sourceErrors[key];}
      catch(error){this.failures.set(key,Date.now());this.diagnostics.sourceErrors[key]=error.message;}
      if(this.disposed){this.npcs.dispose();return;}
    }
    for(const frame of frames)this.clock.append(frame);
    this.diagnostics.loadedPairs=[...this.npcs.templates.keys()];this.npcs.diagnostics.modelPairs=this.diagnostics.loadedPairs;
    this.npcs.diagnostics.status=this.diagnostics.status=this.npcs.templates.size?'ready':needed.size?'source-load-failed':'waiting-for-bound-npc';
  }
  dispose(){
    this.disposed=true;this.clock?.dispose();this.bindings.clear();this.failures.clear();
    if(this.npcs.referenceHistory===this.clock?.history){this.npcs.ready=false;this.npcs.referenceHistory=null;this.npcs.releaseExcept(new Set());}
    this.diagnostics.status='disposed';
  }
}
