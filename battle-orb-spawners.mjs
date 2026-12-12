import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';

const mineId = 18000006;
const isMine = object => object?.kind === 'item' && object.resourceId === mineId;
const catalogues = new Map();

function catalogue(base) {
  if (!catalogues.has(base)) {
    catalogues.set(base, fetch(base + 'manifest.json').then(response => {
      if (!response.ok) throw Error('OrbSpawner catalogue HTTP ' + response.status);
      return response.json();
    }).catch(error => {catalogues.delete(base); throw error;}));
  }
  return catalogues.get(base);
}

/** ItemView 868f60..8692b4 (OrbSpawner, ItemData type 5): with the next (+a8) and previous (+ac)
 * spawn ticks, frame = clamp((2 * fmod((tick - prev) / (next - prev) + 0.95, 1) - 1) * last, 0, last):
 * the glow clip runs through the second half of each spawn interval and ends just after the gem
 * appears. Without a next spawn tick (or when it is not received) the clip rests on its last frame. */
export function orbSpawnerGlowFrame(wire, tick, last) {
  const next = wire?.field_a8, previous = wire?.field_ac;
  if (!Number.isInteger(next) || next === 0 || !Number.isInteger(previous) || next === previous || !Number.isInteger(tick)) return last;
  const progress = Math.fround(Math.fround(tick - previous) / Math.fround(next - previous)) + 0.95;
  const share = Math.fround(progress % 1), scaled = Math.fround((share + share - 1) * last);
  return scaled < 0 ? 0 : scaled > last ? last : scaled;
}

function releaseModel(root) {
  const owned = new Set();
  root?.traverse(node => {
    if (node.skeleton) owned.add(node.skeleton);
    if (node.geometry) owned.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
      owned.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) owned.add(value);
      for (const uniform of Object.values(material.uniforms ?? {})) if (uniform.value?.isTexture) owned.add(uniform.value);
    }
  });
  for (const resource of owned) resource.dispose();
}

export class BattleOrbSpawners {
  constructor(parent, version, definition, environmentFlip) {
    this.parent = parent; this.version = version; this.definition = definition; this.environmentFlip = environmentFlip;
    this.instances = new Map(); this.diagnostics = {status:'idle', theme:definition.theme, visible:0};
  }
  prepare() {
    this.task ??= this.load().catch(error => {
      if (!this.disposed) Object.assign(this.diagnostics, {status:'unavailable', reason:error.message});
      return false;
    });
    return this.task;
  }
  async load() {
    if (!/^\d+\.\d+\.\d+$/.test(this.version)) throw Error('Unknown OrbSpawner asset version');
    this.diagnostics.status = 'loading';
    const base = new URL('./terrain/orb-spawner/' + this.version + '/', import.meta.url).href;
    const catalog = await catalogue(base);
    if (this.disposed) return false;
    if (catalog.assetVersion !== this.version || catalog.resourceId !== mineId) throw Error('OrbSpawner catalogue identity differs');
    const name = catalog.themes[this.definition.theme];
    const geo = catalog.resources[name + '#all']?.geo;
    if (!geo || geo.source !== name || !/^[\w.-]+\.glb\.gz$/.test(geo.file)) throw Error('OrbSpawner model unavailable for ' + this.definition.theme);
    const materials = new BattleMaterials(base, {yUpClipPlane:true});
    await materials.load();
    if (this.disposed) return false;
    const manager = new THREE.LoadingManager();
    manager.addHandler(/^rtt-[\w.-]+\.png$/i, new THREE.TextureLoader(manager));
    const gltf = await new GLTFLoader(manager).loadAsync(base + geo.file), model = gltf.scene;
    this.clip = gltf.animations[0] ?? null;
    try {
      if (this.disposed) return false;
      await materials.apply(model);
      if (this.disposed) return false;
      let meshes = 0;
      model.traverse(node => {if (node.isMesh && node.geometry?.attributes.position?.count) meshes++;});
      if (!meshes) throw Error('OrbSpawner model has no meshes');
      materials.setPresentationOffset(model, [-this.definition.width/2, 0, -this.definition.height/2]);
      this.template = model;
      Object.assign(this.diagnostics, {status:'ready', source:name, file:geo.file, meshes});
      return true;
    } finally {
      if (this.template !== model) releaseModel(model);
    }
  }
  setFrame(frame) {
    const present = new Set();
    if (frame && !frame.preview && frame.complete !== false) for (const object of frame.objects ?? []) {
      if (!isMine(object) || !Number.isFinite(object.position?.x) || !Number.isFinite(object.position?.y)) continue;
      if (!this.template) {void this.prepare(); continue;}
      let root = this.instances.get(object.objectId);
      if (!root) {
        root = new THREE.Group(); root.name = 'OrbSpawner:' + object.objectId;
        const model = cloneSkeleton(this.template); root.add(model);
        model.traverse(node => {if (node.isMesh) {node.renderOrder = 0; applyNativeMainDepthRange(node, 0);}});
        this.parent.add(root); this.instances.set(object.objectId, root);
        // 8663e4..866438 -> 89a5b8..89a5e8. GroundLow, 300 native units/model unit,
        // and generated-shadow models start at world Z=0. The terrain parent is Z-up.
        root.scale.setScalar(300); root.rotation.z = this.environmentFlip ? Math.PI : 0;
        if (this.clip) {
          root.userData.mixer = new THREE.AnimationMixer(model);
          root.userData.action = root.userData.mixer.clipAction(this.clip);
          root.userData.action.play(); root.userData.action.paused = true;
        }
      }
      root.position.set(object.position.x, -object.position.y, 0);
      const action = root.userData.action;
      if (action) {
        const keys = this.clip.tracks[0]?.times.length ?? 0, last = Math.max(0, keys - 1);
        const frameIndex = orbSpawnerGlowFrame(object.fxState?.wire, frame.tick, last);
        action.time = last > 0 ? frameIndex / last * this.clip.duration : 0;
        root.userData.mixer.update(0);
        root.userData.glowFrame = frameIndex;
      }
      present.add(object.objectId);
    }
    for (const [id,root] of this.instances) if (!present.has(id)) {
      root.removeFromParent(); root.traverse(node => node.skeleton?.dispose()); this.instances.delete(id);
    }
    this.diagnostics.visible = this.instances.size;
  }
  // 0x8663e4..0x866438: the mine model's angle is 180 while the map is flipped (global 0x1519990).
  setEnvironmentFlip(flip) {
    this.environmentFlip = Boolean(flip);
    for (const root of this.instances.values()) root.rotation.z = this.environmentFlip ? Math.PI : 0;
  }
  has(object) {return isMine(object) && this.instances.get(object.objectId)?.visible === true;}
  dispose() {
    this.disposed = true; this.setFrame(null); releaseModel(this.template); this.template = null;
  }
}
