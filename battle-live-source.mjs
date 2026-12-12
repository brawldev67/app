// Live playback source for the battle viewer (mailbox 0179, live contract v1).
//
// SSE events from GET /data/spectate/sessions/{id}/events (event: <type>, data: {credit,id,type,receivedAt,data}):
//   scene  data = {format:'bsinfo-live-scene', version:1, generation, gameMode, mapId, map, roster,
//                  observerContext, modeData, nativeVersion, assetVersion, assets?, tileOriginalOpen?, tileState}
//   frame  data = {generation, timeMs, tick, complete, source, objects, hudState, openTiles, tileState, ...}
//   reset  (reconnect/reset: a scene and the latest snapshot follow)
//
// The source keeps one generation at a time. A new scene generation clears the buffer. Frames
// go into a bounded ring buffer and are announced in batches (one callback per animation frame),
// so the viewer prepares the scene once and then only appends. complete=false is passed through
// as data, never interpreted as "everyone dead" or "terrain reset".

const SCENE_FORMAT = 'bsinfo-live-scene';

// Saved streams written before the availability field froze incomplete tile
// history. New streams may provide a usable cumulative set while still partial.
export function liveTileStateAvailable(frame){
  return frame?.tileState?.available??(frame?.tileState?.complete!==false);
}

export class BattleLiveSource {
  constructor({url, EventSourceImpl = globalThis.EventSource, capacity = 24000, onScene, onFrames, onStatus,
    schedule = callback => (globalThis.requestAnimationFrame ?? (fn => setTimeout(fn, 16)))(callback)} = {}) {
    if (!url) throw new TypeError('Live source URL required');
    if (typeof EventSourceImpl !== 'function') throw new TypeError('EventSource is not available');
    Object.assign(this, {url, EventSourceImpl, capacity, onScene, onFrames, onStatus, schedule});
    this.scene = null;
    this.frames = [];
    this.pending = [];
    this.flushQueued = false;
    this.lastTick = -Infinity;
    this.status = 'idle';
    this.diagnostics = {format: SCENE_FORMAT, version: 1, scenes: 0, frames: 0, dropped: {oldGeneration: 0, nonMonotonicTick: 0, capacity: 0, invalid: 0},
      incompleteFrames: 0, resets: 0, lastEventId: null, error: null};
  }

  start() {
    if (this.source) return this;
    this.setStatus('connecting');
    const source = new this.EventSourceImpl(this.url);
    this.source = source;
    const on = (type, handler) => source.addEventListener(type, event => {
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        this.diagnostics.dropped.invalid++;
        return;
      }
      this.diagnostics.lastEventId = event.lastEventId || payload.id || null;
      handler(payload.data ?? payload, payload);
    });
    on('scene', data => this.acceptScene(data));
    on('frame', data => this.acceptFrame(data));
    on('reset', () => {
      this.diagnostics.resets++;
      this.setStatus('resetting');
    });
    on('end', () => this.setStatus('ended'));
    source.addEventListener('open', () => this.setStatus(this.scene ? 'live' : 'waiting-scene'));
    source.addEventListener('error', () => {
      if (this.status !== 'ended' && this.status !== 'closed') this.setStatus('reconnecting');
    });
    return this;
  }

  acceptScene(scene) {
    if (scene?.format !== SCENE_FORMAT || scene.version !== 1 || !Number.isInteger(scene.generation)) {
      this.diagnostics.dropped.invalid++;
      this.diagnostics.error = 'unsupported scene';
      return;
    }
    const newGeneration = scene.generation !== this.scene?.generation;
    this.scene = scene;
    this.diagnostics.scenes++;
    this.diagnostics.generation = scene.generation;
    if (newGeneration) {
      this.frames = [];
      this.pending = [];
      this.lastTick = -Infinity;
    }
    this.setStatus('live');
    this.onScene?.(scene, {newGeneration});
  }

  acceptFrame(frame) {
    if (!this.scene) {
      this.diagnostics.dropped.oldGeneration++;
      return;
    }
    if (frame?.generation !== this.scene.generation) {
      this.diagnostics.dropped.oldGeneration++;
      return;
    }
    if (!Number.isFinite(frame.timeMs) || !Number.isInteger(frame.tick) || !Array.isArray(frame.objects)) {
      this.diagnostics.dropped.invalid++;
      return;
    }
    if (frame.tick <= this.lastTick) {
      this.diagnostics.dropped.nonMonotonicTick++;
      return;
    }
    this.lastTick = frame.tick;
    if (frame.complete === false) this.diagnostics.incompleteFrames++;
    this.frames.push(frame);
    this.pending.push(frame);
    this.diagnostics.frames++;
    if (this.frames.length > this.capacity) {
      const excess = this.frames.length - this.capacity;
      this.frames.splice(0, excess);
      this.diagnostics.dropped.capacity += excess;
    }
    if (!this.flushQueued) {
      this.flushQueued = true;
      this.schedule(() => this.flush());
    }
  }

  flush() {
    this.flushQueued = false;
    if (!this.pending.length) return;
    const batch = this.pending;
    this.pending = [];
    this.onFrames?.(batch, this);
  }

  get firstTimeMs() {
    return this.frames[0]?.timeMs ?? 0;
  }

  get lastTimeMs() {
    return this.frames.at(-1)?.timeMs ?? 0;
  }

  setStatus(status) {
    if (this.status === status) return;
    this.status = status;
    this.diagnostics.status = status;
    this.onStatus?.(status, this);
  }

  close() {
    this.source?.close();
    this.source = null;
    this.setStatus('closed');
  }
}
