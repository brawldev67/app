// Current 70.757 HUD controller kernels. Metrics and surviving clip clocks are
// explicit inputs; packet data is not modified.
const f = Math.fround;

export function nativeFloorWorldMatrix({tilePosition, cameraFlip = false}) {
  if (!Array.isArray(tilePosition) || tilePosition.length !== 3 || !tilePosition.every(Number.isFinite))
    throw Error('Explicit native tile XYZ required for the floor stage');
  const x = cameraFlip ? -6.25 : 6.25, y = -x;
  return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, 0, 0, f(f(tilePosition[0]) * 300), f(f(tilePosition[1]) * -300), 0, 1];
}

export function nativeFloorStateAt(sidecar, objectId, tick) {
  const actor = sidecar.actors[objectId];
  if (!actor || tick < actor.firstTick || tick > actor.lastTick) return null;
  let low = 0, high = actor.changes.length - 1;
  while (low < high) {const middle = Math.ceil((low + high) / 2); if (actor.changes[middle].tick <= tick) low = middle; else high = middle - 1;}
  return actor.changes[low];
}

/** e58488 width pass and integer height-fit search, center=false/strip=false.
 * measure(size) supplies {width,height} from the caller's shaped text backend. */
export function nativeFitTextSize(originalSize, bounds, measure, {autoAdjust = false} = {}) {
  if (!Number.isInteger(originalSize) || originalSize < 0 || ![bounds.width, bounds.height].every(Number.isFinite))
    throw Error('Native text fit requires integer source size and finite field bounds');
  let size = originalSize, widthReduced = false, heightReduced = false, heightTests = 0;
  let metrics = measure(size);
  if (![metrics.width, metrics.height].every(Number.isFinite)) throw Error('Native text metrics unavailable');
  if (f(metrics.width) > f(bounds.width)) {
    size = Math.trunc(f(f(f(bounds.width) * f(size)) / f(metrics.width))); widthReduced = true;
  }
  if (!autoAdjust) {
    const height = f(measure(size).height);
    if (height > f(bounds.height)) {
      heightReduced = true;
      let high = size, low = Math.trunc(f(f(f(bounds.height) * f(size)) / height));
      let middle = low + Math.trunc((high - low) / 2);
      for (let remaining = 30; remaining > 0; remaining--) {
        size = middle; heightTests++;
        if (f(measure(size).height) > f(bounds.height)) high = middle; else low = middle;
        if (low >= high - 1) {size = low; break;}
        middle = low + Math.trunc((high - low) / 2);
      }
    }
  }
  return {fontSize: size, originalSize, widthReduced, heightReduced, heightTests, textElided: false};
}

/** 879654..8797f8 visibility decisions, including mutually selected ring/ready
 * variants. The constructor hides these controls at frame zero. */
export function nativeFloorIndicatorGates({usingUlti, ultiReady, overchargeActive, overchargeReady}) {
  if (![usingUlti, ultiReady, overchargeActive, overchargeReady].every(x => typeof x === 'boolean'))
    throw Error('Native floor gates require all four current inputs');
  return {
    ulti_ring: usingUlti && !ultiReady && !overchargeActive,
    oc_ulti_ring: usingUlti && !ultiReady && overchargeActive && !overchargeReady,
    ulti_ready: ultiReady && !usingUlti && !overchargeActive && !overchargeReady,
    oc_ready: !usingUlti && !ultiReady && !overchargeActive && overchargeReady,
    oc_ulti_ready: ultiReady && !usingUlti && (overchargeActive || overchargeReady),
    oc_ring: false,
  };
}

export function nativeSpectatorFloorState(object, player, {viewTeamIndex, ownPlayerIndex = -1, hasOvercharge, visible = true} = {}) {
  const raw = object.raw ?? {}, missing = [];
  const variant = Number.isInteger(viewTeamIndex) && Number.isInteger(object.teamIndex)
    ? object.teamIndex === viewTeamIndex ? 'ally' : 'enemy' : null;
  const supportedHero = object.kind === 'character' && raw.characterType === 0;
  const baseVisible = supportedHero && visible && Number.isFinite(object.health) && object.health > 0 && variant != null;
  const result = {actorId: object.objectId, variant, baseVisible, indicators: {}, missing,
    scope: 'spectator hero; current Character floor controller', nativeFullClockParity: false};
  if (!baseVisible) {result.reason = !supportedHero ? 'outside-hero-scope' : 'actor-not-visible'; return result;}
  if (ownPlayerIndex !== -1) {result.reason = 'own-input-prediction-not-bound'; return result;}
  const flag = key => {
    if (raw.hasFlags_240 === false && ['flag_2dc', 'flag_2de'].includes(key)) return false;
    if (typeof raw[key] === 'boolean') return raw[key];
    if (hasOvercharge === false && ['flag_345', 'flag_346'].includes(key)) return false;
    missing.push(key); return null;
  };
  const ready = player?.playerIndex === object.playerIndex ? player.raw?.reads?.find(row => row.tag === '0x151')?.value : null;
  if (typeof ready !== 'boolean') missing.push('player.tag_151');
  const ownUlti = flag('flag_2dc'), otherUsing = flag('flag_2de'), active = flag('flag_346'), charged = flag('flag_345');
  if (missing.length) {result.reason = 'floor-state-unavailable'; return result;}
  result.inputs = {usingUlti: ready && ownUlti || otherUsing, ultiReady: ready && !ownUlti,
    overchargeActive: active, overchargeReady: charged};
  result.indicators = nativeFloorIndicatorGates(result.inputs); result.reason = 'source-state-bound';
  return result;
}

export function multiplyScMatrix(a, b) {
  return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
}

// Parent then child. Additions follow the SC shader's premultiplied texture rule.
export function multiplyScColor(parent, child) {
  return [parent[0] * child[0], parent[1] * child[1], parent[2] * child[2], parent[3] * child[3],
    parent[4] + parent[0] * child[4], parent[5] + parent[1] * child[5], parent[6] + parent[2] * child[6]];
}

/** Sample exact graph transforms at explicit integer frame indices. Every
 * animated node needs its own clock input; no root-age propagation is assumed. */
export function sampleNativeFloorGraph(manifest, variant, childName, frameByNode = {}) {
  const entry = manifest.variants[variant]?.children[childName];
  if (!entry) throw Error('Unknown native floor source child');
  const leaves = [], missingClocks = [];
  function visit(id, matrix, color, path) {
    const node = manifest.nodes[id];
    if (!node) throw Error('Missing native floor graph node');
    if (node.kind === 'shape') {leaves.push({shapeId: node.id, matrix, color, path}); return;}
    let frame = node.frames.length === 1 ? 0 : frameByNode[path] ?? frameByNode[id];
    if (!Number.isInteger(frame)) {missingClocks.push({nodeId: node.id, path, frameCount: node.frames.length, fps: node.fps}); return;}
    if (frame < 0 || frame >= node.frames.length) throw Error('Native floor frame outside source bounds');
    for (const [index, matrixId, colorId] of node.frames[frame]) {
      const child = node.children[index];
      visit(child[0], multiplyScMatrix(matrix, manifest.matrices[matrixId]), multiplyScColor(color, manifest.colors[colorId]), `${path}/${index}`);
    }
  }
  visit(entry.nodeId, manifest.matrices[entry.matrix], manifest.colors[entry.color], childName);
  return {leaves, missingClocks, complete: !missingClocks.length};
}
