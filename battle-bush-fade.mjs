// Grass near a living character turns see-through (RenderSystem::updateTileGraphics, libg 70.757 0x843b6c, Astra 0277).
// Spectating counts both teams. Tiles with |dx|,|dy| <= 2 and |dx|+|dy| < 4 around the foot tile are in view.
// 0x845494 excludes inert character objects and holders of the DisableVisionInBush trait.
// Every update first raises each see-through tile by 2/s, then lowers each tile in view by 4/s, never below 0.3;
// both steps truncate to a byte (lowest value 76/255).
// The same pass (0x8461d4..0x8462a8) then lowers every wall tile whose tile+0x8e flag is set and that the grass step
// did not already lower, with the same byte rule. The flag is wire bit 0x1a9 (src/protocol/vision-tiles.js,
// frame.tileFlag8eChanges): fe6fd0 sets it for a wall inside a Meeple cheat area (MeepleCheatArea, f9c8ec) of the
// receiving player, so Meeple's ulti walls turn see-through.
import * as THREE from '/assets/vendor/three/build/three.module.js';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {ACTOR_COMPOSITE_GROUP_ORDER} from './battle-world-pass-order.mjs';
import * as bushSources from './battle-bush-vision-sources.mjs';
const {sourceAssetVersion, firstCharacter, lastCharacter, requiresTypeSeven,
  disableVisionTraitIndices, defaultDisabledCharacters} = bushSources;

const OPAQUE = 255;
const LOWEST = 76;
const RADIUS = 2;
const fadeStep = timeMs => Math.floor(timeMs * 60 / 1000 + 1e-7);

function advanceFade(bytes, inView, steps) {
  for (let i = 0; i < steps; i++) stepBushBytes(bytes, inView, 1 / 60);
}

// CharacterClient::isAlive is HP > 0. fa1f14 uses the character data and the
// effective wire type; 1025c1c checks the trait container of this instance.
export function characterRevealsBush(object, assetVersion = sourceAssetVersion) {
  if (object.kind !== 'character' || !(object.health > 0)) return false;
  const id = object.resourceId;
  const type = object.renderState?.characterType ?? object.raw?.characterType;
  if (assetVersion !== sourceAssetVersion) return type === 0;
  if (type !== 7) {
    const known = Number.isInteger(id) && id >= firstCharacter && id <= lastCharacter;
    if (known ? requiresTypeSeven.has(id) : type !== 0) return false;
  }
  const traits = object.renderState?.baseTraits ?? object.raw?.base?.traits;
  if (Array.isArray(traits?.indices)) {
    return !traits.indices.some(index => disableVisionTraitIndices.has(index));
  }
  // Older displays may omit the container. Use only the authored default for
  // that exact character; a received empty list above is authoritative.
  return !defaultDisabledCharacters.has(id);
}

// RevealInForest tests the tile centre against the exact world-space circle.
// Ordinary Vision tests integer offsets from the source tile centre.
function addAreaVision(tiles, map, object) {
  const area = bushSources.revealAreas?.get(object.resourceId);
  const {x, y} = object.position ?? {};
  if (!area || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const unit = map.unitsPerTile;
  const column = Math.floor(x / unit), row = Math.floor(y / unit);
  const extent = area.worldCircle ? Math.ceil(area.radius / unit) : Math.floor(area.radius / unit);
  if (extent < 1) return;
  const radiusSquared = area.worldCircle ? area.radius ** 2 : extent ** 2;
  // Clip the bounds first: ControllerVisionArea can cover the entire map.
  for (let r = Math.max(0, row - extent); r <= Math.min(map.height - 1, row + extent); r++) {
    const dy = area.worldCircle ? (r + 0.5) * unit - y : r - row;
    for (let c = Math.max(0, column - extent); c <= Math.min(map.width - 1, column + extent); c++) {
      const dx = area.worldCircle ? (c + 0.5) * unit - x : c - column;
      if (dx * dx + dy * dy <= radiusSquared) tiles.add(r * map.width + c);
    }
  }
}

export function bushViewTiles(map, frame, assetVersion = sourceAssetVersion) {
  const tiles = new Set(), unit = map?.unitsPerTile;
  if (!(unit > 0)) return tiles;
  for (const object of frame?.objects ?? []) {
    if (object.kind === 'areaEffect' && assetVersion === sourceAssetVersion) {
      addAreaVision(tiles, map, object);
      continue;
    }
    if (!characterRevealsBush(object, assetVersion)) continue;
    const {x, y} = object.position ?? {};
    if (![x, y].every(Number.isFinite)) continue;
    const column = Math.floor(x / unit), row = Math.floor(y / unit);
    for (let dy = -RADIUS; dy <= RADIUS; dy++) for (let dx = -RADIUS; dx <= RADIUS; dx++) {
      const c = column + dx, r = row + dy;
      if (Math.abs(dx) + Math.abs(dy) < 2 * RADIUS && c >= 0 && r >= 0 && c < map.width && r < map.height) tiles.add(r * map.width + c);
    }
  }
  return tiles;
}

/** Advances the see-through bytes in place. Tiles at 255 are not stored. */
export function stepBushBytes(bytes, inView, dt) {
  if (dt > 0) for (const [tile, byte] of bytes) {
    const next = Math.trunc(Math.min(1, byte / 255 + 2 * dt) * 255);
    if (next >= OPAQUE) bytes.delete(tile); else bytes.set(tile, next);
  }
  if (dt > 0) for (const tile of inView) {
    const value = Math.max(.3, Math.min(1, (bytes.get(tile) ?? OPAQUE) / 255 - 4 * dt)), next = Math.trunc(value * 255);
    if (next < OPAQUE) bytes.set(tile, next);
  }
  return bytes;
}

function fadeMaterial(material, instanced) {
  const output = /gl_FragColor=vec4\(color\.rgb,color\.a\);/g;
  if (!material?.isShaderMaterial || !output.test(material.fragmentShader)) return null;
  const copy = material.clone(), premultiplied = material.premultipliedAlpha;
  const faded = premultiplied ? 'gl_FragColor=vec4(color.rgb*bushAlpha,color.a*bushAlpha);' : 'gl_FragColor=vec4(color.rgb,color.a*bushAlpha);';
  copy.fragmentShader = `${instanced ? 'varying float bushAlpha;' : 'uniform float bushAlpha;'}\n${material.fragmentShader.replace(output, faded)}`;
  if (instanced) copy.vertexShader = 'attribute float bushInstanceAlpha;varying float bushAlpha;\n'
    + material.vertexShader.replace('void main(){', 'void main(){bushAlpha=bushInstanceAlpha;');
  else copy.uniforms.bushAlpha = {value: 1};
  copy.transparent = true;
  copy.depthWrite = false;   // what stands in the grass stays visible through it
  if (!premultiplied) copy.blending = THREE.NormalBlending;
  copy.needsUpdate = true;
  return copy;
}

/** Wall tiles flagged by tile+0x8e, kept in tick order from the received changes. */
function applyFlagChanges(flags, frame) {
  for (const change of frame?.tileFlag8eChanges ?? []) {
    if (!Number.isInteger(change?.index)) continue;
    if (change.flag8e === true) flags.add(change.index); else flags.delete(change.index);
  }
}

export class BattleBushFade {
  constructor({map, records, offset, materials, assetVersion = sourceAssetVersion}) {
    Object.assign(this, {map, offset, materials, assetVersion});
    this.tiles = new Map();
    // Every other tile model, by tile: the wall tiles a received tile+0x8e flag can fade.
    this.walls = new Map();
    for (const record of records) {
      if (!Number.isInteger(record.spec.tileIndex)) continue;
      if (record.spec.kind === 'Forest') this.tiles.set(record.spec.tileIndex, record);
      else if (record.spec.kind !== 'environment') {
        if (!this.walls.has(record.spec.tileIndex)) this.walls.set(record.spec.tileIndex, []);
        this.walls.get(record.spec.tileIndex).push(record);
      }
    }
    this.bytes = new Map();
    this.recorded = new Map();
    this.recordingBytes = new Map();
    this.previousView = new Set();
    this.recordFlags = new Set();
    this.overlays = new Map();
    this.impostors = new Set();
    this.lastTimeMs = null;
    this.diagnostics = {forestTiles: this.tiles.size, seeThrough: 0, flaggedWalls: 0, lowest: LOWEST, source: 'libg 70.757 0x843b6c updateTileGraphics'};
  }

  /** The tile models one see-through byte belongs to (a grass tile, or the models of a flagged wall tile). */
  recordsOf(tile) {
    const forest = this.tiles.get(tile);
    return forest ? [forest] : this.walls.get(tile) ?? [];
  }

  allRecords() {
    return [...this.tiles.values(), ...[...this.walls.values()].flat()];
  }

  overlay(source) {
    if (this.overlays.has(source)) return this.overlays.get(source);
    const refs = this.allRecords().flatMap(record => record.batchRefs.filter(ref => ref.mesh === source));
    const material = fadeMaterial(source.material, true);
    let entry = null;
    if (material) {
      const mesh = new THREE.InstancedMesh(source.geometry.clone(), material, refs.length);
      const alpha = new THREE.InstancedBufferAttribute(new Float32Array(refs.length), 1);
      alpha.setUsage(THREE.DynamicDrawUsage);
      mesh.geometry.setAttribute('bushInstanceAlpha', alpha);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.name = source.name + ':see-through';
      mesh.renderOrder = source.renderOrder;
      mesh.count = 0;
      mesh.boundingSphere = source.boundingSphere?.clone() ?? null;
      applyNativeMainDepthRange(mesh, source.userData.terrainLayer);
      // Non-atlas fallback for explicitly disabled native surfaces.
      if (!this.group) {
        this.group = new THREE.Group();
        this.group.name = 'see-through-grass';
        this.group.renderOrder = ACTOR_COMPOSITE_GROUP_ORDER;
        source.parent.add(this.group);
      }
      this.group.add(mesh);
      this.materials.setPresentationOffset(mesh, this.offset);
      entry = {mesh, alpha, used: 0};
    }
    this.overlays.set(source, entry);
    return entry;
  }

  /** True while the opaque copy of this tile must stay hidden. */
  seeThrough(tile) { return this.bytes.has(tile); }

  record(frame, capacity = Infinity) {
    if (!this.tiles.size && !this.walls.size || !Number.isInteger(frame?.tick) || !Number.isFinite(frame.timeMs)) return;
    const previous = this.lastRecorded;
    if (previous && (previous.generation !== frame.generation || frame.tick < previous.tick || frame.timeMs < previous.timeMs)) {
      this.recorded.clear();
      this.recordFlags.clear();
    }
    applyFlagChanges(this.recordFlags, frame);
    const gap = !previous || previous.generation !== frame.generation || frame.tick !== previous.tick + 1 ||
      frame.timeMs < previous.timeMs || frame.timeMs - previous.timeMs > 1000;
    const open = new Set(frame.openTiles ?? []);
    const present = tile => this.recordsOf(tile).some(({spec}) => {
      const opened = open.has(tile) || frame.tileOriginalOpen?.[tile] === '1';
      return spec.visibleWhen === 'currentOpen' ? opened : spec.visibleWhen !== 'notCurrentOpen' || !opened;
    });
    const inView = bushViewTiles(this.map, frame, this.assetVersion);
    for (const tile of inView) if (!this.tiles.has(tile)) inView.delete(tile);
    for (const tile of this.recordFlags) if (!this.tiles.has(tile)) inView.add(tile);
    for (const tile of inView) if (!present(tile)) inView.delete(tile);
    const bytes = this.recordingBytes;
    if (gap) {
      bytes.clear();
      for (const tile of inView) bytes.set(tile, LOWEST);
    } else {
      advanceFade(bytes, this.previousView, fadeStep(frame.timeMs) - fadeStep(previous.timeMs));
      for (const tile of bytes.keys()) if (!present(tile)) bytes.delete(tile);
    }
    // Store the tiny set of active or recovering tiles. The bottom byte is opacity;
    // bit 8 marks a tile whose fade must continue between this observation and the next.
    const entries = [];
    for (const [tile, alpha] of bytes) entries.push(tile * 512 + (inView.has(tile) ? 256 : 0) + alpha);
    for (const tile of inView) if (!bytes.has(tile)) entries.push(tile * 512 + 256 + OPAQUE);
    const sample = {tick:frame.tick, timeMs:frame.timeMs, generation:frame.generation, entries:Uint32Array.from(entries)};
    this.previousView = inView;
    this.lastRecorded = sample;
    this.recorded.set(frame.tick, sample);
    while (this.recorded.size > capacity) this.recorded.delete(this.recorded.keys().next().value);
  }

  recordTimeline(frames) {
    this.recorded.clear();
    this.recordFlags.clear();
    this.lastRecorded = null;
    for (const frame of frames) this.record(frame);
  }

  update(frame, applyVisibility) {
    const timeMs = frame?.presentationTimeMs ?? frame?.timeMs;
    if (!Number.isFinite(timeMs) || frame?.preview === true) return;
    const before = new Set(this.bytes.keys()), sample = this.recorded.get(frame.tick);
    if (sample && sample.timeMs === frame.timeMs && sample.generation === frame.generation) {
      this.bytes.clear();
      const inView = new Set();
      for (const packed of sample.entries) {
        const tile = Math.floor(packed / 512), alpha = packed & 255;
        if (alpha < OPAQUE) this.bytes.set(tile, alpha);
        if (packed & 256) inView.add(tile);
      }
      advanceFade(this.bytes, inView, Math.min(60, fadeStep(timeMs) - fadeStep(frame.timeMs)));
    } else {
      // Without a recorded sample the latest received wall flags stand in for this frame's.
      const inView = new Set([...bushViewTiles(this.map, frame, this.assetVersion)].filter(tile => this.tiles.get(tile)?.root.visible));
      for (const tile of this.recordFlags) if (!this.tiles.has(tile) && this.recordsOf(tile).some(record => record.root.visible)) inView.add(tile);
      const dt = this.lastTimeMs === null ? -1 : (timeMs - this.lastTimeMs) / 1000;
      if (dt < 0 || dt > 1) {
        this.bytes.clear();
        for (const tile of inView) this.bytes.set(tile, LOWEST);
      } else stepBushBytes(this.bytes, inView, dt);
    }
    this.lastTimeMs = timeMs;
    for (const tile of this.bytes.keys()) if (!this.recordsOf(tile).some(record => record.root.visible)) this.bytes.delete(tile);
    for (const tile of new Set([...before, ...this.bytes.keys()])) {
      if (before.has(tile) !== this.bytes.has(tile)) for (const record of this.recordsOf(tile)) applyVisibility(record);
    }
    this.draw();
    this.diagnostics.seeThrough = this.bytes.size;
    this.diagnostics.flaggedWalls = [...this.bytes.keys()].filter(tile => !this.tiles.has(tile)).length;
  }

  // 89e850..89ea20 renders each partially transparent tile to an impostor,
  // then tints one depth-tested layer-7 quad with its alpha byte.
  impostorRows() {
    if (!this.useImpostors) return [];
    const rows = [];
    for (const [tile, byte] of this.bytes) for (const [part, record] of this.recordsOf(tile).entries()) {
      if (!record.root.visible) continue;
      if (record.batchRefs.length && !record.captureRoot) {
        const group = new THREE.Group();
        const inverse = record.root.matrix.clone().invert();
        for (const ref of record.batchRefs) {
          const mesh = new THREE.Mesh(ref.mesh.geometry, ref.mesh.material);
          mesh.matrix.multiplyMatrices(inverse, ref.matrix);
          mesh.matrixAutoUpdate = false;
          group.add(mesh);
        }
        this.materials.setPresentationOffset(group, this.offset);
        record.root.add(group);
        record.captureRoot = group;
        this.impostors.add(record);
      }
      if (record.captureRoot) record.captureRoot.visible = true;
      const offsetY = Math.trunc(Math.fround(record.spec.position.y * Math.fround(1 / 300))) & 1 ? 294 : 297;
      rows.push({id:(this.tiles.has(tile) ? 'forest-' : `wall-${part}-`) + tile, root:record.captureRoot ?? record.root, group:record.root,
        grassAlpha:byte / 255, sortOffsetY:offsetY});
    }
    for (const record of this.impostors) if (!this.bytes.has(record.spec.tileIndex)) record.captureRoot.visible = false;
    return rows;
  }

  draw() {
    if (this.useImpostors) {
      for (const entry of this.overlays.values()) if (entry) entry.mesh.visible = false;
      for (const record of this.allRecords()) if (record.fadedMeshes) this.restoreOrdinary(record);
      return;
    }
    for (const record of this.impostors) record.captureRoot.visible = false;
    for (const entry of this.overlays.values()) if (entry) entry.used = 0;
    for (const [tile, byte] of this.bytes) for (const record of this.recordsOf(tile)) {
      const alpha = byte / 255;
      for (const ref of record.batchRefs) {
        const entry = this.overlay(ref.mesh);
        if (!entry) continue;
        entry.mesh.setMatrixAt(entry.used, ref.matrix);
        entry.alpha.setX(entry.used++, alpha);
      }
      if (!record.batchRefs.length) this.drawOrdinary(record, alpha);
    }
    for (const entry of this.overlays.values()) if (entry) {
      entry.mesh.count = entry.used;
      entry.mesh.visible = entry.used > 0;
      entry.mesh.instanceMatrix.needsUpdate = true;
      entry.alpha.needsUpdate = true;
    }
    for (const record of this.allRecords()) {
      if (record.fadedMeshes && !this.bytes.has(record.spec.tileIndex)) this.restoreOrdinary(record);
    }
  }

  drawOrdinary(record, alpha) {
    if (!record.fadedMeshes) {
      record.fadedMeshes = [];
      record.root.traverse(node => {
        if (!node.isMesh || Array.isArray(node.material)) return;
        const material = fadeMaterial(node.material, false);
        if (material) record.fadedMeshes.push({node, original: node.material, material});
      });
      for (const row of record.fadedMeshes) row.node.material = row.material;
    }
    for (const row of record.fadedMeshes) row.material.uniforms.bushAlpha.value = alpha;
  }

  restoreOrdinary(record) {
    for (const row of record.fadedMeshes) { row.node.material = row.original; row.material.dispose(); }
    record.fadedMeshes = null;
  }

  dispose() {
    for (const entry of this.overlays.values()) if (entry) {
      entry.mesh.removeFromParent();
      entry.mesh.geometry.dispose();
      entry.mesh.material.dispose();
      entry.mesh.dispose();
    }
    for (const record of this.allRecords()) if (record.fadedMeshes) this.restoreOrdinary(record);
    this.group?.removeFromParent();
    for (const record of this.impostors) record.captureRoot.removeFromParent();
    this.impostors.clear();
    this.overlays.clear();
    this.bytes.clear();
    this.recorded.clear();
    this.recordingBytes.clear();
    this.previousView.clear();
    this.recordFlags.clear();
    this.lastRecorded = null;
  }
}
