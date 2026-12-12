import {sha256Hex} from './battle-digest.mjs';
import {buildCharacterLifecycleEvents} from './battle-character-lifecycle.mjs';
import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleScSprites,applyNativeScBlend} from './battle-sc-sprites.mjs';
import {buildAreaCompiledEvents} from './battle-compiled-timeline.mjs';
import {buildProjectileTerminalEvents} from './battle-projectile-terminal-timeline.mjs';
import {buildProjectileTrailEvents} from './battle-projectile-trail-timeline.mjs';
import {buildCharacterCompiledEvents} from './battle-character-timeline.mjs';
import {referenceCharacterModelAngle,CHARACTER_PARENT_ANGLE_REFERENCE} from './battle-character-visual-reference.mjs';
import {compiledFxDepthPolicy} from './battle-compiled-depth.mjs';
import {compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';
import {buildCompiledAreaReference,compiledAreaSample} from './battle-compiled-simulation.mjs';
import {nativeParticleTailWorld} from './battle-otis-liquid-tail.mjs';
import {nativeCompiledClipMatrices,nativeParticleWorldMatrix,nativeParticleLocalMatrix,particleWorldMatrixToViewer,
  particleCameraBasisFromViewer,PARTICLE_GROUND_BASIS} from './battle-particle-placement.mjs';

// (objectId, boneName) -> viewer-space [dx,dy,dz] from the owner's model origin to that bone, or null.
let compiledBoneResolver=null;
export function setCompiledBoneResolver(resolver){compiledBoneResolver=typeof resolver==='function'?resolver:null;}

export class BattleCompiledEffects{
  constructor(scene,manifest,{enabled=false,terminalEnabled=false,trailEnabled=false,characterEnabled=false,modelManifest}={}){
    this.scene=scene;this.manifest=manifest;this.modelManifest=modelManifest;this.enabled=enabled;this.terminalEnabled=terminalEnabled;this.trailEnabled=trailEnabled;this.characterEnabled=characterEnabled;this.bank=new BattleScSprites(manifest);this.entities=new Map();this.free=new Map();this.created=new Set();this.ready=false;this.instances=[];this.frameTimes=new Map();
    this.sourceEvents=[];
    this.diagnostics={status:enabled?'unprepared':'disabled',scope:'compiled area source effects with explicit reference seed and 60 Hz updates',
      originalSeedsRecovered:false,originalRenderCadenceRecovered:false,originalCameraRecovered:false,nativeLayerParityVerified:false,
      particlePlacementKernelsVerified:true,compiledMovieClipPlacement:'native non-targeted no-3D-parent branch',
      environmentFlip:'explicit false reference, independent of viewer map row orientation',
      depthPolicy:'Battle +778 LESS 0..4 / +768 ALWAYS 5..6; no depth writes',
      nativeLateLayerComparisonVerified:true,fullPassOrderingRecovered:false,
      actorPacketOrderingVerified:true,compiledDepthRangeVerified:true};
  }
  async profile(){
    if(!this.profileTask)this.profileTask=(async()=>{
      const file=this.manifest.emitterProfileFile,identity=this.manifest.files[file];if(!identity||file!=='effect-profile.json')throw Error('Verified local compiled profile required');
      const response=await fetch('/fx/'+file);if(!response.ok)throw Error('Compiled profile HTTP '+response.status);const bytes=await response.arrayBuffer();
      const hash=await sha256Hex(bytes);
      if(hash!==identity.sha256)throw Error('Compiled profile source hash mismatch');
      return JSON.parse(new TextDecoder().decode(bytes));
    })();return this.profileTask;
  }
  async characterProfile(){
    if(!this.characterProfileTask)this.characterProfileTask=(async()=>{
      const descriptor=this.manifest.characterAttack,file=descriptor?.profileFile,identity=this.manifest.files[file];
      if(file!=='character/plan-profile.json'||!identity||descriptor.profileSha256!==identity.sha256)throw Error('Verified Character FX profile required');
      const response=await fetch('/fx/'+file);if(!response.ok)throw Error('Character profile HTTP '+response.status);const bytes=await response.arrayBuffer();
      const hash=await sha256Hex(bytes);
      if(hash!==identity.sha256)throw Error('Character FX profile hash mismatch');return JSON.parse(new TextDecoder().decode(bytes));
    })();return this.characterProfileTask;
  }
  async lifecyclePlan(kind){
    const descriptor=kind==='death'?this.manifest.characterDeath:this.manifest.mortisCharge,file=descriptor?.cuePlanFile;if(!file)return null;
    const identity=this.manifest.files[file];if(!identity||!['death/cue-plan.json','mortis/charge-use-event-plan.json'].includes(file))throw Error('Verified lifecycle cue plan required');
    if(!this.lifecycleTasks)this.lifecycleTasks={};
    if(!this.lifecycleTasks[file])this.lifecycleTasks[file]=(async()=>{const response=await fetch('/fx/'+file);if(!response.ok)throw Error('Lifecycle plan HTTP '+response.status);const bytes=await response.arrayBuffer();
      if(await sha256Hex(bytes)!==identity.sha256)throw Error('Lifecycle plan source hash differs');return JSON.parse(new TextDecoder().decode(bytes));})();
    return this.lifecycleTasks[file];
  }
  async prepare(timeline,{parentModelAngleForObject=referenceCharacterModelAngle,parentAnglePolicy=CHARACTER_PARENT_ANGLE_REFERENCE}={}){
    const generation=this.prepareGeneration=(this.prepareGeneration??0)+1;
    this.releaseExcept(new Set());this.ready=false;this.instances=[];this.sourceEvents=[];this.frameTimes.clear();
    if(!this.enabled)return;
    const profile=await this.profile(),events=buildAreaCompiledEvents(timeline,this.manifest,profile);
    if(events.status==='recording-not-bound'){this.diagnostics.status='recording-not-bound';return;}
    const terminal=this.terminalEnabled||this.trailEnabled?buildProjectileTerminalEvents(timeline,this.manifest):{events:[],unsupported:[],status:'disabled'};
    const trails=this.trailEnabled?buildProjectileTrailEvents(timeline,this.manifest,profile,terminal):{events:[],unsupported:[],status:'disabled'};
    const character=this.characterEnabled&&this.manifest.characterAttack?buildCharacterCompiledEvents(timeline,this.manifest,await this.characterProfile(),this.modelManifest,
      {visualReady:true,scheduledEffectMode:false,viewRetainsDeadVisual:false,hasActorOnRemoval:true,
        parentModelAngleForObject,parentAnglePolicy}):{events:[],unsupported:[],status:this.characterEnabled?'source-unavailable':'disabled'};
    const lifecycle=buildCharacterLifecycleEvents(timeline,profile,{deathPlan:await this.lifecyclePlan('death'),mortisPlan:await this.lifecyclePlan('mortis')});
    const allEvents=[...events.events,...(this.terminalEnabled?terminal.events:[]),...trails.events,...character.events,...lifecycle.events].sort((a,b)=>a.startTimeMs-b.startTimeMs||a.eventId.localeCompare(b.eventId));
    this.sourceEvents=allEvents;
    const unsupported=[...events.unsupported,...terminal.unsupported,...trails.unsupported,...character.unsupported,...lifecycle.unsupported],keys=new Set();
    // The 60 Hz reference caches take seconds for a whole match; yield every ~12 ms so the
    // page (loading UI, input) stays responsive. A newer prepare() supersedes this one.
    if(this.prepareGeneration!==generation)return;let sliceStart=performance.now();
    for(const event of allEvents){
      if(performance.now()-sliceStart>12){await new Promise(resolve=>setTimeout(resolve,0));if(this.prepareGeneration!==generation)return;sliceStart=performance.now();}
      try{const instance=buildCompiledAreaReference(event,profile,this.manifest,{environmentFlip:false});this.instances.push(instance);instance.spriteKeys.forEach(key=>keys.add(key));}
      catch(error){if(error.message!=='Compiled area outside the audited default context')throw error;unsupported.push({eventId:event.eventId,effectName:event.effectName,reason:error.message});}
    }
    await Promise.all([...keys].map(key=>this.bank.prepare(key)));this.frameTimes=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));this.ready=true;
    Object.assign(this.diagnostics,{status:'ready',scope:'compiled area, projectile terminal/trails and optional Character effects with explicit reference seed and 60 Hz updates',
      sourceEvents:allEvents.length,areaEvents:events.events.length,terminalEvents:this.terminalEnabled?terminal.events.length:0,trailEvents:trails.events.length,characterEvents:character.events.length,
      terminalSelection:{status:terminal.status,counts:terminal.counts,untriggered:terminal.untriggered},trailSelection:{status:trails.status,counts:trails.counts},
      characterSelection:{status:character.status,counts:character.counts,referenceContext:character.referenceContext},supportedEvents:this.instances.length,unsupported,
      lifecycleSelection:{status:lifecycle.status,counts:lifecycle.counts,referenceContext:lifecycle.referenceContext},
      samples:this.instances.reduce((sum,row)=>sum+row.samples.length,0),referenceParticleBirths:this.instances.reduce((sum,row)=>sum+row.births,0),
      cachedVisualStates:this.instances.reduce((sum,row)=>sum+row.samples.reduce((n,s)=>n+s.visualCount,0),0),sourceSpriteKeys:[...keys],
      seedPolicy:'FNV-1a of observed event, component index and independent physics/render channel; viewer reference only'});
  }
  releaseExcept(ids){for(const [id,entity]of this.entities)if(!ids.has(id)){entity.anchor.visible=false;this.entities.delete(id);if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}}
  acquire(id,key){
    let entity=this.entities.get(id);
    if(entity?.key!==key){
      if(entity){this.entities.delete(id);entity.anchor.visible=false;if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}
      entity=this.free.get(key)?.pop();
      if(!entity){const sprite=this.bank.createPrepared(key),anchor=new THREE.Group();anchor.name='compiled-area-source-effect';anchor.matrixAutoUpdate=false;anchor.add(sprite.root);this.scene.add(anchor);entity={key,sprite,anchor};this.created.add(entity);}
      this.entities.set(id,entity);
    }
    return entity;
  }
  setFrame(frame,{map,camera,direction,cameraFlip=false,roundEndTimeMs}){
    const time=frame?.presentationTimeMs??frame?.timeMs??0;
    const boundFrame=this.frameTimes.has(frame?.tick)&&this.frameTimes.get(frame.tick)===frame.timeMs;
    // Effects authored with Follow Bone sit on that bone of their owner's model (resolver set by the renderer).
    const boneOffsets=new Map();
    const visuals=this.ready&&boundFrame&&frame?.preview!==true?this.instances.flatMap(instance=>{
      const plans=compiledAreaSample(instance,instance.event.atRoundEndPresentationTime&&Number.isFinite(roundEndTimeMs)?roundEndTimeMs:time);
      const owner=instance.event.loopOwner??instance.event.objectId;
      if(instance.followBone&&plans.length&&compiledBoneResolver&&owner!=null){
        const offset=compiledBoneResolver(owner,instance.followBone);
        if(offset)for(const plan of plans)boneOffsets.set(plan.id,offset);
      }
      return plans;
    }):[];
    this.releaseExcept(new Set(visuals.map(plan=>plan.id)));this.diagnostics.objects={};this.diagnostics.particles=0;this.diagnostics.movieclips=0;
    camera.updateMatrixWorld();const cameraBasis=particleCameraBasisFromViewer(camera.matrixWorldInverse.elements,direction);
    for(const [order,plan]of visuals.entries()){
      const entity=this.acquire(plan.id,plan.spriteKey),basis=plan.groundBasis?PARTICLE_GROUND_BASIS:cameraBasis;
      let world,local,color,screenAngle;
      if(plan.kind==='compiled-particle'){
        world=plan.liquidTail?nativeParticleTailWorld(basis,plan):nativeParticleWorldMatrix({basis,scaledEffectPosition:plan.scaledEffectPosition,parentScale:plan.parentScale,extraScale:plan.extraScale,fixedXY:plan.fixedXY});
        const angleDegrees=cameraFlip?(plan.flippedParticleAngle??plan.angleDegrees):plan.angleDegrees;
        local=nativeParticleLocalMatrix({particleScale:plan.particleScale,angleDegrees,stretch:plan.stretch});color=plan.color;this.diagnostics.particles++;
      }else{
        // 85d450 adjusts followed clips. The fixed primary factory uses c44cd4 at creation.
        screenAngle=plan.angleDegrees+((plan.cameraAdjustedAreaAngle||plan.cameraAdjustedInitialAngle)&&cameraFlip?180:0);
        const matrices=nativeCompiledClipMatrices({basis,effectPosition:plan.effectPosition,scale:plan.scale,parentScale:plan.parentScale,extraScale:plan.extraScale,angleDegrees:screenAngle});
        world=matrices.world;local=matrices.local;color=[1,1,1,plan.alpha];this.diagnostics.movieclips++;
      }
      entity.anchor.matrix.fromArray(particleWorldMatrixToViewer(world,map,direction));entity.anchor.matrixWorldNeedsUpdate=true;entity.anchor.visible=true;
      const boneOffset=boneOffsets.get(plan.id);
      if(boneOffset){const e=entity.anchor.matrix.elements;e[12]+=boneOffset[0];e[13]+=boneOffset[1];e[14]+=boneOffset[2];}
      const [a,b,c,d,tx,ty]=local;entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.set(a,c,0,tx,b,d,0,ty,0,0,1,0,0,0,0,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
      entity.sprite.root.renderOrder=compiledPacketGroupOrder(plan.nativeLayer,order,visuals.length);
      const sampled=entity.sprite.sampleReference(plan.ageSeconds,{frames:{'':plan.rootFrame},tints:{'':[...color,0,0,0]}});
      entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,plan.nativeLayer);applyCompiledPacketDepthRange(node,plan.nativeLayer);node.material.polygonOffset=false;
        if(plan.blendOverrideStageBits===0x80)applyNativeScBlend(node.material,8);else if(plan.blendOverrideStageBits===0)applyNativeScBlend(node.material,0);}});
      entity.plan=plan;
      this.diagnostics.objects[plan.id]={kind:plan.kind,spriteKey:plan.spriteKey,objectId:plan.objectId,rootFrame:plan.rootFrame,ageSeconds:plan.ageSeconds,
        nativeLayer:plan.nativeLayer,groundBasis:plan.groundBasis,nativeWorldPosition:world.slice(12,15),localMatrix:local,color,draws:sampled.draws,
        ...(plan.cameraAdjustedAreaAngle?{areaParentAngle:plan.angleDegrees,nativeScreenAngle:screenAngle}:{})};
    }
    this.diagnostics.pooledInstances=this.created.size;
  }
  dispose(){for(const entity of this.created){entity.anchor.removeFromParent();entity.sprite.dispose();}this.bank.dispose();this.entities.clear();this.created.clear();this.free.clear();this.instances=[];this.sourceEvents=[];}
}

export function applyCompiledFxDepth(material,layer){
  const policy=compiledFxDepthPolicy(layer);material.depthTest=policy.depthTest;material.depthWrite=policy.depthWrite;
  material.depthFunc=policy.glDepthFunction===0x207?THREE.AlwaysDepth:THREE.LessDepth;
  material.userData.compiledDepthPolicy=policy;
}
