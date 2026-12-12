import {nativeFloorStateAt} from './battle-native-hud-state.mjs';
const f = Math.fround;

export function createNativeMovieClipClock(frameCount, fps, {frameSkipping = 0} = {}) {
  if (!Number.isInteger(frameCount) || frameCount < 1 || !Number.isFinite(fps) || fps <= 0 || ![0, 1].includes(frameSkipping))
    throw new TypeError('Source frame count/fps and discrete native skipping mode required');
  return {frame: 0, frameCount, frameTime: f(1 / fps), accumulator: 0, start: -1, end: -1,
    loop: false, playMode: 0, frameSkipping, visible: true};
}

function setFrame(clock, frame) {
  if (frame === clock.end && !clock.loop && clock.playMode !== 2) {clock.accumulator = 0; clock.playMode = 2;}
  clock.frame = frame;
}

export function nativeMovieClipStop(clock, frame) {
  clock.start = frame; clock.end = -1; clock.loop = false;
  if (frame >= 0 && frame < clock.frameCount) setFrame(clock, frame);
  if (clock.playMode !== 2) {clock.playMode = 2; clock.accumulator = 0;}
  return clock;
}

export function nativeMovieClipPlay(clock, first, last, loop = false) {
  clock.start = first; clock.end = last; clock.loop = Boolean(loop && (last > first || last === -1));
  if (first >= 0 && first < clock.frameCount) setFrame(clock, first);
  const mode = first === last ? 2 : 0;
  if (clock.playMode !== mode) {clock.playMode = mode; clock.accumulator = 0;}
  return clock;
}

/** Forward discrete render clock at0x63e7a4. Hidden clips are omitted by Sprite
 * traversal before this function is called. Delta is added AFTER frame advance. */
export function advanceNativeMovieClipClock(clock, deltaSeconds) {
  const delta = f(deltaSeconds);
  if (!(delta > 0)) return clock;
  if (clock.playMode === 1) throw new Error('Reverse native MovieClip clock is outside this floor scope');
  if (clock.accumulator >= clock.frameTime) {
    const quotient = f(clock.accumulator / clock.frameTime), count = Math.trunc(quotient);
    clock.accumulator = f(clock.accumulator - clock.frameTime * Math.trunc(quotient));
    let frame = clock.frame + (clock.frameSkipping ? count : 1);
    if (clock.frameSkipping && clock.frame <= clock.end && frame > clock.end && !clock.loop) frame = clock.end;
    if (clock.loop) frame = (frame - clock.start) % (clock.end - clock.start + 1) + clock.start;
    setFrame(clock, frame % clock.frameCount);
  }
  if (clock.playMode <= 1) clock.accumulator = f(clock.accumulator + delta);
  return clock;
}

/** Replays native recurrence with a declared render cadence. Source packets do
 * not contain original render calls or pre-recording nested phases. */
export class NativeFloorClockSampler {
  constructor({manifest, sidecar, renderHz = 60, tickMs = 50, frameSkipping = 0}) {
    if (!(renderHz > 0) || !(tickMs > 0)) throw new TypeError('Positive reference cadence required');
    this.manifest = manifest; this.sidecar = sidecar; this.renderHz = renderHz; this.tickMs = tickMs;
    this.frameSkipping = frameSkipping; this.actors = new Map();
  }
  createActor(objectId) {
    const source = this.sidecar.actors[objectId]; if (!source) return null;
    const actor = {source, step: -1, roots: {}, firstUpdate: true, variant: null, state: null};
    this.actors.set(objectId, actor); return actor;
  }
  root(actor, name, variant) {
    if (actor.roots[name]) return actor.roots[name];
    const entry = this.manifest.variants[variant]?.children[name]; if (!entry) return null;
    const make = (id, path) => {
      const node = this.manifest.nodes[id];
      if (node.kind === 'shape') return {id, path, children: []};
      return {id, path, clock: createNativeMovieClipClock(node.frames.length, node.fps, {frameSkipping: this.frameSkipping}),
        children: node.children.map((child, index) => make(child[0], path + '/' + index))};
    };
    const root = make(entry.nodeId, name); nativeMovieClipStop(root.clock, 0); root.clock.visible = false;
    actor.roots[name] = root; return root;
  }
  stepActor(actor, state, delta) {
    actor.state = state; actor.variant = state.variant;
    for (const name of ['ulti_ring', 'oc_ulti_ring', 'ulti_ready', 'oc_ready', 'oc_ulti_ready']) {
      const root = this.root(actor, name, state.variant); if (!root) continue;
      const visible = Boolean(state.baseVisible && state.indicators[name]);
      if (!visible) nativeMovieClipStop(root.clock, 0);
      else if (root.clock.frame === 0) {
        if (actor.firstUpdate) nativeMovieClipStop(root.clock, root.clock.frameCount - 1);
        else nativeMovieClipPlay(root.clock, 1, root.clock.frameCount - 1, false);
      }
      root.clock.visible = visible;
      if (visible) this.renderNode(root, delta);
    }
    actor.firstUpdate = false;
  }
  renderNode(entry, delta) {
    if (!entry.clock) return;
    advanceNativeMovieClipClock(entry.clock, delta);
    const node = this.manifest.nodes[entry.id];
    for (const [index] of node.frames[entry.clock.frame]) this.renderNode(entry.children[index], delta);
  }
  sample(objectId, tick) {
    const source = this.sidecar.actors[objectId];
    if (!source || tick < source.firstTick || tick > source.lastTick) return null;
    const target = Math.floor((tick - source.firstTick) * this.tickMs * this.renderHz / 1000 + 1e-8);
    let actor = this.actors.get(objectId);
    if (!actor || target < actor.step) actor = this.createActor(objectId);
    while (actor.step < target) {
      actor.step++;
      const inputTick = source.firstTick + actor.step * 1000 / this.renderHz / this.tickMs;
      const state = nativeFloorStateAt(this.sidecar, objectId, inputTick + 1e-8);
      if (state) this.stepActor(actor, state, f(1 / this.renderHz));
    }
    const frameByNode = {}, children = [];
    const collect = entry => {if (entry.clock) frameByNode[entry.path] = entry.clock.frame; for (const child of entry.children) collect(child);};
    for (const [name, root] of Object.entries(actor.roots)) {collect(root); if (root.clock.visible) children.push(name);}
    return {frameByNode, children, variant: actor.variant, state: actor.state, renderHz: this.renderHz,
      frameSkipping: this.frameSkipping, originalRenderCadenceRecovered: false, originalNestedPhaseRecovered: false,
      clockEvidence: 'current MovieClip control/render recurrence; explicit reference cadence and zero initial child phase'};
  }
  clear() {this.actors.clear();}
}
