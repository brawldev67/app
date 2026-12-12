// NativeFormatter: current 0x5ee3d0 + 0x5ee204..0x5ee224.
// Inputs are metrics in raster pixels from the selected font run, not CSS size.
const f = Math.fround;

export function nativeLineAdvance({ascent, descent, leading = 0, extra = 0, pixelScale = 1}) {
  if (![ascent, descent, leading, extra, pixelScale].every(Number.isFinite) || pixelScale <= 0) {
    throw new TypeError('Finite native font metrics and positive pixelScale are required');
  }
  const height = f(f(f(extra) + f(leading)) + f(f(ascent) + f(descent)));
  return Math.ceil(height) / pixelScale;
}

// Current e253c4 -> String::getFormatted; this is bidi isolation, not color markup.
export function nativeIsolatedPlayerName(name) {
  return '\u2068' + String(name) + '\u2069';
}
