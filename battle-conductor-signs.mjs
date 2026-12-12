import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';
import {nativeCharacterWorldZ} from './battle-carryable.mjs';

const version = '70.820.1';
const modelBase = new URL('./fx-library/70.820.1/item-models/conductor-sign/',import.meta.url).href;
const mainLayer = 3; // 866344 maps the items_skin Object packet (4) through the main-scene layer table.
const frameRate = 30;

export function isConductorSign(object, defaultAppearance) {
  return object?.kind === 'item' && (object.resourceId === 18000140 ||
    defaultAppearance === true && [18000141,18000142,18000143].includes(object.resourceId));
}

function signSide(scene, frame, object) {
  // The item constructor 865a14 picks SCW or SCWEnemy once. The ordinary
  // 850c90 branch compares effective owner team to battle+e4.
  if (scene?.gameMode === 83 && scene.observerContext?.ownPlayerIndex === -1 && Number.isInteger(object.teamIndex))
    return object.teamIndex === 0 ? 'blue' : 'red';
  const context = frame.projectileContext;
  if (context?.teamPolicy !== 'native-non-br' || !Number.isInteger(context.viewTeam) || !Number.isInteger(object.teamIndex)) return null;
  const override = context.playerTeamOverrides?.[object.playerIndex];
  if (!Number.isInteger(override) && scene?.roster?.some(p=>p.playerIndex === object.playerIndex)) return null;
  const team = Number.isInteger(override) && override !== -1 ? override : object.teamIndex;
  return team === context.viewTeam ? 'blue' : 'red';
}

function previousFrameIndex(frames, tick) {
  let lo = 0, hi = frames.length;
  while (lo < hi) {
    const middle = Math.floor((lo+hi)/2);
    if (frames[middle].tick < tick) lo = middle+1;
    else hi = middle;
  }
  return lo-1;
}

export function conductorSignPose(object, frame, frames, index) {
  const wire = object.fxState?.wire, signal = wire?.flag_110;
  if (typeof signal !== 'boolean' || !Number.isInteger(wire.field_d4) || wire.field_d4 < 0 || wire.field_d4 > 1023) return null;
  // 8674c4 initializes the model at frame 10. 86b748..b7a0 changes its
  // play-once interval on a flag edge. 86e498 clamps the requested 25 to 20.
  const begin = signal ? 10 : 0, end = signal ? 20 : 10;
  const time = frame.presentationTimeMs ?? frame.timeMs;
  let first = frame.timeMs, changed = false;
  for (let i=index;i>=0 && time-first < (end-begin)*1000/frameRate;i--) {
    const earlier = frames[i];
    const old = earlier.objects?.find(o=>o.objectId===object.objectId && o.resourceId===object.resourceId);
    if (earlier.complete===false || !old || typeof old.fxState?.wire?.flag_110 !== 'boolean') break;
    if (old.fxState.wire.flag_110 !== signal) {changed = true;break;}
    first = earlier.timeMs;
  }
  const clipFrame = signal || changed ? Math.min(end,begin+Math.max(0,time-first)*frameRate/1000) : 10;
  return {signal,clipFrame,yawDegrees:-(wire.field_d4+180)};
}

export function conductorSignMatrix(position, yawDegrees, map, direction) {
  const radians=yawDegrees*Math.PI/180, c=300*Math.cos(radians), s=300*Math.sin(radians);
  // 89a5b8 creates the model at 300 world units per GLB unit.
  // 86a50c..86a568 applies the native final translation Z coefficient every update.
  return particleWorldMatrixToViewer([c,s,0,0,-s,c,0,0,0,0,300,0,
    position.x,-position.y,nativeCharacterWorldZ(position.z ?? 0),1],map,direction);
}

class ConductorSignModels {
  constructor(renderer) {
    this.renderer=renderer;this.loader=new GLTFLoader();this.materials=new BattleMaterials(modelBase);
    this.templates=new Map();this.instances=new Map();this.retryAt=0;
    this.diagnostics={status:'idle',visible:0,objects:{}};
    renderer.diagnostics.conductorSigns=this.diagnostics;
  }

  prepare() {
    if (this.task || this.disposed || Date.now()<this.retryAt) return;
    this.diagnostics.status='loading';
    this.task=this.load().then(()=>{
      if(this.disposed)return;
      this.diagnostics.status='ready';delete this.diagnostics.error;
      const current=this.renderer.frame;
      if(current&&!this.renderer.disposed){this.update(current);this.renderer.render();}
    }).catch(error=>{
      this.diagnostics.status='unavailable';this.diagnostics.error=error.message;this.retryAt=Date.now()+5000;
    }).finally(()=>{this.task=null;if(this.disposed)this.releaseTemplates();});
  }

  async load() {
    const [response]=await Promise.all([fetch(modelBase+'manifest.json'),this.materials.load()]);
    if(!response.ok)throw Error('ConductorSign manifest HTTP '+response.status);
    const manifest=await response.json();
    if(manifest.assetVersion!==version || manifest.resourceId!==18000140)throw Error('Unknown ConductorSign model version');
    const loaded=await Promise.allSettled(['blue','red'].map(async side=>{
      if(this.templates.has(side))return;
      const source=manifest.models[side], data=manifest.resources[source+'#all']?.geo;
      if(!data || data.source!==source || data.animation?.frameRate!==frameRate || data.animation?.keyframeCount!==21)throw Error('Invalid ConductorSign '+side+' model');
      const gltf=await this.loader.loadAsync(modelBase+data.file);
      const template={source,file:data.file,gltf,meshes:0};this.templates.set(side,template);
      try{
        await this.materials.apply(gltf.scene);
        gltf.scene.traverse(node=>{if(node.isMesh&&node.geometry?.attributes.position?.count)template.meshes++;});
        if(!template.meshes || gltf.animations.length!==1)throw Error('ConductorSign model geometry or pose clip unavailable');
      }catch(error){this.templates.delete(side);this.releaseTemplate(template);throw error;}
    }));
    const failed=loaded.find(result=>result.status==='rejected');if(failed)throw failed.reason;
  }

  create(object, side) {
    const t=this.templates.get(side);if(!t)return null;
    const root=cloneSkeleton(t.gltf.scene),group=new THREE.Group();group.name='ConductorSign:'+object.objectId;group.matrixAutoUpdate=false;group.add(root);
    root.traverse(node=>{if(node.isMesh){applyNativeMainDepthRange(node,mainLayer);node.userData.generatedItemShadow=true;}});
    const mixer=new THREE.AnimationMixer(root),action=mixer.clipAction(t.gltf.animations[0]);
    action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;
    const item={group,root,mixer,action,side,source:t.source,meshes:t.meshes,resourceId:object.resourceId};
    this.renderer.scene.add(group);this.instances.set(object.objectId,item);return item;
  }

  update(frame) {
    const renderer=this.renderer,scene=renderer.live?.scene, frames=renderer.live?.ticks ?? [];
    if(this.scene!==scene || this.lastTick>frame.tick){this.clearInstances();this.scene=scene;}
    this.lastTick=frame.tick;
    const report={},present=new Set(),shadowRoots=[],shadowState=[];let index;
    if(!frame.preview && frame.complete!==false)for(const object of frame.objects??[]) {
      if(!isConductorSign(object,scene?.defaultAppearance))continue;
      const id=object.objectId;present.add(id);
      let current=this.instances.get(id);
      if(current && current.resourceId!==object.resourceId){this.remove(id);current=null;}
      const side=current?.side ?? signSide(scene,frame,object);
      index??=previousFrameIndex(frames,frame.tick);
      const pose=conductorSignPose(object,frame,frames,index);
      const row=report[id]={representation:'source-item-model-pending',visible:false,side};
      if(this.diagnostics.status!=='ready')this.prepare();
      if(!side || !pose || !object.position || !Number.isFinite(object.position.x)||!Number.isFinite(object.position.y)){
        row.reason=!side?'team-context-unavailable':!pose?'item-state-unavailable':'position-unavailable';
        if(current)current.group.visible=false;continue;
      }
      if(this.diagnostics.status!=='ready'){row.reason=this.diagnostics.error??'model-loading';continue;}
      current??=this.create(object,side);if(!current)continue;
      current.group.matrix.fromArray(conductorSignMatrix(object.position,pose.yawDegrees,renderer.map,renderer.mapYDirection));current.group.matrixWorldNeedsUpdate=true;
      current.action.time=pose.clipFrame/frameRate;current.mixer.update(0);current.group.visible=true;
      shadowRoots.push(current.group);
      shadowState.push([id,current.source,object.position.x,object.position.y,object.position.z??0,pose.yawDegrees,pose.clipFrame].join(','));
      Object.assign(row,{representation:'source-item-model',visible:true,modelSource:current.source,mainLayer,meshes:current.meshes,...pose});
    }
    for(const id of this.instances.keys())if(!present.has(id))this.remove(id);
    this.generatedShadows={roots:shadowRoots,key:shadowState.join('|')};
    this.diagnostics.objects=report;this.diagnostics.visible=Object.values(report).filter(r=>r.visible).length;
    return report;
  }

  remove(id) {
    const item=this.instances.get(id);if(!item)return;
    item.group.removeFromParent();item.mixer.stopAllAction();item.mixer.uncacheRoot(item.root);item.root.traverse(n=>n.skeleton?.dispose());this.instances.delete(id);
  }
  clearInstances(){for(const id of this.instances.keys())this.remove(id);}
  releaseTemplate(t){t.gltf.scene.traverse(node=>{if(node.isMesh){node.geometry?.dispose();node.skeleton?.dispose();for(const m of Array.isArray(node.material)?node.material:[node.material])m?.dispose();}});}
  releaseTemplates(){for(const t of this.templates.values())this.releaseTemplate(t);this.templates.clear();for(const value of this.materials.cache.values())Promise.resolve(value).then(t=>t?.dispose()).catch(()=>{});this.materials.cache.clear();}
  dispose(){this.disposed=true;this.clearInstances();if(!this.task)this.releaseTemplates();}
}

export function updateConductorSigns(renderer,frame) {
  if(!frame){const signs=renderer.conductorSigns;if(signs){signs.clearInstances();signs.generatedShadows={roots:[],key:''};signs.diagnostics.visible=0;signs.diagnostics.objects={};}return null;}
  if(!renderer.conductorSigns){
    const scene=renderer.live?.scene;
    if(scene?.assetVersion!==version || frame.preview || !frame.objects?.some(o=>isConductorSign(o,scene.defaultAppearance)))return null;
    renderer.conductorSigns=new ConductorSignModels(renderer);
  }
  return renderer.conductorSigns.update(frame);
}
