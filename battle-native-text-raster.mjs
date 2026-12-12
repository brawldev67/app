// Current TextField::createFontFormatter and NativeFont::formatString kernels.
// Glyph shaping, hinting, fallback runs and atlas sampling are separate inputs.
const f = Math.fround;

/** The native formatter uses Stage+178. A display/container scale belongs to
 * the later glyph-quad transform and is intentionally not an input here. */
export function nativeTextRasterScale(stagePointSize) {
  if (!Number.isFinite(stagePointSize) || stagePointSize <= 0)
    throw new TypeError('Positive native Stage point size required');
  return f(stagePointSize);
}

/** Exact float32 producer/consumer pair with an explicit NativeFont+8 value.
 * Ordinary integral nominal sizes cancel mathematically, but keeping both
 * operations preserves the observed native float32 rounding. */
export function nativeFormatterPixelSize({textFieldFontSize, stagePointSize, nativeFontNominalSize}) {
  if (!Number.isInteger(textFieldFontSize) || textFieldFontSize <= 0 || textFieldFontSize > 32767 ||
      !Number.isFinite(nativeFontNominalSize) || Math.trunc(f(nativeFontNominalSize)) <= 0)
    throw new TypeError('Positive native TextField and nominal font sizes required');
  const nominal = f(nativeFontNominalSize);
  const formatScale = f(f(textFieldFontSize * nativeTextRasterScale(stagePointSize)) / Math.trunc(nominal));
  return {formatScale, pixelFontSize: f(nominal * formatScale)};
}
