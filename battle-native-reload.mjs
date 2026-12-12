import {multiplyScMatrix, multiplyScColor} from './battle-native-hud-state.mjs';
const f = Math.fround;
const int = value => Number.isInteger(value);

export function nativeReloadMaximum({base, modifier48, flat347, percent348}) {
  if (![base, modifier48, flat347, percent348].every(int)) throw new TypeError('Explicit native capacity inputs required');
  const total = (base + Math.max(0, modifier48) + flat347) | 0;
  return (total + Math.trunc(Math.imul(total, percent348) / 100)) | 0;
}

export function nativeReloadSelection({maxAmmo, attackPattern = 0, useHoldAim = false, useNormalAmmoIndicator = false,
  holdPattern = null, unique = 0, modifier48 = -1, firstSlotWidth = null, sourceMatrices = null}) {
  if (!int(maxAmmo)) throw new TypeError('Native maximum ammo required');
  let single = !useNormalAmmoIndicator && ([15, 26].includes(attackPattern) || useHoldAim || holdPattern === 17);
  single ||= maxAmmo > 4 || unique === 26;
  const four = maxAmmo === 4 || modifier48 !== -1;
  const clip = single ? 'reload_3' : four ? 'reload_2' : 'reload', capacity = single ? 1 : four ? 4 : 3;
  let matrix = sourceMatrices?.[clip]?.slice() ?? null;
  if (matrix) {
    matrix[4] = sourceMatrices[single ? 'reload' : four ? 'reload_2' : 'reload_3'][4];
    const factor = !single && maxAmmo === 1 ? 1 : maxAmmo === 2 ? .5 : 0;
    if (factor) {
      if (!Number.isFinite(firstSlotWidth)) throw new TypeError('Native first-slot width is required to center a partial bar');
      matrix[4] = f(f(firstSlotWidth * factor) * f(matrix[0]) + f(matrix[4]));
    } else matrix[4] = f(matrix[4]);
  }
  return {clip, capacity, single, matrix};
}

export function nativeReloadFrame(value, frameCount = 100) {
  if (!int(value) || !int(frameCount) || frameCount < 1) throw new TypeError('Integer ammo/charge and source frame count required');
  return Math.trunc(Math.imul(frameCount - 1, Math.max(0, Math.min(1000, value))) / 1000);
}

/** 0x87d3e0..0x87d5b8: the bar shows a hold charge instead of ammo unless UseNormalAmmoIndicator (+351);
 * then AttackPattern 15/17/26 (mask 0x4028000) or UseHoldAim (+350) selects it. */
export function nativeReloadHoldMode({attackPattern = 0, useHoldAim = false, useNormalAmmoIndicator = false}) {
  if (useNormalAmmoIndicator) return false;
  return (int(attackPattern) && attackPattern >= 0 && attackPattern <= 26 && ((1 << attackPattern) & 0x4028000) !== 0) || useHoldAim === true;
}

/** 0x87d878..0x87d900: the hold value of every slot from the Character+398 hold ticks (float).
 * AttackPattern 15 counts down 1000-trunc(h*16.666668); others fill trunc(h*1000/CustomValue), CustomValue 0 -> 60. */
export function nativeHoldCharge1000({holdTicks, attackPattern = 0, customValue = 0}) {
  if (!Number.isFinite(holdTicks) || !int(customValue)) throw new TypeError('Explicit hold ticks and CustomValue required');
  if (attackPattern === 15) return 1000 - Math.trunc(f(f(holdTicks) * f(16.666668)));
  return Math.trunc(f(f(f(holdTicks) * 1000) / f(customValue || 60)));
}

/** Ordinary ammo path. Hold-to-aim charge uses Character+398 and needs an
 * explicit converted charge1000, rather than pretending the ammo is that value. */
export function nativeReloadSlots({ammo1000, maxAmmo, capacity, holdToShoot = false, charge1000 = null, frameCount = 100}) {
  if (![ammo1000, maxAmmo, capacity].every(int)) throw new TypeError('Native reload values required');
  const maximum = Math.max(1, maxAmmo), rows = [];
  for (let index = 0; index < capacity; index++) {
    const value = charge1000 ?? (holdToShoot ? Math.trunc(ammo1000 / maximum) : ammo1000 - index * 1000);
    rows.push({index, name: 'attack_' + (index + 1), value, frame: nativeReloadFrame(value, frameCount), visible: index < maximum || capacity > 3});
  }
  return rows;
}

export function nativeReloadVisibility({objectId, modeOwnObjectId, healthMode678 = 0}) {
  if (healthMode678 === 1) return {visible: true, reason: 'native-health-mode-1'};
  if (healthMode678 === 2 || healthMode678 === 3) return {visible: false, reason: 'native-health-mode-2-or-3'};
  if (!int(objectId) || !int(modeOwnObjectId)) return {visible: false, reason: 'native-mode-own-object-not-bound'};
  return {visible: objectId === modeOwnObjectId, reason: 'native-character-760-owner-comparison'};
}

export function nativeReloadStateAt(sidecar, objectId, tick) {
  const actor = sidecar.actors[objectId]; if (!actor || tick < actor.firstTick || tick > actor.lastTick) return null;
  let low = 0, high = actor.changes.length - 1;
  while (low < high) {const mid = Math.ceil((low + high) / 2); if (actor.changes[mid].tick <= tick) low = mid; else high = mid - 1;}
  return actor.changes[low];
}

/** Original source graph, with per-attack discrete native frame selection.
 * Source scaling-grid metadata is retained; the linear leaf sampler does not
 * claim the native nine-slice vertex path has been reproduced. */
export function sampleNativeReloadGraph(manifest, {variant = 'player', clip, slots, matrix = null, charged = false}) {
  const source = manifest.variants[variant]?.children[clip]; if (!source) throw new Error('Unknown source reload clip');
  const leaves = [], scalingGrids = [];
  const walk = (id, transform, color, path, attackFrame = 0) => {
    const node = manifest.nodes[id]; if (!node) throw new Error('Missing source reload node');
    if (node.kind === 'shape') {leaves.push({shapeId: id, matrix: transform, color, path}); return;}
    if (node.scalingGrid) scalingGrids.push({path, bounds: node.scalingGrid});
    const frame = node.frames.length === 1 ? 0 : attackFrame;
    if (!node.frames[frame]) throw new Error('Reload frame out of source range');
    for (const [index, matrixId, colorId] of node.frames[frame]) {
      const child = node.children[index], slot = slots.find(row => row.name === child[1]);
      if (slot && !slot.visible) continue;
      let childColor = manifest.colors[colorId];
      if (child[1] === 'bar' && charged) childColor = [childColor[0], childColor[1], 0, childColor[3], 100 / 255, 100 / 255, childColor[6]];
      walk(child[0], multiplyScMatrix(transform, manifest.matrices[matrixId]), multiplyScColor(color, childColor),
        path + '/' + (child[1] || index), slot?.frame ?? attackFrame);
    }
  };
  walk(source.nodeId, matrix ?? manifest.matrices[source.matrix], manifest.colors[source.color], clip);
  return {leaves, scalingGrids, nativeNineSliceParity: false};
}
