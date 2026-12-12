import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';

const version = '70.820.1';
const base = new URL('./fx-library/70.820.1/item-models/springboard/', import.meta.url).href;
const directions = [90, 270, 0, 180, 90, 0, 180, 270];
const fraction = value => Math.max(0, Math.min(1, value));

function boardDirection(object) {
  if (object.kind !== 'item') return;
  const id = object.resourceId;
  if (id >= 18000016 && id <= 18000023) return id - 18000016;
  if (id >= 18000058 && id <= 18000065) return id - 18000058;
}

function boardPose(wire) {
  if (!Number.isInteger(wire?.field_b4) || !Number.isInteger(wire.field_b8)) {
    return {clipFrame:0, layer:2, observed:false};
  }
  // ItemView drives the authored 30 fps clip from the item timer. The stop
  // branch resets to the source clip's start frame, including after a seek.
  if (wire.field_b4 === 1) return {clipFrame:30*fraction((19-wire.field_b8)/19), layer:2, observed:true};
  if (wire.field_b4 === 2) return {clipFrame:30+90*fraction((60-wire.field_b8)/60), layer:3, observed:true};
  return {clipFrame:0, layer:2, observed:true};
}

function boardMatrix(position, yaw, map, direction) {
  // ItemView sets an absolute yaw after construction. The camera applies
  // its own flip to the complete scene; the model keeps this world heading.
  const angle = yaw*Math.PI/180, c = 300*Math.cos(angle), s = 300*Math.sin(angle);
  return particleWorldMatrixToViewer([c,s,0,0,-s,c,0,0,0,0,300,0,
    position.x,-position.y,(position.z??0)*.6,1],map,direction);
}

class SpringboardModels {
  constructor(renderer) {
    this.renderer = renderer;
    this.loader = new GLTFLoader();
    this.materials = new BattleMaterials(base);
    this.templates = new Map();
    this.loading = new Map();
    this.instances = new Map();
    this.diagnostics = renderer.diagnostics.springboards = {objects:{}, loads:{}};
  }

  catalogue() {
    this.catalogueTask ??= Promise.all([fetch(base+'manifest.json').then(async response => {
      if (!response.ok) throw Error('Springboard catalogue HTTP '+response.status);
      const result = await response.json();
      if (result.assetVersion !== version) throw Error('Unexpected springboard asset version');
      return result;
    }),this.materials.load()]).then(([catalog]) => catalog).catch(error => {
      this.catalogueTask = null;
      throw error;
    });
    return this.catalogueTask;
  }

  async load(source, geo) {
    const gltf = await this.loader.loadAsync(base+geo.file);
    try {
      if (this.disposed) return;
      await this.materials.apply(gltf.scene);
      if (gltf.animations.length !== 1 || geo.animation?.frameRate !== 30 || geo.animation.keyframeCount !== 125) {
        throw Error('Unexpected springboard animation');
      }
      if (this.disposed) return;
      this.templates.set(source,gltf);
      this.diagnostics.loads[source] = 'ready';
      this.redraw();
    } finally {
      if (!this.templates.has(source)) this.releaseTemplate(gltf);
    }
  }

  redraw() {
    const renderer = this.renderer;
    if (!renderer.disposed && renderer.frame) {
      renderer.setFrame(renderer.frame);
      renderer.render();
    }
  }

  prepare(id) {
    if (this.requests?.has(id) || Date.now() < (this.retryAfter??0)) return;
    this.requests ??= new Set();
    this.requests.add(id);
    this.catalogue().then(catalog => {
      if (this.disposed) return;
      this.catalog = catalog;
      const source = catalog.items[id]?.source, geo = catalog.resources[source+'#all']?.geo;
      if (!source || geo?.source !== source) throw Error('Unknown springboard model '+id);
      if (this.templates.has(source)) return;
      if (!this.loading.has(source)) this.loading.set(source,this.load(source,geo).finally(() => this.loading.delete(source)));
      return this.loading.get(source);
    }).catch(error => {
      this.diagnostics.error = error.message;
      this.requests.delete(id);
      this.retryAfter = Date.now()+5000;
    });
  }

  create(object, source, template) {
    const group = new THREE.Group(), root = cloneSkeleton(template.scene);
    group.name = 'SpringBoard:'+object.objectId;
    group.matrixAutoUpdate = false;
    group.add(root);
    const mixer = new THREE.AnimationMixer(root), action = mixer.clipAction(template.animations[0]);
    action.setLoop(THREE.LoopOnce,1);
    action.clampWhenFinished = true;
    action.play();
    action.paused = true;
    const item = {group,root,mixer,action,source};
    this.renderer.scene.add(group);
    this.instances.set(object.objectId,item);
    return item;
  }

  update(frame) {
    const present = new Set(), report = {};
    const objects = frame?.preview || frame?.complete === false ? [] : frame?.objects??[];
    for (const object of objects) {
      const direction = boardDirection(object);
      if (direction === undefined || !Number.isFinite(object.position?.x) || !Number.isFinite(object.position?.y)) continue;
      const id = object.objectId, source = this.catalog?.items[object.resourceId]?.source, template = this.templates.get(source);
      present.add(id);
      let item = this.instances.get(id);
      if (item && item.source !== source) {this.remove(id); item = null;}
      if (!template) {
        this.prepare(object.resourceId);
        report[id] = {representation:'source-item-model-pending',visible:false};
        continue;
      }
      item ??= this.create(object,source,template);
      const pose = boardPose(object.fxState?.wire), yaw = directions[direction];
      item.group.matrix.fromArray(boardMatrix(object.position,yaw,this.renderer.map,this.renderer.mapYDirection));
      item.group.matrixWorldNeedsUpdate = true;
      if (item.layer !== pose.layer) {
        item.root.traverse(node => {if (node.isMesh) {node.renderOrder = pose.layer; applyNativeMainDepthRange(node,pose.layer);}});
        item.layer = pose.layer;
      }
      item.action.time = pose.clipFrame/30;
      item.mixer.update(0);
      report[id] = {representation:'source-item-model',visible:true,modelSource:source,yawDegrees:yaw,...pose};
    }
    for (const id of this.instances.keys()) if (!present.has(id)) this.remove(id);
    this.diagnostics.objects = report;
    return report;
  }

  remove(id) {
    const item = this.instances.get(id);
    item.group.removeFromParent();
    item.mixer.stopAllAction();
    item.mixer.uncacheRoot(item.root);
    item.root.traverse(node => node.skeleton?.dispose());
    this.instances.delete(id);
  }

  releaseTemplate(gltf) {
    gltf.scene.traverse(node => {
      node.geometry?.dispose();
      node.skeleton?.dispose();
      for (const material of [node.material].flat()) material?.dispose();
    });
  }

  dispose() {
    this.disposed = true;
    for (const id of this.instances.keys()) this.remove(id);
    for (const template of this.templates.values()) this.releaseTemplate(template);
    this.templates.clear();
    for (const value of this.materials.cache.values()) Promise.resolve(value).then(texture => texture?.dispose()).catch(() => {});
    this.materials.cache.clear();
  }
}

export function updateSpringboards(renderer,frame) {
  if (!renderer.springboards) {
    if (renderer.live?.scene?.assetVersion !== version || !frame?.objects?.some(object => boardDirection(object) !== undefined)) return;
    renderer.springboards = new SpringboardModels(renderer);
  }
  return renderer.springboards.update(frame);
}
