import {sha256Hex} from './battle-digest.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';

// The game's own replay HUD from ui.sc (replay_hud_bottom / _left / _right), drawn as in
// the source: bg track (alpha .804), bar_fill stretched with scaleX, slider knob with its
// text field, and the four skip buttons. Nothing is added on top of the source bar.
// Anchoring each export to the bottom centre / left / right of the surface is the viewer fit.

// Native (mailbox 0141): tags 7001..7004 -> +200/+600/-200/-600 game ticks at 20 ticks/s,
// clamped to the start/end of the match.
const SKIP_SECONDS = {skip_backward_1: -10, skip_backward_2: -30, skip_forward_1: 10, skip_forward_2: 30};
const KNOB_ORIGIN_X = -241.9; // slider_replay_bar_button placement in replay_hud_bottom
// Skip buttons moved down by this many SC units: their centre (-111.5) onto the bar's centre (-71.5). Viewer choice.
const SKIP_DROP = 40;
const STYLE_ID = 'battle-replay-hud-style';
const STYLE = `
.replay-hud{position:absolute;inset:0;pointer-events:none;z-index:7}
.replay-hud[hidden]{display:none}
.replay-hud img,.replay-hud canvas{position:absolute;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
.replay-hud .replay-hud-track{position:absolute;pointer-events:auto;cursor:pointer;touch-action:none;outline:none;border-radius:999px}
.replay-hud .replay-hud-track:focus-visible{box-shadow:0 0 0 2px #69caff}
.replay-hud .replay-hud-skip{position:absolute;pointer-events:auto;padding:0;border:0;background:none;cursor:pointer;touch-action:manipulation;
  transition:transform .18s cubic-bezier(.34,1.8,.64,1)}
.replay-hud .replay-hud-skip.pressed{transform:scale(.9);transition:transform .06s ease-out}
.replay-hud .replay-hud-skip:focus-visible{outline:2px solid #69caff;outline-offset:2px;border-radius:8px}
.replay-hud .replay-hud-skip img{position:static;width:100%;height:100%}
.battle-surface.native-replay-hud .surface-playback{display:none}
.battle-surface.native-replay-hud .viewport-controls{bottom:calc(var(--replay-hud-height,0px) + 8px)}
.battle-surface.native-replay-hud .spectating-controls{bottom:calc(var(--replay-hud-height,0px) + 8px)}
`;

const formatTime = ms => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** Short press feedback for HUD buttons (scale down, spring back). */
export function attachPressAnimation(node, signal) {
  const press = () => node.classList.add('pressed');
  const release = () => node.classList.remove('pressed');
  node.addEventListener('pointerdown', press, {signal});
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) node.addEventListener(type, release, {signal});
  node.addEventListener('keydown', event => {if (event.key === ' ' || event.key === 'Enter') press();}, {signal});
  node.addEventListener('keyup', release, {signal});
}

export class BattleReplayHUD {
  constructor(surface, {onSeek, onTap = null, assetBase = './replay-hud/'} = {}) {
    this.surface = surface;
    this.onSeek = onSeek;
    // Button tap sound (live-page plays ButtonClick2; user request 2026-11-28).
    this.onTap = onTap;
    this.base = new URL(assetBase, import.meta.url);
    this.abort = new AbortController();
    this.state = {timeMs: 0, durationMs: 0};
    this.dragging = null;
    this.text = new NativeHudText({fontFamily: 'BSInfoHealthLilita, BSInfoGameFallback, sans-serif', maxEntries: 40});
    this.diagnostics = {
      status: 'loading', source: 'sc/ui.sc replay_hud_bottom/_left/_right',
      screenAnchoring: 'export origin at bottom centre/left/right of the surface (viewer fit)',
      skipSeconds: SKIP_SECONDS, skipSecondsSource: 'native: tag7001-7004 -> 8ee57c/8ee7f0/8ee79c/8ee80c, +-200/+-600 ticks (mailbox 0141)',
      fill: 'bar_fill scaleX from its left edge (left anchoring is a viewer assumption)',
      knobText: 'slider_button text field #23797; content (match clock, else elapsed) is a viewer choice',
    };
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = STYLE;
      document.head.append(style);
    }
    this.root = document.createElement('div');
    this.root.className = 'replay-hud';
    this.root.hidden = true;
    surface.append(this.root);
    this.ready = this.load().catch(error => {
      this.diagnostics.status = 'error';
      this.diagnostics.error = error.message;
      return false;
    });
  }

  async load() {
    const response = await fetch(new URL('manifest.json', this.base));
    if (!response.ok) throw Error('Replay HUD HTTP ' + response.status);
    this.manifest = await response.json();
    if (this.manifest.format !== 'bsinfo-native-replay-hud') throw Error('Unknown replay HUD manifest');
    this.images = new Map();
    await Promise.all(Object.entries(this.manifest.layers).map(async ([name, layer]) => {
      const bytes = await fetch(new URL(layer.file, this.base)).then(r => {
        if (!r.ok) throw Error('Replay HUD artwork HTTP ' + r.status);
        return r.arrayBuffer();
      });
      if (bytes.byteLength !== layer.bytes || await sha256Hex(bytes) !== layer.sha256) throw Error('Replay HUD artwork hash differs: ' + name);
      const url = URL.createObjectURL(new Blob([bytes], {type: 'image/png'}));
      const img = new Image();
      img.alt = '';
      img.draggable = false;
      img.src = url;
      await img.decode();
      this.images.set(name, {img, url});
    }));
    this.build();
    this.diagnostics.status = 'ready';
    return true;
  }

  build() {
    const layers = this.manifest.layers;
    const fillShape = layers.fill.shapeBounds[0];
    this.fillRange = [fillShape[0], fillShape[2]];
    this.knobTravel = [KNOB_ORIGIN_X, -KNOB_ORIGIN_X];
    this.knobField = Object.entries(layers.knob.texts).find(([key]) => key.endsWith('#23797'))?.[1] ?? null;

    this.bar = this.images.get('bar').img;
    // bar_fill is a 9-slice clip (scalingGrid): its slanted end caps keep their size and only the
    // middle stretches. Draw the unscaled slice with CSS border-image instead of scaling a bitmap.
    this.fill = document.createElement('div');
    this.fill.className = 'replay-hud-fill';
    this.fillSlice = this.sliceSpec(layers.fill_slice, layers.fill.shapeBounds[0]);
    if (this.fillSlice) {
      const {imageLeft, imageRight} = this.fillSlice;
      Object.assign(this.fill.style, {
        position: 'absolute', boxSizing: 'border-box', borderStyle: 'solid',
        borderImageSource: `url("${this.images.get('fill_slice').url}")`,
        borderImageSlice: `0 ${imageRight} 0 ${imageLeft} fill`, borderImageRepeat: 'stretch',
      });
    } else {
      this.fill.append(this.images.get('fill').img);
    }
    this.knob = this.images.get('knob').img;
    this.knobText = document.createElement('canvas');
    this.knobText.setAttribute('aria-hidden', 'true');

    this.track = document.createElement('div');
    this.track.className = 'replay-hud-track';
    this.track.tabIndex = 0;
    this.track.setAttribute('role', 'slider');
    this.track.setAttribute('aria-label', '再生位置');
    this.track.setAttribute('aria-valuemin', '0');

    this.skips = Object.keys(SKIP_SECONDS).map(name => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'replay-hud-skip';
      button.dataset.layer = name;
      const seconds = SKIP_SECONDS[name];
      button.setAttribute('aria-label', seconds < 0 ? `${-seconds}秒戻る` : `${seconds}秒進む`);
      button.title = button.getAttribute('aria-label');
      button.append(this.images.get(name).img);
      return button;
    });

    this.root.append(this.bar, this.fill, this.knob, this.knobText, this.track, ...this.skips);
    // Viewer controls (play/pause, zoom, fullscreen) use the same yellow button base (clip 5819).
    const base = this.images.get('button_base');
    if (base) this.surface.style.setProperty('--hud-button-base', `url("${base.url}")`);
    // The play/pause button is not part of the source bar; keep it with the viewer's own controls.
    const play = this.surface.querySelector('#surface-play');
    const toolbar = this.surface.querySelector('.viewport-controls');
    if (play && toolbar) toolbar.prepend(play);
    this.wire();
  }

  wire() {
    const signal = this.abort.signal;
    const listen = (node, type, fn, options = {}) => node.addEventListener(type, fn, {...options, signal});
    const seekFromPointer = event => {
      const box = this.track.getBoundingClientRect();
      const [from, to] = this.knobTravelPx;
      const ratio = Math.max(0, Math.min(1, (event.clientX - box.left - from) / Math.max(1, to - from)));
      this.onSeek?.(ratio * this.state.durationMs);
    };
    listen(this.track, 'pointerdown', event => {
      if (event.button !== 0 || !this.state.durationMs) return;
      event.preventDefault();
      event.stopPropagation();
      this.track.focus({preventScroll: true});
      this.track.setPointerCapture(event.pointerId);
      this.dragging = event.pointerId;
      this.knob.style.transform = 'scale(1.12)';
      seekFromPointer(event);
    });
    listen(this.track, 'pointermove', event => {
      if (this.dragging === event.pointerId) seekFromPointer(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(this.track, type, event => {
        if (this.dragging !== event.pointerId) return;
        this.dragging = null;
        this.knob.style.transform = '';
      });
    }
    listen(this.track, 'keydown', event => {
      const steps = {ArrowLeft: -10000, ArrowRight: 10000, PageDown: -30000, PageUp: 30000};
      let target = null;
      if (steps[event.key] !== undefined) target = this.state.timeMs + steps[event.key];
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = this.state.durationMs;
      if (target === null) return;
      event.preventDefault();
      event.stopPropagation();
      this.onSeek?.(Math.max(0, Math.min(this.state.durationMs, target)));
    });
    for (const node of [this.track, ...this.skips]) {
      // Keep the surface from treating HUD input as camera wheel/drag.
      listen(node, 'wheel', event => event.stopPropagation());
    }
    for (const button of this.skips) {
      attachPressAnimation(button, signal);
      listen(button, 'click', event => {
        event.stopPropagation();
        this.onTap?.();
        const target = this.state.timeMs + SKIP_SECONDS[button.dataset.layer] * 1000;
        this.onSeek?.(Math.max(0, Math.min(this.state.durationMs, target)));
      });
    }
  }

  place(node, bounds, origin, scale) {
    node.style.left = `${origin.x + bounds[0] * scale}px`;
    node.style.top = `${origin.y + bounds[1] * scale}px`;
    node.style.width = `${(bounds[2] - bounds[0]) * scale}px`;
    node.style.height = `${(bounds[3] - bounds[1]) * scale}px`;
  }

  update({timeMs, durationMs, visible = true, knobLabel = null}) {
    if (this.diagnostics.status !== 'ready') return;
    const show = visible && durationMs > 0;
    if (this.root.hidden === show) this.root.hidden = !show;
    if (this.surface.classList.contains('native-replay-hud') !== show) this.surface.classList.toggle('native-replay-hud', show);
    if (!show) return;
    this.state = {timeMs, durationMs};

    const width = this.surface.clientWidth;
    const height = this.surface.clientHeight;
    if (!(width > 0 && height > 0)) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const layoutKey = `${width}x${height}@${ratio}`;
    if (layoutKey !== this.layoutKey) {
      this.layoutKey = layoutKey;
      this.layout(width, height, ratio);
    }
    const {scale} = this.layoutState;
    const progress = Math.max(0, Math.min(1, timeMs / durationMs));

    // Per frame: only the fill length and the knob position change.
    if (progress !== this.lastProgress) {
      this.lastProgress = progress;
      this.layoutFill(progress, scale);
      this.fill.style.visibility = progress > 0 ? 'visible' : 'hidden';
      const knobX = this.knobTravel[0] + progress * (this.knobTravel[1] - this.knobTravel[0]);
      const shift = (knobX - KNOB_ORIGIN_X) * scale;
      this.knob.style.translate = `${shift}px 0`;
      this.knobText.style.translate = `${shift}px 0`;
    }

    // Knob text (#23797) is redrawn only when the label or the layout changes.
    const label = knobLabel ?? formatTime(timeMs);
    if (this.knobField && (label !== this.lastLabel || this.textDirty)) {
      this.lastLabel = label;
      this.textDirty = false;
      const field = this.knobField;
      const textBounds = field.transformedBounds;
      const context = this.knobText.getContext('2d');
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, this.knobText.width, this.knobText.height);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const boxWidth = (textBounds[2] - textBounds[0]) * scale;
      let fontSize = field.size * Math.abs(field.matrix[3]) * scale;
      const measured = this.text.raster(label, {fontSize, rasterScale: ratio, outline: field.outline});
      if (measured.textWidth / ratio > boxWidth) fontSize *= boxWidth / (measured.textWidth / ratio);
      // Vertically centred on the knob, as the field box is centred on it.
      const textHeight = fontSize * 1.1;
      this.text.draw(context, label, boxWidth / 2, ((textBounds[3] - textBounds[1]) * scale - textHeight) / 2, {
        fontSize, rasterScale: ratio, color: '#ffffff', outline: field.outline, outlineColor: '#000000',
      });
      this.diagnostics.knobLabel = label;
    }

    const seconds = Math.round(timeMs / 1000);
    if (seconds !== this.lastSeconds || durationMs !== this.lastDuration) {
      this.lastSeconds = seconds;
      this.lastDuration = durationMs;
      this.track.setAttribute('aria-valuemax', String(Math.round(durationMs / 1000)));
      this.track.setAttribute('aria-valuenow', String(seconds));
      this.track.setAttribute('aria-valuetext', `${formatTime(timeMs)} / ${formatTime(durationMs)}`);
    }
    this.diagnostics.progress = progress;
  }

  // 9-slice geometry of bar_fill in replay_hud_bottom units. The slice image covers the padded
  // unscaled clip bounds; grid columns give the fixed caps. scaledShape is the full-scale fill extent.
  sliceSpec(layer, scaledShape) {
    if (!layer?.scalingGrid || !scaledShape) return null;
    const [bl, bt, br, bb] = layer.bounds;
    const [shapeLeft, , shapeRight] = layer.shapeBounds[0];
    const [gl, , gr] = layer.scalingGrid;
    const pixels = layer.rasterScale;
    return {
      imageLeft: (gl - bl) * pixels, imageRight: (br - gr) * pixels,
      capLeft: gl - bl, capRight: br - gr,                    // caps incl. transparent padding
      minShape: (gl - shapeLeft) + (shapeRight - gr),          // caps of the shape itself
      padLeft: shapeLeft - bl, padRight: br - shapeRight,
      left: scaledShape[0], full: scaledShape[2] - scaledShape[0],
      top: scaledShape[1] - (layer.shapeBounds[0][1] - bt), height: bb - bt,
      rasterBasis: 'unscaled clip 7906 + scalingGrid (native 9-slice)',
    };
  }

  layoutFill(progress, scale) {
    const spec = this.fillSlice;
    if (!spec) {
      // Fallback: stretched bitmap (loses the slanted caps).
      const bounds = this.manifest.layers.fill.bounds;
      this.place(this.fill, [bounds[0], bounds[1], bounds[0] + (bounds[2] - bounds[0]) * progress, bounds[3]], this.layoutState.bottom, scale);
      return;
    }
    const shapeWidth = Math.max(spec.minShape, spec.full * progress);
    const left = spec.left - spec.padLeft;
    const right = spec.left + shapeWidth + spec.padRight;
    this.place(this.fill, [left, spec.top, right, spec.top + spec.height], this.layoutState.bottom, scale);
    this.fill.style.borderWidth = `0 ${spec.capRight * scale}px 0 ${spec.capLeft * scale}px`;
  }

  // Static placement; runs only when the surface size or pixel ratio changes.
  layout(width, height, ratio) {
    const stage = nativeStageViewport({width, height, pixelRatio: ratio});
    const scale = stage.cssScale;
    const layers = this.manifest.layers;
    const bottom = {x: width / 2, y: height};
    const left = {x: 0, y: height};
    const right = {x: width, y: height};
    this.layoutState = {scale, bottom};

    this.place(this.bar, layers.bar.bounds, bottom, scale);
    this.place(this.knob, layers.knob.bounds, bottom, scale);

    if (this.knobField) {
      const textBounds = this.knobField.transformedBounds;
      this.place(this.knobText, textBounds, bottom, scale);
      const canvasWidth = Math.max(1, Math.round((textBounds[2] - textBounds[0]) * scale * ratio));
      const canvasHeight = Math.max(1, Math.round((textBounds[3] - textBounds[1]) * scale * ratio));
      if (this.knobText.width !== canvasWidth || this.knobText.height !== canvasHeight) {
        this.knobText.width = canvasWidth;
        this.knobText.height = canvasHeight;
      }
    }

    // The track covers the bar with some vertical slack for touch.
    const barBounds = layers.bar.bounds;
    const slack = 10;
    const trackBounds = [barBounds[0] - slack, barBounds[1] - slack, barBounds[2] + slack, barBounds[3] + slack];
    this.place(this.track, trackBounds, bottom, scale);
    this.knobTravelPx = [(this.knobTravel[0] - trackBounds[0]) * scale, (this.knobTravel[1] - trackBounds[0]) * scale];

    // libg 0x8dbff4 puts replay_hud_bottom_left/_right on the same baseline as replay_hud_bottom, which leaves
    // the skip buttons 40 units above the bar; the owner asked for them lower (12/03): centred on the bar.
    const drop = SKIP_DROP;
    for (const button of this.skips) {
      const layer = layers[button.dataset.layer];
      const [x0, y0, x1, y1] = layer.bounds;
      this.place(button, [x0, y0 + drop, x1, y1 + drop], layer.clipId === 24241 ? left : right, scale);
    }

    const hudTop = Math.min(layers.bar.bounds[1], ...[layers.skip_backward_1, layers.skip_forward_1].map(layer => layer.bounds[1] + drop));
    this.surface.style.setProperty('--replay-hud-height', `${Math.max(0, -hudTop * scale)}px`);
    this.diagnostics.scale = scale;
    this.lastProgress = null;
    this.textDirty = true;
  }

  dispose() {
    this.abort.abort();
    this.surface.classList.remove('native-replay-hud');
    this.surface.style.removeProperty('--replay-hud-height');
    this.surface.style.removeProperty('--hud-button-base');
    this.root.remove();
    this.text.dispose();
    for (const {url} of this.images?.values() ?? []) URL.revokeObjectURL(url);
    this.images?.clear();
  }
}
