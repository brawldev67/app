import * as THREE from '/assets/vendor/three/build/three.module.js';
import {sha256Hex} from './battle-digest.mjs';
import {BattleScSprites,applyNativeScBlend} from './battle-sc-sprites.mjs';
import {compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';
import {applyCompiledFxDepth} from './battle-compiled-effects.mjs';
import {nativeParticleWorldMatrix,nativeParticleLocalMatrix,particleWorldMatrixToViewer,particleCameraBasisFromViewer,PARTICLE_GROUND_BASIS} from './battle-particle-placement.mjs';
import {bindRecordedSprayFxEvents} from './spray-fx-ui/runtime/scene-battle-spray-fx.mjs';
import {buildSprayFxReference,sampleSprayFxReference} from './spray-fx-ui/runtime/scene-battle-spray-fx-simulation.mjs';

const MANIFEST_SHA256='db0738a6f399a3fee2de811897b66aec302f4aaa39ab069967606cbbaab7d9cf';
const SOURCE_MANIFEST_SHA256='c5db43c757e4f0b18f288004f2bdee092e388b2cbc890c3626ab4eb407abe528';

/** Additional Spray particles only. The ground body and audio remain independent. */
export class BattleSprayEffects{
  constructor(scene,{assetBase='/spray-fx-ui/',enabled=true}={}){
    this.scene=scene;this.base=assetBase;this.enabled=Boolean(enabled);this.bound=false;this.disposed=false;this.preparation=0;
    this.group=new THREE.Group();this.group.name='native-recorded-spray-effects';this.group.visible=false;scene.add(this.group);
    this.entities=new Map();this.free=new Map();this.created=new Set();this.instances=[];this.sourceEvents=[];this.sourceSounds=[];this.soundCues=this.sourceSounds;this.frameTimes=new Map();
    this.diagnostics={status:'loading',source:'native Spray deploy/premium with original SC atlases',sourceManifestSha256:SOURCE_MANIFEST_SHA256,
      sourceEvents:0,deployEvents:0,premiumEvents:0,soundCues:0,particles:0,visible:0,objects:{},
      nativeCallerVerified:true,nativeParticleKernelsVerified:true,nativeOwnerStopVerified:true,originalSeedsRecovered:false,originalRenderCadenceRecovered:false,
      referenceCadenceHz:60,originalWorldSuppressionRecovered:false,
      depthPolicy:'Battle packet 1 LESS and 5 ALWAYS, no depth writes'};
    this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});
  }
  async listed(file){
    const entry=this.manifest.files[file];if(!entry)throw Error('Unlisted Spray FX file: '+file);
    const response=await fetch(this.base+file);if(!response.ok)throw Error('Spray FX HTTP '+response.status);
    const bytes=await response.arrayBuffer();if(bytes.byteLength!==entry.bytes||await sha256Hex(bytes)!==entry.sha256)throw Error('Spray FX source hash differs: '+file);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  async load(){
    const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Spray FX manifest HTTP '+response.status);
    const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!==MANIFEST_SHA256)throw Error('Spray FX manifest identity differs');
    this.manifest=JSON.parse(new TextDecoder().decode(bytes));
    if(this.manifest.format!=='bsinfo-native-spray-additional-fx-public'||this.manifest.sourceManifestSha256!==SOURCE_MANIFEST_SHA256)throw Error('Unknown Spray FX bank');
    [this.profile,this.plan,this.spriteManifest,this.audioProfile]=await Promise.all([
      this.listed(this.manifest.profileFile),this.listed(this.manifest.cuePlanFile),this.listed(this.manifest.spriteManifestFile),this.listed(this.manifest.audioProfileFile)]);
    if(this.disposed)return false;
    this.bank=new BattleScSprites(this.spriteManifest,{assetBase:this.base+'effects/'});
    await Promise.all(Object.keys(this.spriteManifest.sprites).map(key=>this.bank.prepare(key)));
    if(this.disposed)return false;
    this.diagnostics.status='ready';return true;
  }
  async prepareTimeline(timeline){
    const generation=++this.preparation;this.bound=false;this.group.visible=false;this.releaseExcept(new Set());this.instances=[];this.sourceEvents=[];this.sourceSounds=[];this.soundCues=this.sourceSounds;this.frameTimes.clear();
    if(!await this.ready||this.disposed||generation!==this.preparation)return false;
    const bound=bindRecordedSprayFxEvents(timeline,this.plan);
    if(bound.status!=='ready'){this.diagnostics.binding='recording-not-bound';this.diagnostics.sourceEvents=0;return false;}
    const instances=bound.events.map(event=>buildSprayFxReference(event,this.profile,this.spriteManifest));
    if(this.disposed||generation!==this.preparation)return false;
    this.instances=instances;this.sourceEvents=bound.events;this.sourceSounds=bound.sounds;this.soundCues=this.sourceSounds;
    this.frameTimes=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));this.bound=true;
    Object.assign(this.diagnostics,{status:'ready',binding:'source-bound',sourceEvents:bound.events.length,
      deployEvents:bound.events.filter(row=>row.eventKind==='spray-deploy').length,premiumEvents:bound.events.filter(row=>row.eventKind==='spray-premium').length,
      soundCues:bound.sounds.length,samples:instances.reduce((n,row)=>n+row.samples.length,0),referenceParticleBirths:instances.reduce((n,row)=>n+row.births,0),
      sourceSpriteKeys:[...new Set(instances.flatMap(row=>row.spriteKeys))],sourceNotMutated:true,
      seedPolicy:'FNV-1a of source event ID/component/channel; explicit viewer reference',
      clock:'observed packet tick -> normalized viewer time; no activation during seek'});
    return true;
  }
  releaseExcept(ids){
    for(const[id,entity]of this.entities)if(!ids.has(id)){
      entity.anchor.visible=false;this.entities.delete(id);if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);
    }
  }
  acquire(id,key){
    let entity=this.entities.get(id);
    if(entity?.key!==key){
      if(entity){this.entities.delete(id);entity.anchor.visible=false;if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}
      entity=this.free.get(key)?.pop();
      if(!entity){const sprite=this.bank.createPrepared(key),anchor=new THREE.Group();anchor.name='compiled-spray-source-effect';anchor.matrixAutoUpdate=false;anchor.add(sprite.root);this.group.add(anchor);entity={key,sprite,anchor};this.created.add(entity);}
      this.entities.set(id,entity);
    }
    return entity;
  }
  setFrame(frame,{map,camera,direction,enabled=this.enabled}={}){
    this.enabled=Boolean(enabled);
    const time=frame?.presentationTimeMs??frame?.timeMs??0,boundFrame=this.frameTimes.has(frame?.tick)&&this.frameTimes.get(frame.tick)===frame.timeMs;
    const eligible=this.enabled&&this.bound&&!this.disposed&&boundFrame&&frame?.preview!==true;
    const visuals=eligible?this.instances.flatMap(instance=>sampleSprayFxReference(instance,time)):[];
    this.group.visible=eligible;this.releaseExcept(new Set(visuals.map(plan=>plan.id)));
    Object.assign(this.diagnostics,{particles:0,visible:0,objects:{},activeEventIds:[],frameBound:boundFrame,frameTick:frame?.tick??null,presentationTimeMs:time});
    if(!eligible)return this.diagnostics;
    if(!Number.isFinite(time)||!camera?.isCamera||!map||!['row-down','row-up'].includes(direction))throw Error('Explicit Spray FX frame/map/camera/direction required');
    camera.updateMatrixWorld();const cameraBasis=particleCameraBasisFromViewer(camera.matrixWorldInverse.elements,direction),activeEvents=new Set();
    for(const[order,plan]of visuals.entries()){
      const entity=this.acquire(plan.id,plan.spriteKey),basis=plan.groundBasis?PARTICLE_GROUND_BASIS:cameraBasis;
      const world=nativeParticleWorldMatrix({basis,scaledEffectPosition:plan.scaledEffectPosition,parentScale:plan.parentScale,extraScale:plan.extraScale});
      const local=nativeParticleLocalMatrix({particleScale:plan.particleScale,angleDegrees:plan.angleDegrees,stretch:plan.stretch}),color=plan.color;
      entity.anchor.matrix.fromArray(particleWorldMatrixToViewer(world,map,direction));entity.anchor.matrixWorldNeedsUpdate=true;entity.anchor.visible=true;
      const[a,b,c,d,tx,ty]=local;entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.set(a,c,0,tx,b,d,0,ty,0,0,1,0,0,0,0,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
      entity.sprite.root.renderOrder=compiledPacketGroupOrder(plan.nativeLayer,order,visuals.length);
      const sampled=entity.sprite.sampleReference(plan.ageSeconds,{frames:{'':plan.rootFrame},tints:{'':[...color,0,0,0]}});
      entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,plan.nativeLayer);applyCompiledPacketDepthRange(node,plan.nativeLayer);node.material.polygonOffset=false;
        if(plan.blendOverrideStageBits===0x80)applyNativeScBlend(node.material,8);else if(plan.blendOverrideStageBits===0)applyNativeScBlend(node.material,0);
      }});
      entity.plan=plan;activeEvents.add(plan.eventId);this.diagnostics.particles++;
      this.diagnostics.objects[plan.id]={kind:plan.kind,eventId:plan.eventId,spriteKey:plan.spriteKey,objectId:plan.objectId,rootFrame:plan.rootFrame,ageSeconds:plan.ageSeconds,
        nativeLayer:plan.nativeLayer,groundBasis:plan.groundBasis,nativeWorldPosition:world.slice(12,15),viewerPosition:entity.anchor.matrix.elements.slice(12,15),localMatrix:local,color,draws:sampled.draws};
    }
    this.diagnostics.visible=this.diagnostics.particles;this.diagnostics.activeEventIds=[...activeEvents];this.diagnostics.pooledInstances=this.created.size;
    return this.diagnostics;
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;this.bound=false;this.preparation++;
    for(const entity of this.created){entity.anchor.removeFromParent();entity.sprite.dispose();}
    this.bank?.dispose();this.group.removeFromParent();this.entities.clear();this.free.clear();this.created.clear();this.instances=[];this.sourceEvents=[];this.sourceSounds=[];this.soundCues=this.sourceSounds;this.frameTimes.clear();
    Object.assign(this.diagnostics,{status:'disposed',particles:0,visible:0,objects:{},activeEventIds:[]});
  }
}
