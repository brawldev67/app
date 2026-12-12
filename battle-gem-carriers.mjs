import * as THREE from '/assets/vendor/three/build/three.module.js';
import {compiledPacketGroupOrder} from './battle-world-pass-order.mjs';
import {GemCarrierHistory, hasGemCarrierBadges, gemCarrierPresentationAge} from './battle-gem-carrier-state.mjs';
import {perspectiveRasterScale} from './battle-native-text.mjs';

const directory = new URL('./six-mode-hud/gem-carrier/', import.meta.url);
const GEM_COUNT_DROP = 2.5, GEM_COUNT_RIGHT = 0.8;
let artwork;
function loadArtwork() {
  if (!artwork) {
    const data = fetch(new URL('manifest.json', directory)).then(r => {
      if (!r.ok) throw Error('Gem carrier artwork HTTP ' + r.status);
      return r.json();
    });
    const image = new Image();
    image.src = new URL('badge.png', directory);
    artwork = Promise.all([data, image.decode()]).then(([spec]) => ({...spec, image}))
      .catch(error => { artwork = null; throw error; });
  }
  return artwork;
}

export async function prepareGemCarriers(renderer, scene) {
  renderer.gemCarriers?.dispose();
  renderer.gemCarriers = null;
  if (!hasGemCarrierBadges(scene.gameMode)) return;
  const state = new GemCarriers(renderer, scene);
  renderer.gemCarriers = state;
  try {
    const spec = await loadArtwork();
    if (spec.assetVersion !== scene.assetVersion) throw Error('Gem carrier source version differs');
    state.art = spec;
  } catch (error) {
    renderer.healthUI.diagnostics.gemCarriersError = error.message;
  }
}

function drawPart(ctx, art, shape) {
  const {rect, bounds: [l, t, r, b]} = art.parts[shape];
  ctx.drawImage(art.image, ...rect, l, t, r-l, b-t);
}

function attach(ctx, entry, anchor) {
  const origin = entry.diagnostics.sourceOrigin;
  ctx.translate(origin.x, origin.y);
  ctx.scale(entry.scale, entry.scale);
  ctx.transform(...anchor);
}

// The source glow children use SC blend 8: add premultiplied RGB while retaining destination alpha.
// Keep it beneath the ordinary badge in the same layer as the health-badge direct sprite.
function createGlow(scene) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.premultiplyAlpha = true;
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, depthFunc: THREE.AlwaysDepth,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: {image: {value: texture}},
    vertexShader: 'varying vec2 texCoord;void main(){texCoord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 texCoord;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,texCoord);}',
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), group = new THREE.Group();
  group.name = 'gem-carrier-source-glow';
  group.renderOrder = compiledPacketGroupOrder(6, 0, 1, true);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  group.add(mesh);
  scene.add(group);
  return {canvas, ctx, texture, mesh, group};
}

class GemCarriers extends GemCarrierHistory {
  constructor(renderer, scene) {
    super(scene, renderer.live?.capacity ?? 24000);
    this.renderer = renderer;
  }

  beginGlow(health) {
    this.glow ??= createGlow(this.renderer.scene);
    const g = this.glow;
    if (g.canvas.width !== health.overlay.width || g.canvas.height !== health.overlay.height) {
      g.canvas.width = health.overlay.width;
      g.canvas.height = health.overlay.height;
      // three allocates the texture once (texStorage2D) at the first size; after a resize (fullscreen on/off)
      // texSubImage2D no longer fits and the old glow stayed on screen. Dispose so it is allocated again.
      g.texture.dispose();
    }
    g.ctx.setTransform(1, 0, 0, 1, 0, 0);
    g.ctx.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.ctx.setTransform(health.pixelRatio, 0, 0, health.pixelRatio, 0, 0);
    g.ctx.globalCompositeOperation = 'lighter';
    g.group.visible = true;
    g.texture.needsUpdate = true;
  }

  draw() {
    const r = this.renderer, health = r.healthUI, art = this.art, frame = r.frame;
    if (this.glow) this.glow.group.visible = false;
    for (const entry of health.entries) delete entry.diagnostics.gemCarrier;
    const marks = this.frames.get(frame?.tick);
    if (!art || !marks || frame.preview || health.manifest?.assetVersion !== art.assetVersion) return;
    for (const entry of health.entries) {
      const mark = marks.get(entry.object.objectId), d = entry.diagnostics;
      if (!mark || !d.visible || !d.sourceOrigin) continue;
      const anchor = art.anchors[entry.variant][mark.child];
      let glowFrame = null, pulseFrame = null;
      if (mark.tier) {
        if (!this.glow?.group.visible) this.beginGlow(health);
        // Invisible MovieClip children hold their clock (Sprite::render); seeking samples the recorded interval.
        const age = gemCarrierPresentationAge(mark, frame) ?? mark.ageMs;
        const index = Math.floor(age * art.fps / 1000), poses = art.glows[mark.tier - 1];
        glowFrame = index % poses.length;
        pulseFrame = index % art.pulse.length;
        const ctx = this.glow.ctx;
        ctx.save();
        attach(ctx, entry, anchor);
        for (const [child, matrix, alpha] of poses[glowFrame]) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.transform(...art.transforms[matrix]);
          if (child === 24151) ctx.transform(...art.transforms[art.pulse[pulseFrame]]);
          drawPart(ctx, art, child === 24151 ? 2401 : child);
          ctx.restore();
        }
        ctx.restore();
      }
      const ctx = health.context;
      ctx.save();
      attach(ctx, entry, anchor);
      ctx.save();
      ctx.transform(...art.base);
      drawPart(ctx, art, 25514);
      ctx.restore();
      ctx.transform(...art.text.matrix);
      const [left, top, right] = art.text.bounds;
      // The digit sat in the upper half of the gem (user report 2026-11-28); provisional drop of 2.5 source units (+0.8 right, user 11/29)
      // until the native TextField vertical placement is read from libg.
      health.nativeText.draw(ctx, String(mark.count), (left+right)/2 + GEM_COUNT_RIGHT, top + GEM_COUNT_DROP, {fontSize: art.text.size,
        rasterScale: perspectiveRasterScale(entry.scale*health.pixelRatio), color: '#ffffff', outline: art.text.outline});
      ctx.restore();
      d.gemCarrier = {count: mark.count, tier: mark.tier, child: mark.child, scorerId: mark.scorerId, glowFrame, pulseFrame};
    }
  }

  dispose() {
    this.frames.clear();
    this.clocks.clear();
    if (!this.glow) return;
    const {group, mesh, texture} = this.glow;
    group.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
    texture.dispose();
  }
}
