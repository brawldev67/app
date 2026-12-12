// Viewer quality tiers. Phones get a lighter default, and a frame pacer that
// caps to 30 fps only while the draws themselves are measured slow.
// Override with ?quality=high or ?quality=low.

export function lightweightModeEnabled() {
  try { return globalThis.localStorage?.getItem('bsinfo-lightweight-beta-v1') === '1'; }
  catch { return false; }
}

function requestedQuality() {
  try {
    const value = new URL(globalThis.location?.href ?? 'http://local/').searchParams.get('quality');
    return ['high', 'low'].includes(value) ? value : null;
  } catch {
    return null;
  }
}

function mobileDevice() {
  const agent = globalThis.navigator?.userAgent ?? '';
  const coarse = globalThis.matchMedia?.('(pointer: coarse)')?.matches === true;
  return coarse || /Android|iPhone|iPad|iPod|Mobile/i.test(agent);
}

export function viewerQuality() {
  const requested = requestedQuality();
  const mobile = mobileDevice();
  const tier = requested ?? (mobile ? 'mobile' : 'high');
  const devicePixelRatio = globalThis.devicePixelRatio ?? 1;
  const lightweight = lightweightModeEnabled();
  const maxPixelRatio = lightweight ? .8 : tier === 'high' ? 2 : tier === 'mobile' ? 1.5 : 1;
  return {
    tier: lightweight ? 'lightweight' : tier,
    mobile,
    requested,
    lightweight,
    pixelRatio: lightweight ? Math.max(.5, Math.min(maxPixelRatio, devicePixelRatio)) : Math.max(1, Math.min(maxPixelRatio, devicePixelRatio)),
    // The native actor-impostor pass draws the character outlines, so it stays on.
    // Phones use its non-MSAA variant (the game has the same path for devices
    // without multisampling); resolving a multisampled atlas every frame is costly on tile GPUs.
    nativeSurfaces: true,
    surfaceSamples: lightweight ? 1 : tier === 'high' ? null : 1,
    adaptive: lightweight || tier !== 'high',
    targetFPS: lightweight ? 30 : null,
  };
}

// Decides whether an animation-frame callback should draw, from the time the draws themselves take.
// The pacer used to judge rAF intervals: asset loading, seeking and pinch zoom (extra unpaced draws) looked
// like a slow device, so phones were capped to 30 fps before playback began and then dropped to pixel ratio 1
// for good, which made the character outlines jagged (user report 2026-11-28; F-52E showed cap 30 + ratio 1
// right after loading). Now a device whose draws take more than CAP_WORK_MS on average over 90 draws is capped
// to an even 30 fps and released again below UNCAP_WORK_MS; the pixel ratio is never lowered.
// F-52E landscape fullscreen draws in ~16 ms and still shows 52-55 fps, so the cap starts above 22 ms.
const CAP_WORK_MS = 22, UNCAP_WORK_MS = 12, SAMPLES = 90;
export class FramePacer {
  constructor({adaptive = false, measure = () => true, targetFPS = null} = {}) {
    this.adaptive = adaptive;
    this.targetFPS = Number.isFinite(targetFPS) && targetFPS > 0 ? targetFPS : null;
    // Heavy one-off phases (the match-start card intro) are not measured.
    this.measure = measure;
    this.baseMinimumInterval = this.targetFPS ? Math.max(0, 1000 / this.targetFPS - 3) : 0;
    this.minimumInterval = this.baseMinimumInterval;
    this.lastDraw = null;
    this.work = [];
    this.diagnostics = {adaptive, cap: this.targetFPS, loweredResolution: false, meanWorkMs: null};
  }

  allow(now) {
    if (this.lastDraw != null && now - this.lastDraw < this.minimumInterval) return false;
    this.lastDraw = now;
    return true;
  }

  /** Runs one paced draw and records how long it took. */
  run(now, draw) {
    if (!this.allow(now)) return false;
    const start = performance.now();
    draw();
    this.record(performance.now() - start);
    return true;
  }

  reset() {
    this.lastDraw = null;
    this.work = [];
  }

  record(ms) {
    if (!this.adaptive || !(ms >= 0) || ms > 250 || !this.measure()) return;
    this.work.push(ms);
    if (this.work.length < SAMPLES) return;
    const mean = this.work.reduce((sum, value) => sum + value, 0) / this.work.length;
    this.work = [];
    this.diagnostics.meanWorkMs = Math.round(mean * 10) / 10;
    if (this.minimumInterval === this.baseMinimumInterval && mean > CAP_WORK_MS && !this.targetFPS) {
      this.minimumInterval = 1000 / 30 - 4;
      this.diagnostics.cap = 30;
    } else if (this.minimumInterval > this.baseMinimumInterval && mean < UNCAP_WORK_MS) {
      this.minimumInterval = this.baseMinimumInterval;
      this.diagnostics.cap = this.targetFPS;
    }
  }
}
