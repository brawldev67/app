// Embedded viewer (tournament match page, 2026-12-02): while a session loads, the game's loading screen — the
// same art, bar and "NN%" as the box simulator's first load. The images are rendered from that SC by
// analysis/live-viewer-tools/render-loading-sprite.cjs + make-loading-sprite.py: surface-ui/viewer-loading-bg.webp (art and empty bar,
// 1600x675), -bar.webp and -text.webp (the bar and the text at every percent, cut from 2560x1080 frames).
// Placement follows the SC loader: the 1024x576 stage is scaled by min(width/1024, height/576) and centred,
// enlarged when needed so the art covers the view (no black bands on 4:3 screens).
// Progress follows the viewer's own loading steps, read from #empty; other messages (waiting for a game,
// failures) are shown above the bar while it holds.
const LAYOUT = {
  unit: 1.875, centre: [1280, 540],
  bar: {x: 1026, y: 968, w: 510, h: 63, cols: 31},
  text: {x: 1172, y: 862, w: 210, h: 77, cols: 76},
  bg: {w: 1600, h: 675, unit: 1.171875},
};
// In surface-ui/: the live server serves only its listed asset folders (serve-live-spectate.mjs).
const BASE = new URL('./surface-ui/', import.meta.url);
// The game's loading screen fades in (libg 69.252 cff8f0..cff970, as gacha-test native-loading-fade.mjs): alpha
// starts at .01 and grows 5/3 per second with each tick capped at 0.1 s, so it is opaque after about 0.6 s.
const FADE_INITIAL = 0.01;
const FADE_RATE = 5 / 3;
const fadeStep = (alpha, seconds) => Math.min(1, alpha + Math.min(Math.max(0, seconds), 0.1) * FADE_RATE);

function loadImage(name) {
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL(name, BASE).href;
  return image.decode().then(() => image);
}

// [floor, cap] of the bar for each loading step of live-page.mjs; null: not a loading step.
// The 3D asset step is the longest one (about 2 s on a PC, several times that on a phone, measured 12/03): it had
// only 20-25 %, so the bar sat at 25 % (user report). It now covers 20-55 % and the characters 55-97 %.
function loadingStep(text) {
  const characters = /キャラクター[^0-9]*(\d+)\/(\d+)/.exec(text);
  if (characters) {
    const total = Math.max(1, Number(characters[2])), done = Math.min(total, Number(characters[1]));
    return [55 + 42 * done / total, Math.min(97, 55 + 42 * (done + 1) / total)];
  }
  if (/3Dアセット|3D素材|試合データを受信|解析/.test(text)) return [20, 55];
  if (/接続|読み込んで|最新状態/.test(text)) return [6, 18];
  if (!text || /観戦を開始すると/.test(text)) return [2, 15];
  return null;
}

export class ViewerLoading {
  constructor(surface, empty) {
    this.empty = empty;
    this.host = document.createElement('div');
    this.host.className = 'viewer-loading';
    this.canvas = document.createElement('canvas');
    this.note = document.createElement('p');
    this.note.className = 'viewer-loading-note';
    this.host.append(this.canvas, this.note);
    // Opacity is driven by fadeIn(), not by the page's CSS transition.
    this.canvas.style.transition = 'none';
    this.host.hidden = true;
    surface.append(this.host);
    this.percent = 0;
    this.cap = 0;
    this.timer = 0;
    Promise.all(['viewer-loading-bg.webp', 'viewer-loading-bar.webp', 'viewer-loading-text.webp'].map(loadImage)).then(([bg, bar, text]) => {
      Object.assign(this, {bg, bar, text});
      this.draw();
      this.canvas.classList.add('ready');
    }).catch(() => {});
    new ResizeObserver(() => this.draw()).observe(this.host);
    new MutationObserver(() => this.update()).observe(empty, {attributes: true, attributeFilter: ['hidden'], childList: true, characterData: true, subtree: true});
    this.update();
  }

  fadeIn() {
    cancelAnimationFrame(this.fadeFrame);
    let alpha = FADE_INITIAL, last = performance.now();
    this.canvas.style.opacity = String(alpha);
    const tick = now => {
      if (this.host.hidden) return;
      // The fade starts once the art has loaded (nothing to show before that).
      if (!this.bg) {
        last = now;
        this.fadeFrame = requestAnimationFrame(tick);
        return;
      }
      alpha = fadeStep(alpha, (now - last) / 1000);
      last = now;
      this.canvas.style.opacity = String(alpha);
      if (alpha < 1) this.fadeFrame = requestAnimationFrame(tick);
    };
    this.fadeFrame = requestAnimationFrame(tick);
  }

  update() {
    const visible = !this.empty.hidden;
    if (visible && this.host.hidden) this.fadeIn();
    this.host.hidden = !visible;
    if (!visible) {
      this.percent = this.cap = 0;
      clearInterval(this.timer);
      this.timer = 0;
      cancelAnimationFrame(this.fadeFrame);
      return;
    }
    const text = this.empty.textContent.trim(), step = loadingStep(text);
    this.note.textContent = step ? '' : text;
    if (step) {
      this.percent = Math.max(this.percent, step[0]);
      this.cap = Math.max(this.percent, step[1]);
    } else {
      this.cap = this.percent;
    }
    // Creep towards the end of the current step, so a long step does not look stuck.
    this.timer ||= setInterval(() => {
      if (this.percent >= this.cap) return;
      const before = Math.floor(this.percent);
      this.percent = Math.min(this.cap, this.percent + 0.35);
      if (Math.floor(this.percent) !== before) this.draw();
    }, 120);
    this.draw();
  }

  draw() {
    if (!this.bg || this.host.hidden) return;
    const rect = this.host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const ctx = this.canvas.getContext('2d'), scale = Math.min(width / 1024, height / 576);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    // The art covers the whole view: at the stage scale it leaves black bands on 4:3 screens (iPad fullscreen,
    // user report 12/03), so it grows until it fills both sides. The bar and the text grow with it: the art holds
    // the empty bar they are drawn on.
    // Capped at 1.5x the stage scale (4:3 needs 1.33x) so the bar stays on screen in portrait.
    const bg = LAYOUT.bg, base = scale / bg.unit, k = Math.min(base * 1.5, Math.max(base, width / bg.w, height / bg.h));
    ctx.drawImage(this.bg, width / 2 - bg.w * k / 2, height / 2 - bg.h * k / 2, bg.w * k, bg.h * k);
    const percent = Math.max(0, Math.min(100, Math.floor(this.percent))), f = k * bg.unit / LAYOUT.unit;
    for (const [image, cell] of [[this.bar, LAYOUT.bar], [this.text, LAYOUT.text]]) {
      const sx = (percent % cell.cols) * cell.w, sy = Math.floor(percent / cell.cols) * cell.h;
      ctx.drawImage(image, sx, sy, cell.w, cell.h,
        width / 2 + (cell.x - LAYOUT.centre[0]) * f, height / 2 + (cell.y - LAYOUT.centre[1]) * f, cell.w * f, cell.h * f);
    }
  }
}
