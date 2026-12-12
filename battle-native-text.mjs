// Current 70.757 native glyph-mask arithmetic. The browser TTF rasterizer is
// an explicit input boundary; this is not a claim of FreeType glyph parity.
export const NATIVE_HUD_TEXT_RULES = Object.freeze({
  librarySha256: '341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf',
  referenceFontSize: 30, margins: Object.freeze([1, 1, 4, 1]),
  marginFunction: '0x5d4030', filterFunction: '0xe117e0',
  shader: 'builtin_stage_text_with_outline.frag.shader',
  glyphRasterParity: false,
});

/** Raster scale for text whose on-screen size follows a per-frame perspective scale (HUD badges).
 * The exact value changed every frame, so every call missed the raster cache and re-rasterized the
 * string (getImageData + glyph filter), which also pushed the player names out of the cache.
 * Raster in 1/16 steps; draw() still divides by the scale used, so the drawn size is unchanged. */
export function perspectiveRasterScale(scale) {
  return Number.isFinite(scale) && scale > 0 ? Math.max(1, Math.round(scale * 16)) / 16 : scale;
}

export function nativeGlyphMargin(margin, pixelFontSize, referenceFontSize = 30) {
  if (!margin || !referenceFontSize) return 0;
  return Math.max(1, Math.ceil(Math.fround(Math.fround(Math.fround(margin) * Math.fround(pixelFontSize)) / Math.fround(referenceFontSize))));
}

/** Port of glyphFilterCallback. R is glyph coverage, B is scratch, G is
 * outline-only coverage. The final row/column are atlas padding in native. */
export function nativeGlyphFilter(rgba, width, height, margins) {
  if (rgba.length !== width * height * 4) throw Error('Invalid glyph mask dimensions');
  const [top, right, bottom, left] = margins;
  if (!(top || right || bottom || left) || width < 2 || height < 2) return rgba;
  for (let y = 0; y < height - 1; y++) {
    const low = Math.max(0, y - bottom), high = Math.min(height - 1, y + top);
    for (let x = 0; x < width - 1; x++) {
      let maximum = 0;
      for (let row = low; row <= high; row++) maximum = Math.max(maximum, rgba[(row * width + x) * 4]);
      rgba[(y * width + x) * 4 + 2] = maximum;
    }
  }
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      let maximum = 0;
      for (let column = Math.max(0, x - left); column <= Math.min(width - 1, x + right); column++)
        maximum = Math.max(maximum, rgba[(y * width + column) * 4 + 2]);
      const at = (y * width + x) * 4;
      rgba[at + 1] = Math.max(0, maximum - rgba[at]);
    }
  }
  return rgba;
}

const colorChannels = color => {
  const value = Number.parseInt(String(color).replace(/^#/, ''), 16);
  if (!Number.isFinite(value)) throw Error('HUD text requires a hexadecimal RGB color');
  return [value >>> 16 & 255, value >>> 8 & 255, value & 255];
};

/** Additive premultiplied shader result, converted to Canvas ImageData's
 * straight alpha. source-over drawing of two masks would give a different alpha. */
export function nativeGlyphComposite(mask, fill = '#ffffff', outline = '#000000', {fillAlpha = 1, outlineAlpha = 1} = {}) {
  if (![fillAlpha, outlineAlpha].every(value => Number.isFinite(value) && value >= 0 && value <= 1))
    throw Error('Native text channel alpha must be in 0..1');
  const rgb = colorChannels(fill), edge = colorChannels(outline), result = new Uint8ClampedArray(mask.length);
  for (let at = 0; at < mask.length; at += 4) {
    const red = mask[at] * fillAlpha, green = mask[at + 1] * outlineAlpha, alpha = red + green;
    result[at + 3] = alpha;
    if (alpha) for (let channel = 0; channel < 3; channel++)
      result[at + channel] = (rgb[channel] * red + edge[channel] * green) / alpha;
  }
  return result;
}

/** Cached string-mask adapter. Browser shaping/TTF rasterization, the supplied
 * effective pixel scale, and whole-string masking remain presentation inputs.
 * Native stores a per-glyph atlas; the mask arithmetic itself is identical. */
export class NativeHudText {
  constructor({fontFamily = 'BSInfoHealthLilita, sans-serif', maxEntries = 320} = {}) {
    this.fontFamily = fontFamily; this.maxEntries = maxEntries; this.cache = new Map();
    this.diagnostics = {maskSource: 'native-glyph-filter', glyphSeed: 'browser-TTF', perGlyphAtlas: false,
      nativeRasterParity: false, referenceFontSize: 30, margins: [1, 1, 4, 1]};
  }

  raster(value, options = {}) {
    if (Array.isArray(options.glyphColors) && options.glyphColors.length > 0) return this.rasterGlyphColors(value, options);
    const {fontSize, rasterScale = 1, color = '#ffffff', outlineColor = '#000000', outline = true, fillAlpha = 1, outlineAlpha = 1} = options;
    const pixelFontSize = fontSize * rasterScale;
    if (!(pixelFontSize > 0) || !Number.isFinite(pixelFontSize)) throw Error('Invalid HUD pixel font size');
    const key = JSON.stringify([value, pixelFontSize, rasterScale, color, outlineColor, outline, fillAlpha, outlineAlpha, this.fontFamily]);
    const hit = this.cache.get(key);
    // Least recently used goes first: a hit moves to the end of the Map's order.
    if (hit) { this.cache.delete(key); this.cache.set(key, hit); return hit; }
    const margins = NATIVE_HUD_TEXT_RULES.margins.map(margin => outline ? nativeGlyphMargin(margin, pixelFontSize) : 0);
    const [top, right, bottom, left] = margins;
    const seed = document.createElement('canvas'); let context = seed.getContext('2d', {willReadFrequently: true});
    const font = `${pixelFontSize}px ${this.fontFamily}`; context.font = font;
    const measured = context.measureText(String(value));
    const padding = Math.max(top, right, bottom, left) + Math.ceil(pixelFontSize * .3) + 3;
    const textWidth = measured.width;
    seed.width = Math.max(2, Math.ceil(textWidth + padding * 2));
    seed.height = Math.max(2, Math.ceil(pixelFontSize * 1.6 + padding * 2));
    context = seed.getContext('2d', {willReadFrequently: true});
    context.font = font; context.textBaseline = 'top'; context.textAlign = 'left'; context.fillStyle = '#ffffff';
    context.fillText(String(value), padding, padding);
    // Alphabetic baseline below the 'top' em edge, in raster pixels (for nativeTop placement).
    const inkBottomFromTop = context.measureText(String(value)).actualBoundingBoxDescent;
    context.textBaseline = 'alphabetic';
    const baseline = inkBottomFromTop - context.measureText(String(value)).actualBoundingBoxDescent;
    context.textBaseline = 'top';
    const image = context.getImageData(0, 0, seed.width, seed.height), mask = new Uint8ClampedArray(image.data.length);
    for (let at = 0; at < mask.length; at += 4) mask[at] = image.data[at + 3];
    if (outline) nativeGlyphFilter(mask, seed.width, seed.height, margins);
    image.data.set(nativeGlyphComposite(mask, color, outlineColor, {fillAlpha, outlineAlpha})); context.putImageData(image, 0, 0);
    const result = {canvas: seed, textWidth, padding, pixelFontSize, rasterScale, margins, baseline};
    this.cache.set(key, result);
    while (this.cache.size > this.maxEntries) this.cache.delete(this.cache.keys().next().value);
    return result;
  }

  /** One fill colour per UTF-16 index of the string (options.glyphColors, '#rrggbb'), as
   * native gradient text fields colour each glyph (915a50). The mask is cached; the colours
   * change every frame, so the composite is redone on each call. A pixel column takes the
   * colour of the glyph whose advance span holds it (browser prefix widths, presentation input). */
  rasterGlyphColors(value, {fontSize, rasterScale = 1, glyphColors, outlineColor = '#000000', outline = true, fillAlpha = 1, outlineAlpha = 1} = {}) {
    const text = String(value);
    const pixelFontSize = fontSize * rasterScale;
    if (!(pixelFontSize > 0) || !Number.isFinite(pixelFontSize)) throw Error('Invalid HUD pixel font size');
    const key = JSON.stringify(['glyph-colors', text, pixelFontSize, rasterScale, outline, this.fontFamily]);
    let entry = this.cache.get(key);
    if (entry) { this.cache.delete(key); this.cache.set(key, entry); }
    else {
      const margins = NATIVE_HUD_TEXT_RULES.margins.map(margin => outline ? nativeGlyphMargin(margin, pixelFontSize) : 0);
      const [top, right, bottom, left] = margins;
      const seed = document.createElement('canvas');
      let context = seed.getContext('2d', {willReadFrequently: true});
      const font = `${pixelFontSize}px ${this.fontFamily}`;
      context.font = font;
      const textWidth = context.measureText(text).width;
      const padding = Math.max(top, right, bottom, left) + Math.ceil(pixelFontSize * .3) + 3;
      seed.width = Math.max(2, Math.ceil(textWidth + padding * 2));
      seed.height = Math.max(2, Math.ceil(pixelFontSize * 1.6 + padding * 2));
      context = seed.getContext('2d', {willReadFrequently: true});
      context.font = font; context.textBaseline = 'top'; context.textAlign = 'left'; context.fillStyle = '#ffffff';
      context.fillText(text, padding, padding);
      const inkBottomFromTop = context.measureText(text).actualBoundingBoxDescent;
      context.textBaseline = 'alphabetic';
      const baseline = inkBottomFromTop - context.measureText(text).actualBoundingBoxDescent;
      context.textBaseline = 'top';
      const image = context.getImageData(0, 0, seed.width, seed.height), mask = new Uint8ClampedArray(image.data.length);
      for (let at = 0; at < mask.length; at += 4) mask[at] = image.data[at + 3];
      if (outline) nativeGlyphFilter(mask, seed.width, seed.height, margins);
      // edges[i]: left edge of UTF-16 index i in raster pixels.
      const edges = [];
      for (let index = 0; index < text.length; index++) edges.push(padding + context.measureText(text.slice(0, index)).width);
      entry = {canvas: seed, context, image, mask, edges, textWidth, padding, pixelFontSize, rasterScale, margins, baseline};
      this.cache.set(key, entry);
      while (this.cache.size > this.maxEntries) this.cache.delete(this.cache.keys().next().value);
    }
    if (![fillAlpha, outlineAlpha].every(value => Number.isFinite(value) && value >= 0 && value <= 1))
      throw Error('Native text channel alpha must be in 0..1');
    const {canvas, image, mask, edges} = entry, width = canvas.width;
    const fills = glyphColors.map(colorChannels), edge = colorChannels(outlineColor);
    const columnFill = [];
    for (let x = 0, glyph = 0; x < width; x++) {
      while (glyph + 1 < edges.length && x + .5 >= edges[glyph + 1]) glyph++;
      columnFill.push(fills[Math.min(glyph, fills.length - 1)]);
    }
    const data = image.data;
    for (let at = 0; at < mask.length; at += 4) {
      const red = mask[at] * fillAlpha, green = mask[at + 1] * outlineAlpha, alpha = red + green;
      data[at + 3] = alpha;
      if (!alpha) continue;
      const rgb = columnFill[(at >> 2) % width];
      for (let channel = 0; channel < 3; channel++) data[at + channel] = (rgb[channel] * red + edge[channel] * green) / alpha;
    }
    entry.context.putImageData(image, 0, 0);
    return entry;
  }

  draw(context, value, x, y, options) {
    const item = this.raster(value, options), ratio = item.rasterScale;
    // middle: y is the vertical centre of the em box instead of its top.
    // nativeTop: y is a verticalAlign-0 TextField top; TextField::format puts the first
    // baseline at top + font ascent, ceil(0.9 * pixel size) for Lilita One (HP text audit:
    // 14->13, 18->17, 20->18).
    const top = options?.nativeTop ? y + (Math.ceil(.9 * item.pixelFontSize) - item.baseline) / ratio
      : options?.middle ? y - options.fontSize / 2 : y;
    context.drawImage(item.canvas, x - (item.textWidth / 2 + item.padding) / ratio,
      top - item.padding / ratio, item.canvas.width / ratio, item.canvas.height / ratio);
    return item;
  }

  dispose() {this.cache.clear();}
}
