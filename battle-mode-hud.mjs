import {sha256Hex} from './battle-digest.mjs';
import {NativeHudText} from './battle-native-text.mjs';

import {showdownCounterBinding} from './battle-showdown-hud.mjs';

const readPath = (object, path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), object);

export class BattleModeHUD {
  constructor({base = new URL('./mode-hud/', import.meta.url)} = {}) {
    this.base = base;
    this.text = new NativeHudText({fontFamily: 'BSInfoHealthLilita, BSInfoGameFallback, sans-serif', maxEntries: 40});
    this.binding = null;
    this.diagnostics = {status: 'loading', source: 'sc/ui.sc ingame_hud_top_left', visible: false};
    this.ready = this.load().catch(error => {
      this.diagnostics.status = 'error';
      this.diagnostics.error = error.message;
      return false;
    });
  }

  async load() {
    const response = await fetch(new URL('manifest.json', this.base),{cache:'no-cache'});
    if (!response.ok) throw Error('Mode HUD HTTP ' + response.status);
    this.manifest = await response.json();
    if (this.manifest.format !== 'bsinfo-native-mode-hud') throw Error('Unknown mode HUD manifest');
    this.images = new Map();
    await Promise.all(Object.entries(this.manifest.parts).map(async ([name, part]) => {
      if(part.textOnly)return;
      const bytes = await fetch(new URL(part.file, this.base)).then(r => {
        if (!r.ok) throw Error('Mode HUD artwork HTTP ' + r.status);
        return r.arrayBuffer();
      });
      if (bytes.byteLength !== part.bytes || await sha256Hex(bytes) !== part.sha256) throw Error('Mode HUD artwork hash differs: ' + name);
      const url = URL.createObjectURL(new Blob([bytes], {type: 'image/png'}));
      const img = new Image();
      try {
        img.src = url;
        await img.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
      this.images.set(name, img);
    }));
    this.diagnostics.status = 'ready';
    return true;
  }

  prepareTimeline(timeline) {
    const binding = showdownCounterBinding(timeline?.gameMode);
    this.binding = null;
    if (!binding) {
      this.diagnostics.binding = 'no-mode-part';
    } else if (!binding.valueField) {
      this.diagnostics.binding = 'awaiting-native-value-source';
    } else {
      this.binding = binding;
      this.diagnostics.binding = 'native';
    }
    this.diagnostics.gameMode = timeline?.gameMode ?? null;
  }

  /**
   * @param anchor screen position of the ingame_hud_top_left export origin (CSS px)
   */
  draw(context, {frame, anchor, scale, ratio, preview = false}) {
    this.diagnostics.visible = false;
    this.buttonRect = null;
    if (preview || !this.binding || this.diagnostics.status !== 'ready' || !frame) return;
    const fields = Array.isArray(this.binding.valueField) ? this.binding.valueField : [this.binding.valueField];
    const valueField = fields.find(path => Number.isInteger(readPath(frame, path)));
    const value = valueField ? readPath(frame, valueField) : undefined;
    if (!Number.isInteger(value)) {
      this.diagnostics.reason = 'value-absent-in-frame';
      return;
    }
    const part = this.manifest.parts[this.binding.part];
    if(!part){this.diagnostics.reason='authored-mode-part-unavailable';return;}
    const placement = this.manifest.placements[this.binding.part].matrix;
    const originX = anchor.x + placement[4] * scale;
    const originY = anchor.y + placement[5] * scale;
    const [left, top, right, bottom] = part.bounds;
    // While the minimap is open the game hides showdown_mega (button+80 visible/input = 0,
    // 99d808..824 / 99d834..854 / 99d8cc..8e8). Layout and value are still computed so the
    // minimap keeps its binding.
    const drawPart = this.binding.part!=='showdown_mega'||!this.suppressed;
    if (drawPart&&!part.textOnly) context.drawImage(this.images.get(this.binding.part), originX + left * scale, originY + top * scale, (right - left) * scale, (bottom - top) * scale);

    const language = document.documentElement.lang === 'en' ? 'en' : 'ja';
    const template = this.manifest.texts[this.binding.tid]?.[language] ?? '<num>';
    const label = template.replace('<num>', String(value));
    const field = part.texts[this.binding.textField];
    const [fieldLeft, fieldTop, fieldRight] = field.transformedBounds;
    const boxWidth = (fieldRight - fieldLeft) * scale;
    let fontSize = field.size * Math.abs(field.matrix[3]) * scale;
    let measured = this.text.raster(label, {fontSize, rasterScale: ratio, outline: field.outline});
    if (measured.textWidth / ratio > boxWidth) {
      fontSize *= boxWidth / (measured.textWidth / ratio);
      measured = this.text.raster(label, {fontSize, rasterScale: ratio, outline: field.outline});
    }
    // align 0 = left: NativeHudText.draw centres on x, so offset by half the text width.
    const x = originX + fieldLeft * scale + measured.textWidth / ratio / 2;
    if (drawPart) this.text.draw(context, label, x, originY + fieldTop * scale, {fontSize, rasterScale: ratio, outline: field.outline, color: '#ffffff'});
    if(part.textOnly){Object.assign(this.diagnostics,{visible:drawPart,hiddenByMinimap:false,part:this.binding.part,value,label,valueField});return;}
    // The whole showdown_mega clip is the minimap GameButton (99cee8): icon plus caption.
    const fieldBottom = field.transformedBounds[3];
    const rectLeft = originX + Math.min(left, fieldLeft) * scale;
    const rectTop = originY + Math.min(top, fieldTop) * scale;
    this.buttonRect = {x: rectLeft, y: rectTop,
      width: originX + fieldLeft * scale + measured.textWidth / ratio - rectLeft, height: originY + Math.max(bottom, fieldBottom) * scale - rectTop};
    Object.assign(this.diagnostics, {visible: drawPart, hiddenByMinimap: !drawPart, part: this.binding.part, value, label, valueField});
  }

  dispose() {
    this.text.dispose();
    this.images?.clear();
  }
}
