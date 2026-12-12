import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleHeroPortraits as NativeBattleHeroPortraits,NATIVE_BATTLE_PORTRAIT} from './battle-hero-portrait.mjs';
import {animationSample} from './battle-timeline.mjs';
import {REFERENCE_PORTRAIT_PREFIX,withDefaultReferencePortraits,referencePortraitRequest,referencePortraitFit} from './battle-hero-reference-source.mjs';

// Fit to the parts above the ground that cross the character's own vertical
// axis. Vince's Idle pose parks unused props 70 units under the floor and up to
// 35 units to the side; fitting those made the hero tiny on the end screen.
function portraitBounds(root){
  const all=new THREE.Box3(),core=new THREE.Box3(),box=new THREE.Box3();
  root.traverse(node=>{
    if(!node.isMesh||!node.visible)return;
    box.setFromObject(node,true);
    if(box.isEmpty()||box.max.y<0)return;
    all.union(box);
    if(box.min.x<=0&&box.max.x>=0)core.union(box);
  });
  return core.isEmpty()?all:core;
}

// The native portrait renderer remains responsible for camera/materials/targets.
// Missing default LobbyLoop45 sources use an explicitly labelled 3D reference.
export class BattleHeroPortraits extends NativeBattleHeroPortraits{
  async load(){
    await super.load();
    const prepared=withDefaultReferencePortraits(this.manifest,this.modelManifest);
    this.manifest=prepared.manifest;this.referenceResources=prepared.resources;
    this.referenceRequests=new Map();this.referenceFaces=new Map();this.referencePreparations=new Map();
    this.diagnostics.referencePortraits={...prepared.manifest.referencePortraits,prepared:0,requests:{}};
    return this;
  }
  resource(base,file){
    if(file?.startsWith(REFERENCE_PORTRAIT_PREFIX)){
      const prepared=this.referenceResources?.get(file);
      if(!prepared)throw Error('Unlisted reference portrait model resource');
      return super.resource(this.modelBaseURL,prepared);
    }
    return super.resource(base,file);
  }
  async prepareHero(options={}){
    await this.ready;
    const request=referencePortraitRequest(this.modelManifest,this.manifest,options);
    if(!request)return super.prepareHero(options);
    const key=request.instanceKey,previous=this.referenceRequests.get(key);
    if(previous&&(previous.sourceBrawlerId!==request.sourceBrawlerId||previous.skinId!==request.skinId))
      throw Error('Reference portrait instance is already bound');
    this.referenceRequests.set(key,request);
    if(!this.referencePreparations.has(key))this.referencePreparations.set(key,(async()=>{
      const entry=await super.prepareHero(request);
      if(this.disposed)throw Error('Portrait renderer disposed');
      // Apply the declared first Idle pose before measuring, using the same
      // node-pair transform as the shared renderer's transferPose operation.
      const sample=animationSample(entry.spec.clip,0);
      if(entry.action&&sample)entry.mixer.setTime(Math.min(sample.seconds,entry.clip.duration));
      entry.group.remove(entry.root);entry.pose.updateMatrixWorld(true);entry.root.updateMatrixWorld(true);
      for(const [node,source]of entry.pairs){
        if(source){
          if(node.parent)entry.local.copy(node.parent.matrixWorld).invert().multiply(source.matrixWorld);else entry.local.copy(source.matrixWorld);
          node.matrix.copy(entry.local);
        }else node.matrix.copy(entry.defaults.get(node));
        node.matrixAutoUpdate=false;node.matrixWorldNeedsUpdate=true;node.updateWorldMatrix(false,false);
      }
      entry.group.add(entry.root);entry.root.updateMatrixWorld(true);entry.root.traverse(node=>node.skeleton?.update());
      const bounds=portraitBounds(entry.root);
      const placement=referencePortraitFit(bounds.min.toArray(),bounds.max.toArray(),{
        verticalFovDegrees:NATIVE_BATTLE_PORTRAIT.verticalFovDegrees,distance:Math.hypot(...NATIVE_BATTLE_PORTRAIT.eye)});
      entry.placement=placement;entry.group.scale.setScalar(placement.scale);entry.group.position.fromArray(placement.position);
      const model=this.modelManifest.models[String(request.skinId)],face=model.faces?.idle??model.face;
      if(face?.src){
        if(!this.referenceFaces.has(face.src))this.referenceFaces.set(face.src,(async()=>{
          const texture=await new THREE.TextureLoader().loadAsync(this.modelBaseURL+face.src);
          texture.flipY=false;texture.premultiplyAlpha=true;texture.colorSpace=THREE.NoColorSpace;
          texture.generateMipmaps=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;return texture;
        })());
        const texture=await this.referenceFaces.get(face.src);
        if(this.disposed)throw Error('Portrait renderer disposed');
        this.materials.bindFace(entry.root,texture);
      }
      this.diagnostics.referencePortraits.prepared++;
      this.diagnostics.referencePortraits.requests[key]={skinId:request.skinId,brawlerId:request.sourceBrawlerId,
        modelBrawlerId:request.brawlerId,pose:entry.spec.referencePortrait.kind,originalLobbyPoseVerified:false,
        nativeAnimationId:null,placement};
      return entry;
    })().catch(error=>{this.referencePreparations.delete(key);throw error;}));
    return this.referencePreparations.get(key);
  }
  renderHeroPortrait(options={}){
    const request=this.referenceRequests?.get(String(options.instanceKey??options.skinId));
    if(!request)return super.renderHeroPortrait(options);
    if(request.skinId!==options.skinId||request.sourceBrawlerId!==options.brawlerId)throw Error('Reference portrait source identity differs');
    const result=super.renderHeroPortrait({...options,brawlerId:request.brawlerId});
    return {...result,nativeAnimationId:null,originalLobbyPoseVerified:false,
      poseReference:this.manifest.models[String(options.skinId)].referencePortrait.kind};
  }
  dispose(){
    if(this.disposed)return;
    super.dispose();
    for(const texture of this.referenceFaces?.values()??[])Promise.resolve(texture).then(value=>value.dispose()).catch(()=>{});
    this.referenceFaces?.clear();this.referenceRequests?.clear();this.referencePreparations?.clear();
  }
}
