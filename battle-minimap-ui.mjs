import {sha256Hex} from './battle-digest.mjs';
import {attachPressAnimation} from './battle-replay-hud.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {BattleMinimapMarkers} from './battle-minimap-markers.mjs';

// Minimap from ui.sc event_info_popup/map_preview_mega_map (clip 12029): blue frame plus the
// 'image' placeholder rectangle, where the terrain capture (modelRenderer.captureMinimap) is drawn.
// Native layout (mailbox 0161/0167):
//  - states 0 closed (body hidden, showdown_mega button visible), 1 small (p->0), 2 large (p->1);
//    the button steps 0->1, 1->2, 2->1.
//  - the controller is a child of the Battle HUD root at (16,16) (8e8474.., 99d53c..548).
//  - the part is normalised into 0..512: s = 512/max(w,h), offset = (512-extent*s)/2 - min*s (99ddd8..de44).
//  - controller scale = U/512 * (0.126 + 0.094*smoothstep(p)), U = Stage.logicalWidth -
//    trunc((marginLeft+marginRight)/pointSize) (99d45c).
//  - p steps by max(dClock,0)*0.0028571428 (99d2b0). The clock unit is unconfirmed; the viewer
//    treats it as milliseconds (350 ms full transition) and reports that as a reference basis.
const NATIVE = {position: [16, 16], normalisedExtent: 512, ratioBase: 0.12600000202655792, ratioRange: 0.09399999678134918,
  progressPerClock: 0.0028571428265422583};
const NEXT_STATE = {0: 1, 1: 2, 2: 1};
const STYLE_ID = 'battle-minimap-ui-style';
const STYLE = `
.minimap-ui{position:absolute;inset:0;pointer-events:none;z-index:6}
.minimap-ui .minimap-button{position:absolute;pointer-events:auto;padding:0;border:0;background:none;cursor:pointer;border-radius:8px;
  transition:transform .18s cubic-bezier(.34,1.8,.64,1);transform-origin:20% 50%}
.minimap-ui .minimap-button.pressed{transform:scale(.92);transition:transform .06s ease-out}
.minimap-ui .minimap-button:focus-visible{outline:2px solid #69caff;outline-offset:2px}
.minimap-ui .minimap-panel{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform;pointer-events:auto;cursor:pointer}
.minimap-ui .minimap-panel:focus-visible{outline:3px solid #69caff}
.minimap-ui .minimap-button[hidden]{display:none}
.minimap-ui .minimap-panel[hidden]{display:none}
.minimap-ui .minimap-panel img,.minimap-ui .minimap-panel canvas{position:absolute;display:block}
`;

export class BattleMinimapUI {
  constructor(surface, {modelRenderer, modeHUD, captureOptions, base = new URL('./minimap-ui/', import.meta.url)} = {}) {
    this.surface = surface;
    this.modelRenderer = modelRenderer;
    this.modeHUD = modeHUD;
    this.captureOptions = {size: 384, ...captureOptions};
    this.base = base;
    this.state = 0;
    this.progress = 0;
    this.abort = new AbortController();
    this.diagnostics = {status: 'loading', state: 0, source: 'sc/ui.sc event_info_popup/map_preview_mega_map',
      layout: 'native: Battle HUD (16,16), part normalised to 512, scale U/512*(0.126+0.094*smoothstep(p)) (mailbox 0167)',
      progressClock: 'reference: clock delta taken as milliseconds (unit unconfirmed)'};
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = STYLE;
      document.head.append(style);
    }
    this.root = document.createElement('div');
    this.root.className = 'minimap-ui';
    // Character pictos on the map (root/spray_fx_followup module, mailbox 0182).
    this.markers = new BattleMinimapMarkers();
    surface.append(this.root);
    this.ready = this.load().catch(error => {
      if (this.abort.signal.aborted) return false;
      this.diagnostics.status = 'error';
      this.diagnostics.error = error.message;
      return false;
    });
  }

  async load() {
    const {signal} = this.abort;
    const response = await fetch(new URL('manifest.json', this.base), {signal});
    if (!response.ok) throw Error('Minimap UI HTTP ' + response.status);
    this.manifest = await response.json();
    if (this.manifest.format !== 'bsinfo-native-minimap-ui') throw Error('Unknown minimap UI manifest');
    const spec = this.manifest.frame;
    const bytes = await fetch(new URL(spec.file, this.base), {signal}).then(r => {
      if (!r.ok) throw Error('Minimap frame HTTP ' + r.status);
      return r.arrayBuffer();
    });
    if (bytes.byteLength !== spec.bytes || await sha256Hex(bytes) !== spec.sha256) throw Error('Minimap frame hash differs');
    if (signal.aborted) return false;
    this.frameUrl = URL.createObjectURL(new Blob([bytes], {type: 'image/png'}));
    this.frame = new Image();
    this.frame.alt = '';
    this.frame.src = this.frameUrl;
    await this.frame.decode();
    await this.markers.ready;
    if (signal.aborted) return false;

    this.panel = document.createElement('div');
    this.panel.className = 'minimap-panel';
    this.panel.hidden = true;
    // Once open, showdown_mega is hidden (mailbox 0168/0170), so the panel takes over small <-> large.
    this.panel.tabIndex = 0;
    this.panel.setAttribute('role', 'button');
    this.panel.setAttribute('aria-label', 'ミニマップの大きさを切り替える');
    this.panel.addEventListener('click', event => {
      event.stopPropagation();
      this.press();
    }, {signal: this.abort.signal});
    this.panel.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      this.press();
    }, {signal: this.abort.signal});
    this.panel.addEventListener('pointerdown', event => event.stopPropagation(), {signal: this.abort.signal});
    this.panel.addEventListener('wheel', event => event.stopPropagation(), {signal: this.abort.signal});
    this.terrain = document.createElement('canvas');
    this.terrain.setAttribute('aria-label', 'ミニマップ');
    this.terrain.setAttribute('role', 'img');
    this.panel.append(this.frame, this.terrain);

    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'minimap-button';
    this.button.hidden = true;
    this.button.setAttribute('aria-label', 'ミニマップを切り替える');
    attachPressAnimation(this.button, this.abort.signal);
    this.button.addEventListener('click', event => {
      event.stopPropagation();
      this.press();
    }, {signal: this.abort.signal});
    this.button.addEventListener('wheel', event => event.stopPropagation(), {signal: this.abort.signal});
    this.root.append(this.panel, this.button);
    this.layoutPanel();
    this.diagnostics.status = 'ready';
    return true;
  }

  // Panel in clip-12029 local units, one unit = one CSS px before scaling.
  layoutPanel() {
    const [fl, ft, fr, fb] = this.manifest.frame.bounds;
    const [vl, vt, vr, vb] = this.manifest.viewport;
    this.unitOrigin = {x: -fl, y: -ft};
    this.panelSize = {width: fr - fl, height: fb - ft};
    this.panel.style.width = `${this.panelSize.width}px`;
    this.panel.style.height = `${this.panelSize.height}px`;
    Object.assign(this.frame.style, {left: '0px', top: '0px', width: `${this.panelSize.width}px`, height: `${this.panelSize.height}px`});
    Object.assign(this.terrain.style, {left: `${vl - fl}px`, top: `${vt - ft}px`, width: `${vr - vl}px`, height: `${vb - vt}px`});
    this.viewportSize = Math.max(vr - vl, vb - vt);
  }

  press() {
    this.state = NEXT_STATE[this.state];
    this.lastClock = performance.now();
    this.diagnostics.state = this.state;
    if (this.modeHUD) this.modeHUD.suppressed = this.state > 0;
    this.onChange?.();
  }

  update({preview = false} = {}) {
    if (this.diagnostics.status !== 'ready') return;
    // buttonRect is kept by the mode HUD even while showdown_mega is hidden, so the panel stays bound.
    const rect = !preview ? this.modeHUD?.buttonRect : null;
    // The original button is only shown (and pressable) while the minimap is closed.
    this.button.hidden = !rect || this.state > 0;
    if (!rect) {
      this.panel.hidden = true;
      return;
    }
    if (this.state === 0) Object.assign(this.button.style, {left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`});
    if (this.state === 0) {
      this.panel.hidden = true;
      return;
    }

    // Native progress: step toward 0 (small) or 1 (large) by dClock * 0.0028571428.
    const now = performance.now();
    const step = Math.max(now - (this.lastClock ?? now), 0) * NATIVE.progressPerClock;
    this.lastClock = now;
    this.progress = this.state === 2 ? Math.min(1, this.progress + step) : Math.max(0, this.progress - step);
    this.animating = this.state === 2 ? this.progress < 1 : this.progress > 0;

    const width = this.surface.clientWidth;
    const height = this.surface.clientHeight;
    if (!(width > 0 && height > 0)) return;
    const pixelRatio = Math.min(2, devicePixelRatio || 1);
    const stage = nativeStageViewport({width, height, pixelRatio});
    const logicalUnits = stage.logicalWidth - Math.trunc((stage.margins.left + stage.margins.right) / stage.pointSize);
    const q = this.progress * this.progress * (3 - 2 * this.progress);
    const controllerScale = logicalUnits / NATIVE.normalisedExtent * (NATIVE.ratioBase + NATIVE.ratioRange * q);

    // Part normalisation into 0..512, then controller placement in Stage units, then Stage -> CSS.
    const [pl, pt, pr, pb] = this.manifest.partBounds;
    const normalise = NATIVE.normalisedExtent / Math.max(pr - pl, pb - pt);
    const offsetX = (NATIVE.normalisedExtent - (pr - pl) * normalise) / 2 - pl * normalise;
    const offsetY = (NATIVE.normalisedExtent - (pb - pt) * normalise) / 2 - pt * normalise;
    const [fl, ft] = this.manifest.frame.bounds;
    const css = stage.cssMatrix;
    const unit = normalise * controllerScale * css[0];
    const x = css[4] + css[0] * (NATIVE.position[0] + (fl * normalise + offsetX) * controllerScale);
    const y = css[5] + css[3] * (NATIVE.position[1] + (ft * normalise + offsetY) * controllerScale);
    this.panel.hidden = false;
    this.panel.style.transform = `translate(${x}px, ${y}px) scale(${unit})`;
    const scale = unit;

    this.drawTerrain(Math.min(2, devicePixelRatio || 1) * scale);
    Object.assign(this.diagnostics, {state: this.state, progress: this.progress, scale});
    // Keep the open/resize transition moving even while playback is paused.
    if (this.animating && !this.frameRequested) {
      this.frameRequested = true;
      requestAnimationFrame(() => {
        this.frameRequested = false;
        this.onChange?.();
      });
    }
  }

  drawTerrain(pixelScale) {
    let capture;
    try {
      capture = this.modelRenderer.captureMinimap(this.captureOptions);
    } catch (error) {
      this.diagnostics.terrain = 'capture-unavailable: ' + error.message;
      return;
    }
    const size = Math.max(64, Math.min(1024, Math.round(this.viewportSize * pixelScale)));
    if (this.terrain.width !== size || this.terrain.height !== size) {
      this.terrain.width = size;
      this.terrain.height = size;
    }
    // The capture canvas may be reused with new content (e.g. destroyed tiles), so copy it every
    // update while the panel is open; it is small (384 px).
    const context = this.terrain.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.clearRect(0, 0, size, size);
    context.drawImage(capture.canvas, 0, 0, size, size);
    const renderer = this.modelRenderer;
    this.markers.draw(context, {frame: renderer.frame, project: capture.project, width: size, height: size,
      roster: renderer.roster, viewTeamIndex: renderer.viewTeamIndex, ownObjectId: null, mapZoom: 1, spectator: true});
    this.diagnostics.terrain = {captureSize: [capture.width ?? capture.canvas.width, capture.height ?? capture.canvas.height], drawnSize: size};
  }

  dispose() {
    this.onChange = null;
    if (this.modeHUD) this.modeHUD.suppressed = false;
    this.diagnostics.status = 'disposed';
    this.abort.abort();
    this.markers.dispose();
    this.root.remove();
    if (this.frameUrl) URL.revokeObjectURL(this.frameUrl);
  }
}
