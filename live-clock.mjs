// Presentation clock for live spectator frames.
//
// Frames carry the capture's receive time (timeMs), but the game server
// delivers ticks in bundles (for example 6-7 ticks about every 0.3 s), so
// presenting by receive time makes motion jump forward and then stall. The game
// itself advances one logic tick per 50 ms. Frames are therefore re-timed to the
// tick, and live frames are played behind a jitter buffer sized from how late
// frames actually become available. Spectators accept a few seconds of delay
// (the owner allows 5-10 s); stalls and jumps are not acceptable.

export const TICK_MS = 50;

// Re-times frames of one scene to `firstTimeMs + (tick - firstTick) * 50`.
// The original receive time is kept as `receivedTimeMs`.
export class TickRetimer {
  constructor() {
    this.base = null;
  }

  apply(frames, scene) {
    return frames.map(frame => {
      if (!scene || frame?.generation !== scene.generation) return frame;
      if (!Number.isInteger(frame.tick) || !Number.isFinite(frame.timeMs)) return frame;
      if (this.base?.scene !== scene) this.base = {scene, tick: frame.tick, timeMs: frame.timeMs};
      const timeMs = this.base.timeMs + (frame.tick - this.base.tick) * TICK_MS;
      return timeMs === frame.timeMs ? frame : {...frame, timeMs, receivedTimeMs: frame.timeMs};
    });
  }
}

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

// Presentation time = now - lag. A frame is on time when lag >= (arrival - frame time),
// so the target lag is a high percentile of that offset plus a margin, kept within
// [minDelay, maxDelay] above the most punctual frame.
export class LiveJitterBuffer {
  constructor({minDelayMs = 3500, maxDelayMs = 10000, marginMs = 700, windowMs = 20000, warmupMs = 2000,
    slowDownRate = 0.1, catchUpRate = 0.04, snapMs = 4000} = {}) {
    Object.assign(this, {minDelayMs, maxDelayMs, marginMs, windowMs, warmupMs, slowDownRate, catchUpRate, snapMs});
    this.reset();
  }

  reset() {
    this.samples = [];
    this.lag = null;
    this.target = null;
    this.startedAt = null;
    this.lastNow = null;
    this.underruns = 0;
    this.diagnostics = {lagMs: null, targetMs: null, bufferMs: null, samples: 0, underruns: 0};
  }

  // Frames became available at wall time `now` (performance.now()).
  observe(frames, now) {
    if (!frames.length) return;
    this.startedAt ??= now;
    const offsets = frames.filter(frame => Number.isFinite(frame?.timeMs)).map(frame => now - frame.timeMs);
    if (!offsets.length) return;
    // A connection starts with a backlog of older frames. During warm-up only the
    // newest frame of each batch is counted, so the backlog does not inflate the delay.
    const warm = now - this.startedAt >= this.warmupMs;
    for (const offset of warm ? offsets : [Math.min(...offsets)]) this.samples.push({now, offset});
    while (this.samples.length && now - this.samples[0].now > this.windowMs) this.samples.shift();
    const sorted = this.samples.map(sample => sample.offset).sort((a, b) => a - b);
    const punctual = sorted[0];
    const late = warm ? percentile(sorted, 0.98) : punctual;
    this.target = Math.min(punctual + this.maxDelayMs, Math.max(punctual + this.minDelayMs, late + this.marginMs));
    this.punctual = punctual;
    if (this.lag === null || Math.abs(this.target - this.lag) > this.snapMs) this.lag = this.target;
    this.diagnostics.samples = this.samples.length;
  }

  // Current presentation time. Lag moves toward the target by slightly slowing
  // down or speeding up playback instead of jumping.
  time(now) {
    if (this.lag === null) return null;
    const dt = this.lastNow === null ? 0 : Math.min(250, Math.max(0, now - this.lastNow));
    this.lastNow = now;
    const difference = this.target - this.lag;
    if (difference > 0) this.lag += Math.min(difference, dt * this.slowDownRate);
    else if (difference < 0) this.lag -= Math.min(-difference, dt * this.catchUpRate);
    Object.assign(this.diagnostics, {lagMs: Math.round(this.lag), targetMs: Math.round(this.target),
      bufferMs: Math.round(this.lag - this.punctual)});
    return now - this.lag;
  }

  // The presentation reached the newest frame before more arrived.
  underrun() {
    this.underruns++;
    this.diagnostics.underruns = this.underruns;
  }
}
