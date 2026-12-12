import * as THREE from 'three';
import {assetUrl} from './asset-runtime.mjs';
const {collect} = await import(assetUrl('/assets/native-sc-graph.mjs'));
import {applyNativeScBlend} from './battle-sc-sprites.mjs';

// Battle card contents for the intro cards (player.battleCard from the live scene,
// src/battle-loading-semantics.js): profile icons, pin and title.
// Images come from the site CDN by reference ID; title text from intro-ui/card-data.json.

export const CARD_IMAGE_BASE = 'https://cdn.bsinfox.com';

const referenceId = value => {
  const id = typeof value === 'object' && value !== null ? value.id : value;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
const inTable = (id, table) => id !== null && Math.floor(id / 1000000) === table;

const argbFromHex = hex => {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  return match ? (0xff000000 | parseInt(match[1], 16)) >>> 0 : null;
};

const ONE_255 = Math.fround(1 / 255);

/** Glyph colours (ARGB) of a native gradient text field, color_gradients.csv row
 * {colors: ARGB[], speed: Speed, scale: Scale}, `seconds` after the gradient was set.
 * 915e38..915f1c: colours as channel/255 floats, f20484 Speed/100, f204b8 Scale/100.
 * 916160..916178: phase += speed * dt each update (dt in seconds, provisional).
 * 915ab0..915b60: glyph k (cluster index from its line start, layouter +0x3c minus +0xdc; UTF-16
 * code units from ICU) takes u = 0.1 * scale * k - phase wrapped into [0, 1), then lerps
 * colors[i] -> colors[(i + 1) % n] at i = floor(u * n), truncating each channel x 255. */
export function nativeGradientGlyphColors(gradient, glyphCount, seconds) {
  const colors = gradient?.colors ?? [];
  const count = colors.length;
  if (!count || !(glyphCount > 0)) return [];
  const lanes = colors.map(argb => [argb >>> 24 & 255, argb >>> 16 & 255, argb >>> 8 & 255, argb & 255].map(value => Math.fround(value * ONE_255)));
  const phase = Math.fround(Math.fround(gradient.speed / 100) * Math.max(0, seconds));
  const step = Math.fround(Math.fround(gradient.scale / 100) * Math.fround(0.1));
  const result = [];
  for (let glyph = 0; glyph < glyphCount; glyph++) {
    let u = Math.fround(step * glyph - phase);
    u = u >= 0 ? Math.fround(u % 1) : Math.fround(Math.fround(u % 1) + 1);
    const scaled = Math.fround(u * count);
    const index = Math.trunc(scaled) % count, next = (index + 1) % count;
    const t = Math.fround(scaled - index);
    const [a, r, g, b] = lanes[index].map((value, lane) => Math.trunc(Math.fround(Math.fround(value + Math.fround(lanes[next][lane] - value) * t) * 255)));
    result.push(((a & 255) << 24 | (r & 255) << 16 | (g & 255) << 8 | b & 255) >>> 0);
  }
  return result;
}

/** Card contents for one player. Missing or unknown references stay null. */
export function cardContent(player, data, lang = 'jp', imageBase = CARD_IMAGE_BASE) {
  const card = player?.battleCard ?? {};
  const icons = (card.profileIcons ?? []).slice(0, 2).map(value => {
    const id = referenceId(value);
    return inTable(id, 28) ? `${imageBase}/player_icon/${id}.png` : null;
  });
  const pinId = referenceId(card.pin);
  const titleId = referenceId(card.title);
  const titleRow = inTable(titleId, 76) ? data?.titles?.[titleId] : null;
  const gradient = titleRow?.gradient ? data?.gradients?.[titleRow.gradient] : null;
  // gradientMotion (color_gradients.csv Speed/Scale) arrived with the animated title text; older data has colours only.
  const motion = titleRow?.gradient ? data?.gradientMotion?.[titleRow.gradient] : null;
  const gradientColors = Array.isArray(gradient) ? gradient.map(argbFromHex).filter(value => value !== null) : [];
  const animated = motion && gradientColors.length > 0 && Number.isFinite(motion.speed) && Number.isFinite(motion.scale)
    ? {colors: gradientColors, speed: motion.speed, scale: motion.scale} : null;
  const frameId = referenceId(card.frame);
  const frameRow = inTable(frameId, 85) ? data?.frames?.[frameId] : null;
  const frameKey = name => frameRow && name ? `${frameRow.swf}#${name}` : null;
  // No frame equipped (or no battle card in the recording): ui.sc has a team-coloured
  // default frame, battle_card_frame_default_{blue,red}_bg (ScInspectCli export list).
  const defaultFrame = {type: 'Default', bg: `sc/ui.sc#battle_card_frame_default_${player?.team === 'red' || (!player?.team && player?.side === 'enemy') ? 'red' : 'blue'}_bg`, front: null, levels: null};
  // Player+0x2dc: 9773d4 stops the levels export's emblem and levels_txt at it (973f60/973f8c).
  const frameLevel = Number.isSafeInteger(card.frameLevel) ? card.frameLevel : null;
  // Player+0x2e0: a Prestige frame writes it into the levels export's emblem/txt (97894c, 978ebc..978f00).
  const emblemNumber = Number.isSafeInteger(card.emblemNumber) && card.emblemNumber >= 0 ? card.emblemNumber : null;
  // levels_txt fields are named after TID_BATTLE_CARD_RANKED_X<n>_<TIER> ("x2 Pro").
  const levelTexts = Object.fromEntries(Object.entries(data?.levelTexts ?? {})
    .map(([tid, row]) => [tid, row?.[lang] || row?.en]).filter(([, value]) => value));
  return {
    frameId: frameRow ? frameId : null,
    frameLevel,
    emblemNumber,
    levelTexts,
    frame: frameRow ? {type: frameRow.type, bg: frameKey(frameRow.bg), front: frameKey(frameRow.front), levels: frameKey(frameRow.levels),
      delayMs: Number.isSafeInteger(frameRow.delayMs) ? frameRow.delayMs : null} : defaultFrame,
    icons: [icons[0] ?? null, icons[1] ?? null],
    pin: inTable(pinId, 52) ? `${imageBase}/emote/${pinId}.png` : null,
    title: titleRow && (titleRow[lang] || titleRow.en)
      ? {text: titleRow[lang] || titleRow.en, color: argbFromHex(gradient?.[1]), gradient: titleRow.gradient, prestige: titleRow.prestige,
        ...(animated ? {animatedGradient: animated} : {})}
      : null,
  };
}

// Same shaders as battle-sc-sprites.mjs (premultiplied atlas sampling).
const vertex = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragment = `uniform sampler2D map;uniform vec4 colorMul;uniform vec3 colorAdd;uniform float colorAddAlpha;uniform bool isMask;varying vec2 vUv;
void main(){vec4 s=texture2D(map,vUv);if(isMask&&s.a*colorMul.a<=.03125)discard;gl_FragColor=vec4((s.rgb*colorMul.rgb+colorAdd*s.a)*colorMul.a,s.a*colorMul.a*(1.+colorAddAlpha));}`;

/** Remote card images as premultiplied textures. A failed URL resolves to null. */
export class CardImageCache {
  constructor() {
    this.entries = new Map();
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
  }

  request(url) {
    if (!url || this.entries.has(url)) return;
    const entry = {texture: null, failed: false};
    this.entries.set(url, entry);
    this.loader.loadAsync(url).then(texture => {
      texture.premultiplyAlpha = true;
      texture.colorSpace = THREE.NoColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      if (this.disposed) texture.dispose();
      else entry.texture = texture;
    }).catch(() => {
      entry.failed = true;
    });
  }

  get(url) {
    return this.entries.get(url)?.texture ?? null;
  }

  dispose() {
    this.disposed = true;
    for (const entry of this.entries.values()) entry.texture?.dispose();
    this.entries.clear();
  }
}

/** Draws a prepared SC export like BattleScSprites.sampleReference, plus
 * collect() image commands (options.images) in display-list order, so icons sit
 * under the card's front art and masks. The shared module stays unchanged. */
export class ScImageSampler {
  constructor(bank, source) {
    this.bank = bank;
    this.source = source;
    this.root = new THREE.Group();
    this.pool = [];
    this.quads = new Map();
    this.subSources = new Map();
  }

  /** Prepare an export, drawn where an image command has
   * src "sc:<key>" (frame_ph and friends). */
  requestExport(key, bank = this.bank) {
    if (this.subSources.has(key)) return;
    this.subSources.set(key, null);
    bank.prepare(key).then(source => this.subSources.set(key, source)).catch(() => {});
  }

  /** Root frame of a sub export: a fixed label, or play from one label and hold at another. */
  static exportFrame(node, clock, seconds) {
    const labels = Object.fromEntries(Object.entries(node.labels ?? {}).map(([frame, name]) => [name, Number(frame)]));
    if (!clock) return 0;
    const start = labels[clock.label] ?? 0;
    if (clock.hold === undefined) return start;
    const hold = labels[clock.hold] ?? node.frames.length - 1;
    return Math.min(hold, start + Math.floor(Math.max(0, seconds - (clock.from ?? 0)) * node.fps));
  }

  /** Frames for named children held at a level, as 973f60/973f8c do for the ranked
   * frame's emblem and levels_txt: label clamp(level + 1, 1, frame count), where a
   * clip without frames counts as 13, and a negative level shows label 1. */
  static levelFrames(graph, node, levels) {
    const frames = {};
    for (const [name, level] of Object.entries(levels ?? {})) {
      const entry = node.children?.find(child => child[1] === name);
      const child = entry ? graph.nodes[entry[0]] : null;
      if (child?.kind !== 'clip' || !Number.isInteger(level)) continue;
      const count = child.frames.length > 0 ? child.frames.length : 13;
      const label = String(level < 0 ? 1 : Math.min(level + 1, count));
      const found = Object.entries(child.labels ?? {}).find(([, value]) => value === label);
      frames[name] = Math.min(child.frames.length - 1, found ? Number(found[0]) : Number(label) - 1);
    }
    return frames;
  }

  /** Texts for one sub export: fixed paths ({paths}) plus every text field named after a TID
   * ({tids}: TID -> string), as an SC text field shows the localized string of a TID name. */
  static subTexts(graph, node, spec) {
    if (!spec) return undefined;
    const texts = {...(spec.paths ?? {})};
    if (spec.tids) {
      const walk = (current, prefix, depth) => {
        const seen = new Set();
        for (const [id, name] of current.children ?? []) {
          if (!name || seen.has(id + '/' + name)) continue;
          seen.add(id + '/' + name);
          const child = graph.nodes[id], path = prefix ? prefix + '/' + name : name;
          if (child?.kind === 'text' && name.startsWith('TID_') && spec.tids[name]) texts[path] = spec.tids[name];
          else if (child?.kind === 'clip' && depth < 3) walk(child, path, depth + 1);
        }
      };
      walk(node, '', 0);
    }
    return Object.keys(texts).length ? texts : undefined;
  }

  quad(bounds, texture, fit) {
    let [left, top, right, bottom] = bounds;
    const image = texture.image;
    if (fit !== 'fill' && image?.width > 0 && image?.height > 0) {
      const boxWidth = right - left, boxHeight = bottom - top;
      const scale = Math.min(boxWidth / image.width, boxHeight / image.height);
      const width = image.width * scale, height = image.height * scale;
      left += (boxWidth - width) / 2;
      top += (boxHeight - height) / 2;
      right = left + width;
      bottom = top + height;
    }
    const key = [left, top, right, bottom].map(value => value.toFixed(3)).join(',');
    let geometry = this.quads.get(key);
    if (!geometry) {
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([left, top, 0, right, top, 0, right, bottom, 0, left, bottom, 0], 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
      geometry.setIndex([0, 1, 2, 0, 2, 3]);
      this.quads.set(key, geometry);
    }
    return geometry;
  }

  sample(seconds, options, images) {
    const source = this.source;
    const parentPaths = new Set(Object.entries(options.exportClocks ?? {})
      .filter(([, clock]) => clock.parentStateClock).map(([path]) => path.slice(0, path.lastIndexOf('/'))));
    const parentStates = new Map(), cardClips = [], texts = [];
    const commands = collect(source.graph, source.spec.export, seconds, {
      childTiming: 'effect', ...options, hide: [...source.mandatoryHidden, ...(options.hide ?? [])],
      onClip: (node, path, frame, state) => {
        if (parentPaths.has(path)) parentStates.set(path, state);
        options.onClip?.(node, path, frame, state);
      },
    });
    for (const mesh of this.pool) mesh.visible = false;
    const draws = [], stack = [];
    let ref = 0, writing = false, masks = [];
    const expanded = [];
    for (const command of commands) {
      const src = command.node.kind === 'image' ? command.src : null;
      if (!src?.startsWith('sc:')) {
        expanded.push([command, source]);
        continue;
      }
      const sub = this.subSources.get(src.slice(3));
      if (!sub) continue;
      const node = sub.graph.nodes[sub.graph.exports[sub.spec.export]];
      const clock = options.exportClocks?.[command.path];
      const parent = parentStates.get(command.path.slice(0, command.path.lastIndexOf('/')));
      // The selected card's forced shake/state clip forwards its local age.
      // Using the intro root seconds here had already exhausted ani_in before
      // the card entered the display list. Unknown parent clocks retain the
      // old visual fallback and do not produce audio observations.
      // A native card sequence supplies its start on the intro root clock (clock.from);
      // the clip and its children hold their first frame until then.
      const sequenced = Number.isFinite(clock?.from);
      const localClockKnown = sequenced || clock?.parentStateClock && parent?.forced && Number.isFinite(parent.age);
      const localSeconds = sequenced ? Math.max(0, seconds - clock.from) : localClockKnown ? parent.age : seconds;
      const frame = ScImageSampler.exportFrame(node, sequenced ? {...clock, from: 0} : clock, localSeconds);
      if (clock?.audio && localClockKnown) {
        const startFrame = Object.entries(node.labels ?? {}).find(([, label]) => label === clock.label)?.[0];
        if (startFrame !== undefined) cardClips.push({key: src.slice(3), path: command.path,
          frame, fps: node.fps, startFrame: Number(startFrame), labels: node.labels});
      }
      const subCommands = collect(sub.graph, sub.spec.export, localSeconds, {
        // The frame exports' own root follows its label clock; their child clips (emblem flames, sparkles) keep
        // looping like any SC MovieClip, as in the game's ranked/top-player cards.
        childTiming: 'effect', playOnce: clock?.loop !== true && clock?.label === undefined, matrix: command.m, tints: {'': command.color},
        frames: {'': frame, ...ScImageSampler.levelFrames(sub.graph, node, clock?.levels)},
        hide: sub.mandatoryHidden,
        text: ScImageSampler.subTexts(sub.graph, node, options.subTexts?.[command.path]),
      });
      for (const subCommand of subCommands) {
        // Text fields inside a sub export are drawn by the caller's text pass, in root coordinates.
        if (subCommand.node.kind === 'text') texts.push(subCommand);
        else expanded.push([subCommand, sub]);
      }
    }
    for (const [command, owner] of expanded) {
      if (command.node.kind === 'modifier') {
        const tag = command.node.tag;
        if (tag === 'MODIFIER_STATE_2') { stack.push(masks); masks = []; writing = true; }
        else if (tag === 'MODIFIER_STATE_3') { ref++; writing = false; }
        else if (tag === 'MODIFIER_STATE_4') {
          for (const saved of masks) draws.push({...saved, mask: false, restore: true, ref});
          ref = Math.max(0, ref - 1);
          masks = stack.pop() ?? [];
          writing = false;
        } else throw Error('Unsupported SC modifier');
      } else if (command.node.kind === 'image') {
        const texture = images?.get(command.src);
        if (texture) draws.push({command, owner, texture, mask: false, restore: false, ref});
      } else {
        draws.push({command, owner, mask: writing, restore: false, ref});
        if (writing) masks.push({command, owner});
      }
    }
    if (ref || stack.length || writing) throw Error('Unbalanced SC stencil display list');

    let imageDraws = 0;
    draws.forEach(({command, owner, texture, mask, restore, ref}, index) => {
      const {node, m, color, blend} = command;
      let geometry, map;
      if (texture) {
        geometry = this.quad(node.bounds, texture, node.fit);
        map = texture;
        imageDraws++;
      } else {
        if (node.kind !== 'shape') throw Error('SC display list contains an unsupported node');
        geometry = owner.geometries.get(node.id);
        if (!geometry) {
          geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(node.positions, 3));
          geometry.setAttribute('uv', new THREE.Float32BufferAttribute(node.uv, 2));
          geometry.setIndex(node.indices);
          owner.geometries.set(node.id, geometry);
          this.bank.geometries.add(geometry);
        }
        map = owner.textures.get(node.image);
      }
      let mesh = this.pool[index];
      if (!mesh) {
        const material = new THREE.ShaderMaterial({
          vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
          uniforms: {map: {value: null}, colorMul: {value: new THREE.Vector4()}, colorAdd: {value: new THREE.Vector3()}, colorAddAlpha: {value: 0}, isMask: {value: false}},
        });
        mesh = new THREE.Mesh(geometry, material);
        mesh.matrixAutoUpdate = false;
        this.pool.push(mesh);
        this.root.add(mesh);
      }
      mesh.geometry = geometry;
      mesh.visible = true;
      mesh.renderOrder = index;
      mesh.matrix.set(m[0], m[2], 0, m[4], m[1], m[3], 0, m[5], 0, 0, 1, 0, 0, 0, 0, 1);
      mesh.matrixWorldNeedsUpdate = true;
      const material = mesh.material;
      material.uniforms.map.value = map;
      // SC atlas shapes may share a draw (battle-sc-batch.mjs, same shader). Image quads (card art, portraits)
      // keep their own draw: their textures can have mipmaps, which the batch shader does not sample.
      material.userData.scSprite = !texture;
      material.uniforms.colorMul.value.fromArray(color);
      material.uniforms.colorAdd.value.fromArray(color, 4);
      material.uniforms.colorAddAlpha.value = color[7] ?? 0;
      material.stencilWrite = ref > 0 || mask || restore;
      material.stencilRef = ref;
      material.stencilFunc = THREE.EqualStencilFunc;
      material.stencilFail = material.stencilZFail = THREE.KeepStencilOp;
      material.stencilZPass = mask ? THREE.IncrementStencilOp : restore ? THREE.DecrementStencilOp : THREE.KeepStencilOp;
      material.colorWrite = !mask && !restore;
      material.uniforms.isMask.value = mask || restore;
      applyNativeScBlend(material, blend);
    });
    return {draws: draws.length, images: imageDraws, seconds, cardClips, texts};
  }

  dispose() {
    for (const mesh of this.pool) mesh.material.dispose();
    for (const geometry of this.quads.values()) geometry.dispose();
    this.root.removeFromParent();
  }
}
