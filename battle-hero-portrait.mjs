import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {NativeScPainter} from '/assets/native-sc-painter.mjs';
import {nativePackedAnimationClip} from '/assets/native-packed-quaternion.mjs';
import {BattleMaterials} from './battle-materials.mjs';
import {animationSample} from './battle-timeline.mjs';
import {hasPortraitLobbyEffect,PortraitLobbyLibrary,portraitModelDepth} from './battle-hero-lobby-effect.mjs';
import {behindPortraitLayers,portraitEffectLayers} from './battle-portrait-effect-passes.mjs';

// Pinned v70: 974048 -> 8d2614(mode7); 8cd278..2e4 maps AnimId45
// to LobbyLoopAnim/LobbyLoopFace. Original model/clip resources stay immutable.
export const NATIVE_BATTLE_PORTRAIT = Object.freeze({
  librarySha256: '341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf',
  verticalFovDegrees: 20, near: 10.5, far: 1050, eye: Object.freeze([0, 5, 105]),
  target: Object.freeze([0, 0, 0]), up: Object.freeze([0, 1, 0]), scaleMode: 7, animationId: 45,
});
const f = Math.fround;
const materialsOf = node => Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
const positive = value => Number.isFinite(value) && value > 0;
const safeFile = value => typeof value === 'string' && value.length > 0 && !value.includes('..')
  && !/^(?:[a-z]+:|\/|\\)/i.test(value) && !value.includes('\\');

export function battleHeroPortraitPlacement(spec) {
  if (!Number.isInteger(spec?.scalePercent) || !Array.isArray(spec.characterOffsetsPercent)
      || !Array.isArray(spec.skinOffsetsPercent) || spec.characterOffsetsPercent.length !== 2
      || spec.skinOffsetsPercent.length !== 2 || ![...spec.characterOffsetsPercent, ...spec.skinOffsetsPercent].every(Number.isInteger))
    throw Error('Verified BattleIntroScale/XOffset/ZOffset fields required');
  const scale = f(f(spec.scalePercent) * f(.01));
  const offsets = spec.characterOffsetsPercent.map((value, index) =>
    f(f(f(value) * f(.01)) + f(f(spec.skinOffsetsPercent[index]) * f(.01))));
  return {scale: scale > 0 ? scale : 1, position: [offsets[0], offsets[1], 0]};
}

export function battleHeroPortraitCamera(width, height) {
  if (![width, height].every(positive)) throw Error('Positive native hero_ph dimensions required');
  const spec = NATIVE_BATTLE_PORTRAIT;
  const camera = new THREE.PerspectiveCamera(spec.verticalFovDegrees, width / height, spec.near, spec.far);
  camera.position.fromArray(spec.eye); camera.up.fromArray(spec.up); camera.lookAt(...spec.target);
  camera.updateMatrixWorld(true); return camera;
}

export function transferPortraitPose(entry) {
  const {root, pose, group, pairs, defaults} = entry;
  group.remove(root); pose.updateMatrixWorld(true); root.updateMatrixWorld(true);
  for (const [node, source] of pairs) {
    if (source) {
      if (node.parent) entry.local.copy(node.parent.matrixWorld).invert().multiply(source.matrixWorld);
      else entry.local.copy(source.matrixWorld);
      node.matrix.copy(entry.local);
    } else node.matrix.copy(defaults.get(node));
    node.matrixAutoUpdate = false; node.matrixWorldNeedsUpdate = true; node.updateWorldMatrix(false, false);
  }
  group.add(root); root.updateMatrixWorld(true);
}

/** One shared overlay WebGLRenderer; separate pose, camera and target per card. */
export class BattleHeroPortraits {
  constructor({renderer, modelManifest, modelBaseURL, portraitManifest = null,
    portraitBaseURL = '/hero-portrait-ui/', maxPixelRatio = 2, faceTextureSize = 512, outlineWidth = 2.4, portraitContext = 'intro'} = {}) {
    if (!renderer?.isWebGLRenderer || !modelManifest?.models || typeof modelBaseURL !== 'string')
      throw Error('An existing overlay renderer and prepared model bank are required');
    this.renderer = renderer; this.modelManifest = modelManifest; this.modelBaseURL = modelBaseURL;
    this.portraitBaseURL = portraitBaseURL; this.manifest = portraitManifest; this.portraitContext = portraitContext;
    // Outline width in card units (the 320x322 hero_area); 0 turns the ink pass off.
    this.outlineWidth = Number.isFinite(outlineWidth) && outlineWidth > 0 ? outlineWidth : 0;
    this.outline = null;
    this.maxPixelRatio = Math.max(1, Math.min(2, maxPixelRatio));
    this.faceTextureSize = Math.max(128, Math.min(1024, Math.floor(faceTextureSize)));
    this.loader = new GLTFLoader(); this.materials = new BattleMaterials(modelBaseURL, {yUpClipPlane: true});
    this.entries = new Map(); this.tasks = new Map(); this.resources = new Map(); this.faces = new Map();
    this.disposed = false; this.diagnostics = {status: 'loading', models: 0, captures: 0, readbacks: 0,
      source: 'native mode7 / LobbyLoop45', originalRandomPhaseRecovered: false, sharedWebGLContext: true};
    this.ready = this.load();
  }

  async load() {
    const [manifest] = await Promise.all([this.manifest ?? this.fetchManifest(), this.materials.load()]);
    if (manifest?.format !== 'bsinfo-battle-hero-portraits' || manifest.version !== 1
        || manifest.librarySha256 !== NATIVE_BATTLE_PORTRAIT.librarySha256
        || manifest.assetVersion !== this.modelManifest.assetVersion) throw Error('Portrait source/native version differs');
    this.manifest = manifest; this.diagnostics.status = 'ready'; return this;
  }

  // index.json maps each game version to its own folder (tools/prepare-battle-hero-portrait.py),
  // so saved matches of an older version keep their portraits after an update.
  async fetchManifest() {
    const index = await fetch(this.portraitBaseURL + 'index.json').then(r => r.ok ? r.json() : null, () => null);
    const folder = index?.format === 'bsinfo-battle-hero-portrait-index' ? index.versions?.[this.modelManifest.assetVersion] : null;
    if (folder && safeFile(folder)) this.portraitBaseURL += folder;
    const response = await fetch(this.portraitBaseURL + 'manifest.json');
    if (!response.ok) throw Error('Portrait manifest HTTP ' + response.status);
    return response.json();
  }

  resource(base, file) {
    if (!safeFile(file)) throw Error('Bounded prepared portrait resource required');
    const url = base + file;
    if (!this.resources.has(url)) {
      const task=this.loader.loadAsync(url);
      this.resources.set(url,task);
      task.catch(()=>{if(this.resources.get(url)===task)this.resources.delete(url);});
    }
    return this.resources.get(url);
  }

  async faceView(spec, assetBase = this.portraitBaseURL) {
    if (!safeFile(spec.graph)) throw Error('Prepared LobbyLoopFace graph required');
    const full = spec.coversWholeTexture === true && spec.scaledUpTexture === true;
    const key = assetBase + spec.graph + ':' + full;
    if (!this.faces.has(key)) this.faces.set(key, (async () => {
      const response = await fetch(assetBase + spec.graph);
      if (!response.ok) throw Error('Portrait face graph HTTP ' + response.status);
      const graph = await response.json();
      if (graph.source?.sha256 !== spec.sourceSha256) throw Error('Portrait face source differs');
      const base = assetBase + spec.graph.slice(0, spec.graph.lastIndexOf('/') + 1);
      const painter = new NativeScPainter(document.createElement('canvas'), graph, base, {renderer: this.renderer});
      Object.assign(painter.camera, {left: 0, right: 1024, top: full ? -1024 : 0, bottom: full ? 0 : -1024});
      painter.camera.updateProjectionMatrix();
      const target = new THREE.WebGLRenderTarget(this.faceTextureSize, this.faceTextureSize,
        {stencilBuffer: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true});
      target.texture.colorSpace = THREE.NoColorSpace; target.texture.premultiplyAlpha = true;
      return {painter, target, last: null};
    })());
    const task=this.faces.get(key);
    let view;
    try {view=await task;}
    catch(error){if(this.faces.get(key)===task)this.faces.delete(key);throw error;}
    await view.painter.loadExports([spec.export]); return view;
  }

  async prepareHero({skinId, brawlerId, instanceKey = String(skinId), phaseStep = 0, sourceSpec = null} = {}) {
    await this.ready;
    if (this.disposed) throw Error('Portrait renderer disposed');
    if (!Number.isInteger(phaseStep) || phaseStep < 0 || phaseStep > 99) throw Error('Native phase step must be 0..99');
    const key = String(instanceKey), spec = sourceSpec ?? this.manifest.models[String(skinId)], model = this.modelManifest.models[String(skinId)];
    const sameDefault = this.modelManifest.defaultSkins?.[brawlerId] === skinId && spec?.defaultAliases?.includes(brawlerId);
    if (!spec || !model || spec.brawlerId !== model.brawlerId || (model.brawlerId !== brawlerId && !sameDefault)
        || model.sourceName !== spec.sourceName || model.geo.sha256 !== spec.geometrySha256)
      throw Error('Portrait skin/character/geometry identity is not prepared');
    // Retain the authored name for diagnostics even when a skin has no prepared card effect.
    if (spec.battleIntroVFX) (this.diagnostics.lobbyEffects ??= {})[skinId] = spec.lobbyEffect ?? null;
    if (this.entries.has(key)) {
      const entry = this.entries.get(key);
      if (entry.skinId !== skinId || entry.brawlerId !== brawlerId || entry.phaseStep !== phaseStep)
        throw Error('Portrait instance key is already bound');
      return entry;
    }
    if (!this.tasks.has(key)) this.tasks.set(key, (async () => {
      const [geometry, animation, face] = await Promise.all([this.resource(this.modelBaseURL, model.geo.file),
        spec.clip ? this.resource(spec.modelClip ? this.modelBaseURL : this.portraitBaseURL, spec.clip.file) : null, spec.face ? this.faceView(spec.face) : null]);
      if (this.disposed) throw Error('Portrait renderer disposed');
      const root = cloneSkeleton(geometry.scene), pose = (animation?.scene ?? geometry.scene).clone(true), group = new THREE.Group();
      root.traverse(node => { if (node.isMesh) {node.frustumCulled = false;
        node.material = Array.isArray(node.material) ? node.material.map(m => m.clone()) : node.material.clone();} });
      await this.materials.apply(root); this.materials.enableNormalOutline(root, true);
      if (face) this.materials.bindFace(root, face.target.texture);
      const defaults = new WeakMap(), lookup = new Map(), pairs = [];
      root.updateMatrixWorld(true); root.traverse(node => defaults.set(node, node.matrix.clone()));
      pose.traverse(node => {if (node.name && !node.isCamera) lookup.set(node.name, node);});
      root.traverse(node => pairs.push([node, node.isCamera ? null : lookup.get(node.name)]));
      const clip = animation?.animations[0] ? nativePackedAnimationClip(animation.animations[0]).clip : null;
      const mixer = new THREE.AnimationMixer(pose), action = clip ? mixer.clipAction(clip) : null;
      if (action) {action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();}
      const placement = spec.resultPlacement ?? battleHeroPortraitPlacement(spec);
      group.add(root); group.scale.setScalar(placement.scale); group.position.fromArray(placement.position);
      // Team result models turn toward the centre (ally +10, enemy -10 degrees; Astra 0477).
      if (placement.yawDegrees) group.rotation.y = placement.yawDegrees * Math.PI / 180;
      // Native ModelNode's 180-degree base-facing is already the converted
      // source model's front. The card path does not create hero_rotate control.
      const scene = new THREE.Scene(); scene.add(group);
      const target = new THREE.WebGLRenderTarget(1, 1, {samples: 2, depthBuffer: true,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false});
      target.texture.colorSpace = THREE.NoColorSpace;
      const entry = {key, skinId, brawlerId, phaseStep, phaseSeconds: f(phaseStep * f(.02)),
        spec, root, pose, group, defaults, pairs, local: new THREE.Matrix4(), mixer, action, clip, face,
        placement, scene, target, camera: battleHeroPortraitCamera(1, 1), sizeKey: null};
      if (this.portraitContext === 'intro' && hasPortraitLobbyEffect(spec,skinId)) {
        this.lobbyLibrary ??= new PortraitLobbyLibrary(this.manifest.assetVersion);
        entry.lobbyReady = this.lobbyLibrary.prepare(entry).then(effect => {
          if (this.disposed) effect.dispose();
          else entry.lobbyEffect = effect;
        }).catch(error => { (this.diagnostics.lobbyErrors ??= {})[skinId] = error.message; });
      }
      // Link the portrait's shader programs now, off the first drawn frame: drawn cold, the intro's first
      // portraits stalled playback 0.45-0.7 s on program linking (stutter-check.cjs, 12/03). compileAsync
      // compiles against the bound target (its output colour space is part of the program key) and then
      // waits for KHR_parallel_shader_compile where the browser has it.
      if (typeof this.renderer?.compileAsync === 'function') {
        // Same state as renderHeroPortrait (tone mapping is part of the program key too).
        const previous = this.renderer.getRenderTarget(), toneMapping = this.renderer.toneMapping;
        let compiled = null;
        try {
          this.renderer.setRenderTarget(target);
          this.renderer.toneMapping = THREE.NoToneMapping;
          compiled = this.renderer.compileAsync(scene, entry.camera);
        } catch {} finally {
          this.renderer.setRenderTarget(previous);
          this.renderer.toneMapping = toneMapping;
        }
        await compiled?.catch(() => {});
        if (this.disposed) throw Error('Portrait renderer disposed');
      }
      this.entries.set(key, entry); this.diagnostics.models = this.entries.size; return entry;
    })().catch(error => {this.tasks.delete(key); throw error;}));
    return this.tasks.get(key);
  }

  renderHeroPortrait({skinId, brawlerId, instanceKey = String(skinId), seconds = 0, width, height, pixelRatio = 1,
    captureBounds = [-width, -height, width, height]} = {}) {
    const entry = this.entries.get(String(instanceKey));
    if (!entry || entry.skinId !== skinId || entry.brawlerId !== brawlerId) throw Error('prepareHero must finish before drawing');
    if (this.disposed || ![width, height].every(positive) || !Number.isFinite(seconds) || seconds < 0
        || !positive(pixelRatio) || Math.max(width, height) > 8192) throw Error('Invalid portrait drawing arguments');
    if (!Array.isArray(captureBounds) || captureBounds.length !== 4 || !captureBounds.every(Number.isFinite)
        || captureBounds[2] <= captureBounds[0] || captureBounds[3] <= captureBounds[1]) throw Error('Finite portrait capture rectangle required');
    const captureWidth = captureBounds[2] - captureBounds[0], captureHeight = captureBounds[3] - captureBounds[1];
    if (Math.max(captureWidth, captureHeight) > 32768) throw Error('Portrait capture rectangle exceeds bounds');
    const renderer = this.renderer, logicalKey = width + ':' + height + ':' + captureBounds.join(',');
    if (entry.sizeKey !== logicalKey) {
      entry.camera.aspect = width / height;
      // Native UI bounds define the lens, not a hard crop. Overscan is only a
      // browser capture window; returned bounds preserve apparent model size.
      entry.camera.setViewOffset(width, height, captureBounds[0] + width / 2, captureBounds[1] + height / 2,
        captureWidth, captureHeight); entry.sizeKey = logicalKey;
    }
    const ratio = Math.min(this.maxPixelRatio, pixelRatio, 2048 / Math.max(captureWidth, captureHeight));
    const pixels = [Math.max(1, Math.ceil(captureWidth * ratio)), Math.max(1, Math.ceil(captureHeight * ratio))];
    if (entry.target.width !== pixels[0] || entry.target.height !== pixels[1]) entry.target.setSize(...pixels);
    const age = f(Math.max(0, seconds) + entry.phaseSeconds);
    entry.lobbyEffect?.seek(seconds);
    const sample = entry.sampleResultPose ? entry.sampleResultPose(seconds) : animationSample(entry.spec.clip, age);
    if (!sample) throw Error('Verified portrait timing required');
    if (!entry.sampleResultPose) {
      if (entry.action) {entry.action.enabled = true; entry.action.paused = false;
        entry.mixer.setTime(Math.min(sample.seconds, entry.clip.duration));}
      transferPortraitPose(entry);
    }
    this.materials.setAnimationTime(entry.root, age, entry.placement.scale);
    this.materials.setPresentationOffset(entry.root, entry.placement.position);
    const saved = {target: renderer.getRenderTarget(), cube: renderer.getActiveCubeFace(), mip: renderer.getActiveMipmapLevel(),
      viewport: renderer.getViewport(new THREE.Vector4()), scissor: renderer.getScissor(new THREE.Vector4()),
      scissorTest: renderer.getScissorTest(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(),
      autoClear: renderer.autoClear, toneMapping: renderer.toneMapping};
    try {
      renderer.setScissorTest(false); renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.toneMapping = THREE.NoToneMapping;
      if (entry.face) {
        const source = entry.currentFaceSource ?? entry.spec, face = source.face, count = Math.max(1, face.frames), freeze = source.clip?.faceFreezeFrame ?? -1;
        const ticks = Math.floor((sample.faceSeconds ?? age) * face.fps), clock = freeze >= 0 ? Math.min(freeze, count - 1) : count > 1 ? ticks % count : ticks;
        const key = face.export + ':' + clock;
        if (entry.face.last !== key) {
          renderer.setRenderTarget(entry.face.target);
          entry.face.painter.render([{export: face.export, elapsed: (clock + .5) / face.fps}]);
          entry.face.last = key;
        }
      }
      renderer.setRenderTarget(entry.target); renderer.clear(true, true, true); renderer.render(entry.scene, entry.camera);
      const lobby = entry.lobbyEffect, draws = lobby?.update(entry.camera);
      if (this.outlineWidth > 0 || lobby) {
        // Ink outline around the portrait's coverage (in-game cards draw the hero with the
        // black toon outline; kernel directions from 70.820.1 impostor_outline.fsh).
        if (!entry.outlined) {
          entry.outlined = new THREE.WebGLRenderTarget(1, 1, {depthBuffer: Boolean(entry.lobbyReady),
            minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false});
          entry.outlined.texture.colorSpace = THREE.NoColorSpace;
        }
        if (entry.outlined.width !== pixels[0] || entry.outlined.height !== pixels[1]) entry.outlined.setSize(...pixels);
        const pass = this.outlinePass();
        pass.material.uniforms.source.value = entry.target.texture;
        pass.material.uniforms.offset.value.set(this.outlineWidth * ratio / pixels[0], this.outlineWidth * ratio / pixels[1]);
        pass.material.uniforms.ink.value.w = this.outlineWidth > 0 ? 1 : 0;
        renderer.setRenderTarget(entry.outlined); renderer.clear(true, true, false);
        if (draws && portraitEffectLayers.some(layer => draws[layer])) {
          // The early SC passes draw in order before the inked model. Layer 4 reads model depth.
          renderer.autoClear = false;
          for (const layer of behindPortraitLayers) lobby.renderLayer(renderer,entry.camera,layer);
          pass.material.transparent = true; pass.material.blending = THREE.CustomBlending;
          pass.material.blendSrc = THREE.OneFactor; pass.material.blendDst = THREE.OneMinusSrcAlphaFactor;
          try { renderer.render(pass.scene,pass.camera); }
          finally { pass.material.transparent = false; pass.material.blending = THREE.NoBlending; }
          if (draws[4]) { portraitModelDepth(renderer,entry); lobby.renderLayer(renderer,entry.camera,4); }
          lobby.renderLayer(renderer,entry.camera,5);
        } else renderer.render(pass.scene,pass.camera);
      }
    } finally {
      renderer.setRenderTarget(saved.target, saved.cube, saved.mip); renderer.setViewport(saved.viewport);
      renderer.setScissor(saved.scissor); renderer.setScissorTest(saved.scissorTest);
      renderer.setClearColor(saved.color, saved.alpha); renderer.autoClear = saved.autoClear; renderer.toneMapping = saved.toneMapping;
    }
    this.diagnostics.captures++;
    return {texture: (entry.outlined ?? entry.target).texture, width, height, pixelWidth: pixels[0], pixelHeight: pixels[1],
      bounds: [...captureBounds], premultipliedAlpha: true,
      nativeAnimationId: entry.sampleResultPose ? sample.nativeAnimationId : 45, phaseSeconds: entry.phaseSeconds, originalPhaseRecovered: Boolean(entry.sampleResultPose), sample};
  }

  /** Full-screen pass: premultiplied source over an ink ring where coverage ends. */
  outlinePass() {
    if (this.outline) return this.outline;
    const directions = [[.923880, .382683], [.382683, .923880], [-.382683, .923880], [-.923880, .382683],
      [-.923880, -.382683], [-.382683, -.923880], [.382683, -.923880], [.923880, -.382683]];
    const taps = [1, .5].flatMap(r => directions.map(([x, y]) => `a=max(a,texture2D(source,vUv+offset*vec2(${(x * r).toFixed(6)},${(y * r).toFixed(6)})).a);`)).join('');
    const material = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D source;uniform vec2 offset;uniform vec4 ink;varying vec2 vUv;
void main(){vec4 s=texture2D(source,vUv);float a=0.;${taps}
float ring=ink.a*smoothstep(.05,.35,a)*(1.-s.a);gl_FragColor=vec4(s.rgb+ink.rgb*ring,s.a+ring);}`,
      uniforms: {source: {value: null}, offset: {value: new THREE.Vector2()}, ink: {value: new THREE.Vector4(0.02, 0.02, 0.04, 1)}},
      depthTest: false, depthWrite: false, transparent: false, toneMapped: false});
    material.blending = THREE.NoBlending;
    const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
    this.outline = {material, scene, camera: new THREE.Camera()};
    return this.outline;
  }

  captureHeroPortrait(options) {
    const result = this.renderHeroPortrait(options), entry = this.entries.get(String(options.instanceKey ?? options.skinId));
    const w = result.pixelWidth, h = result.pixelHeight, bytes = new Uint8Array(w * h * 4);
    this.renderer.readRenderTargetPixels(entry.outlined ?? entry.target, 0, 0, w, h, bytes);
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const context = canvas.getContext('2d'), data = context.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 4, to = ((h - y - 1) * w + x) * 4, a = bytes[from + 3];
      data.data[to + 3] = a;
      for (let c = 0; c < 3; c++) data.data[to + c] = a ? Math.min(255, Math.round(bytes[from + c] * 255 / a)) : 0;
    }
    context.putImageData(data, 0, 0); this.diagnostics.readbacks++; return {...result, canvas};
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of this.entries.values()) {
      entry.releaseResultPoses?.();
      entry.lobbyEffect?.dispose();
      entry.mixer.stopAllAction(); entry.mixer.uncacheRoot(entry.pose); entry.target.dispose(); entry.outlined?.dispose();
      entry.root.traverse(node => {node.skeleton?.dispose(); for (const material of materialsOf(node)) material.dispose();});
    }
    for (const task of this.faces.values()) task.then(view => {view.painter.dispose(); view.target.dispose();}).catch(() => {});
    for (const task of this.resources.values()) task.then(gltf => gltf.scene.traverse(node => {
      node.geometry?.dispose(); node.skeleton?.dispose(); for (const material of materialsOf(node)) material.dispose();
    })).catch(() => {});
    for (const task of this.materials.cache.values()) Promise.resolve(task).then(texture => texture?.dispose?.()).catch(() => {});
    this.outline?.material.dispose(); this.outline?.scene.children[0]?.geometry.dispose();
    this.lobbyLibrary?.dispose();
    this.entries.clear(); this.tasks.clear(); this.diagnostics.status = 'disposed';
    // The shared renderer/context belongs to the overlay and is never disposed here.
  }
}
