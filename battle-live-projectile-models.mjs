import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';
import {nativeProjectileVisibility} from './battle-fx-timeline.mjs';
import {nativeProjectileModelZ} from './battle-fx-transform.mjs';
import {sampleProjectileModelAngle} from './battle-projectile-snapshot-angle.mjs';

const radians = Math.PI / 180;

function modelMatrix(model, position, map, direction, yaw=model.yaw) {
  // The generic SCW constructor 89a524 leaves its character-basis flag clear.
  // 6e4890 composes Rz(yaw) * Rx(pitch) * scale in native Z-up space.
  const c = Math.cos(yaw*radians), s = Math.sin(yaw*radians);
  const cp = Math.cos(model.pitch*radians), sp = Math.sin(model.pitch*radians), k = model.scale;
  return particleWorldMatrixToViewer([c*k,s*k,0,0, -s*cp*k,c*cp*k,sp*k,0, s*sp*k,-c*sp*k,cp*k,0,
    position.x,-position.y,nativeProjectileModelZ(position.z),1],map,direction);
}

export class LiveProjectileModels {
  constructor(scene, baseURL) {
    this.scene=scene;this.base=baseURL+'projectile-models/';this.loader=new GLTFLoader();
    this.materials=new BattleMaterials(this.base);this.templates=new Map();this.loading=new Map();this.failures=new Map();
    this.active=new Map();this.free=new Map();this.disposed=false;
    this.diagnostics={visible:0,animationRigs:0,objects:{},missing:{},pitchBasis:'consecutive received positions',animationClock:'first observed frame'};
  }

  async load(source) {
    if(this.templates.has(source)||this.disposed||Date.now()<(this.failures.get(source)??0))return;
    if(this.loading.has(source))return this.loading.get(source);
    const task=(async()=>{
      if(!this.manifest)this.manifest=this.materials.load().catch(error=>{this.manifest=null;throw error;});
      await this.manifest;if(this.disposed)return;
      const spec=this.materials.spec.models?.[source];
      if(!spec||!/^[-\w]+-[a-f\d]{12}\.glb\.gz$/i.test(spec.file))throw Error('Compiled projectile model is unavailable');
      const gltf=await this.loader.loadAsync(this.base+spec.file);
      gltf.animationRigOnly=spec.animationRigOnly===true;
      if(gltf.animationRigOnly&&(gltf.animations.length!==1||gltf.scene.getObjectByProperty('isMesh',true))){
        this.releaseTemplate(gltf);throw Error('Projectile animation rig source differs');
      }
      this.templates.set(source,gltf);
      if(this.disposed)return;
      try{await this.materials.apply(gltf.scene);}
      catch(error){this.releaseTemplate(gltf);this.templates.delete(source);throw error;}
      gltf.scene.traverse(node=>{
        if(!node.isMesh)return;
        for(const material of Array.isArray(node.material)?node.material:[node.material]){
          // 8b77a8 resolves diffuseTex; 8b82c4..8b82fc sets specialization 303
          // for a bound texture even on the gadget rocket's SHADOWMAP-only material.
          if(material.map&&material.userData.gameVariables?.textures?.diffuseTex&&!material.defines.DIFFUSE_TEX){
            material.defines.DIFFUSE_TEX=1;material.needsUpdate=true;
          }
        }
      });
      gltf.projectileReady=true;delete this.diagnostics.missing[source];
    })().catch(error=>{this.diagnostics.missing[source]=error.message;this.failures.set(source,Date.now()+5000);})
      .finally(()=>{this.loading.delete(source);if(this.disposed&&!this.loading.size)this.releaseAssets();});
    this.loading.set(source,task);return task;
  }

  prepare(frames) {
    const sources=new Set();
    for(const f of frames)for(const plan of f.projectileVisuals??[])if(plan.projectileModel)sources.add(plan.projectileModel.source);
    return Promise.all([...sources].map(source=>this.loading.get(source)??this.load(source)));
  }

  setFrame(frame,{map,direction},sprites) {
    this.diagnostics.visible=0;this.diagnostics.animationRigs=0;this.diagnostics.objects={};
    const bodies=frame?.projectileVisuals??[];
    const all=frame?.modelOnlyProjectiles?.length?bodies.concat(frame.modelOnlyProjectiles):bodies;
    const plans=frame?.preview===true?[]:all.filter(p=>p.projectileModel&&this.templates.get(p.projectileModel.source)?.projectileReady);
    if(!plans.length&&!this.active.size)return;
    const objects=new Map((frame?.objects??[]).map(o=>[o.objectId,o]));
    const wanted=new Map(plans.filter(p=>objects.get(p.objectId)?.position&&(p.modelOnly||sprites.entities.has(p.objectId)))
      .map(p=>[p.objectId,p.projectileModel.source]));
    for(const [id,item] of this.active)if(wanted.get(id)!==item.source){
      item.group.visible=false;this.active.delete(id);this.free.get(item.source).push(item);
    }
    const extra=Math.max(0,(frame?.presentationTimeMs??frame?.timeMs??0)-(frame?.timeMs??0))/1000;
    for(const plan of plans){
      const object=objects.get(plan.objectId),model=plan.projectileModel,sprite=sprites.entities.get(plan.objectId);
      if(!object?.position||(!plan.modelOnly&&!sprite))continue;
      let item=this.active.get(plan.objectId);
      if(!item){
        const gltf=this.templates.get(model.source);if(!this.free.has(model.source))this.free.set(model.source,[]);
        item=this.free.get(model.source).pop();
        if(!item){
          const root=cloneSkeleton(gltf.scene),group=new THREE.Group();group.name='projectile-scw';group.matrixAutoUpdate=false;group.add(root);this.scene.add(group);
          root.traverse(node=>{if(node.isMesh)applyNativeMainDepthRange(node,3);});
          const mixer=gltf.animations.length?new THREE.AnimationMixer(root):null;
          if(mixer)mixer.clipAction(gltf.animations[0]).play();item={source:model.source,group,root,mixer,rigOnly:gltf.animationRigOnly};
        }
        this.active.set(plan.objectId,item);
      }
      const hidden=plan.modelOnly?nativeProjectileVisibility({
        wireLifeState:plan.nativeLifeState,hideFaster:plan.hideFaster,isBeam:plan.isBeam,hideTimeMs:plan.hideTimeMs,
        ageSeconds:Math.fround(plan.referenceAgeSeconds+Math.fround(extra)),
        deathTimerSeconds:plan.referenceDeathTimerSeconds,deltaSeconds:extra
      }).hidden:sprite.hidden;
      item.group.visible=!hidden;if(hidden)continue;
      const yaw=model.snapshotAngle?90-sampleProjectileModelAngle(model.snapshotAngle,frame.presentationTimeMs??frame.timeMs):model.yaw;
      item.group.matrix.fromArray(modelMatrix(model,object.position,map,direction,yaw));item.group.matrixWorldNeedsUpdate=true;
      item.mixer?.setTime(plan.referenceAgeSeconds+extra);
      if(item.rigOnly)this.diagnostics.animationRigs++;else this.diagnostics.visible++;
      this.diagnostics.objects[plan.objectId]={source:model.source,yaw,pitch:model.pitch,scale:model.scale,
        ...(item.rigOnly?{animationRigOnly:true}:{})};
      if(sprites.diagnostics.objects[plan.objectId])sprites.diagnostics.objects[plan.objectId].modelSource=model.source;
    }
  }

  releaseTemplate(gltf) {
    gltf.scene.traverse(node=>{if(!node.isMesh)return;node.geometry?.dispose();node.skeleton?.dispose();
      for(const m of Array.isArray(node.material)?node.material:[node.material]){m?.map?.dispose();m?.dispose();}});
  }
  releaseAssets() {
    for(const gltf of this.templates.values())this.releaseTemplate(gltf);this.templates.clear();
    for(const value of this.materials.cache.values())Promise.resolve(value).then(t=>t?.dispose()).catch(()=>{});
    this.materials.cache.clear();
  }
  dispose() {
    this.disposed=true;
    for(const item of [...this.active.values(),...[...this.free.values()].flat()]){
      item.mixer?.stopAllAction();item.mixer?.uncacheRoot(item.root);item.root.traverse(n=>n.skeleton?.dispose());item.group.removeFromParent();
    }
    this.active.clear();this.free.clear();if(!this.loading.size)this.releaseAssets();
  }
}
