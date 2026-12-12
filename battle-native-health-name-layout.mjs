import {nativeHealthGlyphCoverage} from './battle-native-health-glyph-bank.mjs';
import {nativeHealthTextOrigin} from './battle-native-health-text-origin.mjs';

const f = Math.fround;
export const NATIVE_HEALTH_NAME_LABELS = Object.freeze(['RAIMT', 'Estarneo.1']);

/** Two exact recorded ASCII/LTR labels. Source GSUB is empty and neither
 * label has a matching GPOS pair. Complete HarfBuzz/isolate processing is
 * outside the proof; this is not a general native-name shaper.
 *
 * Destinations include source bounds left/top. Apply the returned matrix
 * once, without another center translation, baseline shift or origin snap.
 */
export function nativeHealthNameDrawPlan(bank, value, {
  bounds, sourceMatrix, pixelSnapping, fontSize, lineBaseline, align = 2, glyphStagePointSize = 1,
} = {}) {
  const text = String(value), fallback = reason => ({available: false, reason, text});
  if (!NATIVE_HEALTH_NAME_LABELS.includes(text)) return fallback('outside-verified-ASCII-name-set');
  if (![14, 18].includes(fontSize) || glyphStagePointSize !== 1 || pixelSnapping !== false || align !== 2)
    return fallback('outside-name-size-stage-alignment-contract');
  const expectedBaseline = fontSize === 14 ? 13 : 17;
  if (lineBaseline !== expectedBaseline) return fallback('outside-verified-name-baseline');
  const source = bank.names.find(row => row.label === text);
  if (!source?.allGlyphsResolved || source.sourcePairAdjustments?.length !== 0) return fallback('name-font-layout-evidence-unavailable');
  const coverage = nativeHealthGlyphCoverage(bank, text, fontSize);
  if (!coverage.available) return coverage;
  if (!coverage.size.purposes.includes('name') || coverage.size.fontMetrics.ascent !== lineBaseline)
    return fallback('name-metrics-differ');
  const origin = nativeHealthTextOrigin(sourceMatrix, bounds, {pixelSnapping});
  const width = f(f(bounds[2]) - f(bounds[0]));
  let advance = 0;
  const pens = coverage.glyphs.map(glyph => {const pen = advance; advance = f(advance + f(glyph.advance)); return pen;});
  const alignmentOffset = Math.ceil(f(f(width - advance) * f(.5)));
  const glyphs = coverage.glyphs.map((glyph, i) => ({glyph, penX: pens[i], originX: Math.floor(f(pens[i] + alignmentOffset))}));
  const cells = glyphs.map(({glyph, originX}) => ({glyph, source: [...glyph.drawCrop],
    destination: [f(f(bounds[0]) + f(originX + glyph.bearing[0])),
      f(f(f(bounds[1]) + f(lineBaseline)) + glyph.bearing[1]), glyph.drawCrop[2], glyph.drawCrop[3]],
    formatterOriginX: originX}));
  return {available: true, text, size: coverage.size, glyphs, cells, matrix: origin.matrix, nativeOrigin: origin,
    bounds: [...bounds], sourceMatrix: [...sourceMatrix], pixelSnapping, fontSize, glyphStagePointSize, lineBaseline,
    lineAdvance: advance, alignmentOffset, fieldWidth: width, align, direction: 'LTR',
    scope: 'two recorded ASCII labels; empty GSUB and zero matching source GPOS pairs',
    fullNativeStringParity: false, fullNativeShaperExecuted: false,
    coordinateSpace: 'source TextField local SC units with bounds left/top included; apply matrix once before outer billboard'};
}
