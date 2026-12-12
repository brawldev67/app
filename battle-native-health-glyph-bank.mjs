// Optional, unregistered health-only bank access. Native per-glyph raster
// coverage is proven; a complete NTI string/baseline renderer is not implied.
import {nativeHealthTextOrigin} from './battle-native-health-text-origin.mjs';
const f = Math.fround;
export const NATIVE_HEALTH_GLYPH_SOURCE = Object.freeze({
  librarySha256: '341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf',
  fontSha256: 'f5b641c45c69d772ee4eda687bc9fda411d5cad6b0b45371491da4580cbc8d59',
});

export function nativeHealthGlyphSizeKey(pixelFontSize) {
  if (!(f(pixelFontSize) > 0) || !Number.isFinite(f(pixelFontSize))) throw new TypeError('Positive finite pixel font size required');
  const bytes = new ArrayBuffer(4), view = new DataView(bytes);
  view.setFloat32(0, pixelFontSize, false);
  return 'f32-' + view.getUint32(0, false).toString(16).padStart(8, '0');
}

function verifiedSize(bank, pixelFontSize) {
  if (bank?.format !== 'bsinfo-native-health-glyph-bank' || bank.version !== 1
      || bank.librarySha256 !== NATIVE_HEALTH_GLYPH_SOURCE.librarySha256
      || bank.fontSha256 !== NATIVE_HEALTH_GLYPH_SOURCE.fontSha256) throw new Error('Unsupported native health glyph source');
  const key = nativeHealthGlyphSizeKey(pixelFontSize), size = bank.sizes[key];
  if (size && (size.sizeKey !== key || size.pixelFontSize !== f(pixelFontSize))) throw new Error('Native glyph size metadata differs');
  return size ?? null;
}

/** Whole-label eligibility. Missing size or codepoint returns a fallback
 * result; never resample a nearby size, strip marks, or substitute glyph0. */
export function nativeHealthGlyphCoverage(bank, value, pixelFontSize) {
  const text = String(value), size = verifiedSize(bank, pixelFontSize);
  if (!size) return {available: false, reason: 'pixel-size-unavailable', text, sizeKey: nativeHealthGlyphSizeKey(pixelFontSize)};
  const glyphs = [], missingCodepoints = [];
  for (const character of text) {
    const codepoint = character.codePointAt(0), glyph = size.glyphs[String(codepoint)];
    if (!glyph || glyph.glyphIndex === 0) missingCodepoints.push(codepoint);
    else glyphs.push(glyph);
  }
  if (!text || missingCodepoints.length) return {available: false, reason: !text ? 'empty-label' : 'codepoint-unavailable', text, missingCodepoints, sizeKey: size.sizeKey};
  return {available: true, text, size, glyphs, glyphRasterParity: true, fullNativeStringParity: false};
}

/** Numeric layout only. Source GSUB has no lookups and the only GPOS PairPos
 * coverage contains no digits. Actual native advances feed the executed
 * 0x5ee258 horizontal kernel: ceil(center offset), then floor EACH origin.
 * Returned Y values are relative to an explicit future line baseline. */
export function nativeHealthDigitLayout(bank, value, {pixelFontSize = 20, fieldWidth = 30, align = 2} = {}) {
  const text = String(value);
  if (!/^[0-9]+$/.test(text)) return {available: false, reason: 'outside-digit-layout', text};
  if (!Number.isFinite(fieldWidth) || fieldWidth < 0 || ![0, 1, 2].includes(align)) throw new TypeError('Finite field width and native alignment required');
  const coverage = nativeHealthGlyphCoverage(bank, text, pixelFontSize);
  if (!coverage.available) return coverage;
  if (!coverage.size.purposes.includes('hp')) return {available: false, reason: 'size-not-verified-for-hp', text};
  let advance = 0;
  const pens = coverage.glyphs.map(glyph => {const pen = advance; advance = f(advance + f(glyph.advance)); return pen;});
  const difference = f(f(fieldWidth) - advance);
  const alignmentOffset = align === 2 ? Math.ceil(f(difference * f(.5))) : align === 1 ? difference : 0;
  const glyphs = coverage.glyphs.map((glyph, i) => {
    const originX = Math.floor(f(pens[i] + alignmentOffset));
    return {glyph, penX: pens[i], originX,
      cellOriginBaselineRelative: [f(originX + glyph.bearing[0]), glyph.bearing[1]]};
  });
  return {available: true, text, size: coverage.size, glyphs, lineAdvance: advance, alignmentOffset,
    fieldWidth: f(fieldWidth), align, baselinePolicy: 'caller-supplied; HP20 top first-line baseline18 is separately verified',
    glyphRasterParity: true, horizontalKernelParity: true, fullNativeStringParity: false};
}

/** Source TextField draw contract for a future Health adapter. lineBaseline
 * is an EXPLICIT raster-pixel distance down from the field's top edge; this
 * helper does not infer it from Canvas textBaseline or the font ascent.
 *
 * Apply result.matrix once to the existing outer badge/billboard context,
 * then draw each cell at result.cells[i].destination. Bounds left/top are
 * already included. Do not also translate to bounds center/top, call
 * NativeHudText.draw, or apply nativeHealthTextOrigin a second time.
 * Source matrix scale, billboard scale and DPR are display transforms only.
 */
export function nativeHealthDigitDrawPlan(bank, value, {
  bounds, sourceMatrix, pixelSnapping, fontSize, lineBaseline, align = 2, glyphStagePointSize = 1,
} = {}) {
  if (!Number.isFinite(lineBaseline)) throw new TypeError('Explicit line baseline in raster pixels required');
  if (typeof pixelSnapping !== 'boolean') throw new TypeError('Explicit source pixel-snapping flag required');
  if (glyphStagePointSize !== 1) return {available: false, reason: 'stage-point-size-outside-health-proof'};
  const origin = nativeHealthTextOrigin(sourceMatrix, bounds, {pixelSnapping});
  const width = f(f(bounds[2]) - f(bounds[0]));
  const layout = nativeHealthDigitLayout(bank, value, {pixelFontSize: fontSize, fieldWidth: width, align});
  if (!layout.available) return layout;
  const cells = layout.glyphs.map(item => ({glyph: item.glyph, source: [...item.glyph.drawCrop],
    destination: [f(f(bounds[0]) + item.cellOriginBaselineRelative[0]),
      f(f(f(bounds[1]) + f(lineBaseline)) + item.cellOriginBaselineRelative[1]),
      item.glyph.drawCrop[2], item.glyph.drawCrop[3]],
    formatterOriginX: item.originX}));
  return {...layout, cells, matrix: origin.matrix, nativeOrigin: origin,
    bounds: [...bounds], sourceMatrix: [...sourceMatrix], pixelSnapping,
    fontSize: f(fontSize), glyphStagePointSize, lineBaseline: f(lineBaseline),
    coordinateSpace: 'source TextField local SC units with bounds left/top included; apply matrix once before outer billboard',
    baselineProvidedByCaller: true};
}

/** Extract one padded native atlas cell. R carries coverage; G and B start
 * clear for the existing nativeGlyphFilter. This never filters across cells.
 * The caller verifies the atlas SHA256 before making bytes available here. */
export function nativeHealthGlyphCellMask(size, glyph, atlasR8) {
  const {width, height, bytes} = size.atlas;
  if (!(atlasR8 instanceof Uint8Array) || atlasR8.length !== width * height || bytes !== atlasR8.length)
    throw new Error('Native health atlas length differs');
  const [x, y, w, h] = glyph.cell;
  if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > width || y + h > height)
    throw new Error('Native health cell is outside the atlas');
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) for (let column = 0; column < w; column++)
    rgba[(row * w + column) * 4] = atlasR8[(y + row) * width + x + column];
  return {rgba, width: w, height: h, margins: [...size.filterMargins]};
}
