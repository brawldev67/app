/** Horizontal source slices. End artwork keeps its shape while the center
 * changes width; very short fills compress both caps to remain within HP. */
export function drawHorizontalCaps(context, image, {x, y, width, height, left, right, sourceLeft = left, sourceRight = right, sourceWidth = width}) {
  if (!(width > 0 && height > 0 && sourceWidth > 0)) return;
  const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
  const compress = Math.min(1, width / Math.max(left + right, 1e-9));
  const dl = left * compress, dr = right * compress;
  const sl = iw * sourceLeft / sourceWidth, sr = iw * sourceRight / sourceWidth;
  // Three pieces meeting at a fractional pixel each cover that pixel only partly, which left a dark line at
  // both joins (user report 2026-11-28). The centre is drawn first and reaches one device pixel under each
  // cap (its source widened by the same share), then the caps are drawn over it.
  if (width > dl + dr) {
    const m = context.getTransform?.(), pixels = m ? Math.hypot(m.a, m.b) : 1, overlap = Math.min(1 / Math.max(pixels, 1e-6), dl, dr);
    const middle = width - dl - dr, perUnit = (iw - sl - sr) / middle, grow = overlap * perUnit;
    context.drawImage(image, Math.max(0, sl - grow), 0, Math.min(iw, iw - sl - sr + 2 * grow), ih, x + dl - overlap, y, middle + 2 * overlap, height);
  }
  if (dl > 0) context.drawImage(image, 0, 0, sl, ih, x, y, dl, height);
  if (dr > 0) context.drawImage(image, iw - sr, 0, sr, ih, x + width - dr, y, dr, height);
}

export function drawHealthFillCaps(context, image, bounds, fillBounds, fraction) {
  const [l, t, r, b] = bounds, [fl, ft, fr, fb] = fillBounds;
  if (!(fraction > 0)) return;
  if (fraction >= 1) {context.drawImage(image, l, t, r - l, b - t); return;}
  const radius = (fb - ft) / 2, left = fl - l + radius, right = r - fr + radius;
  drawHorizontalCaps(context, image, {x: l, y: t, width: fl - l + (fr - fl) * fraction + r - fr,
    height: b - t, left, right, sourceWidth: r - l});
}

export function drawReloadShapeCaps(context, image, bounds, grid, matrix) {
  const [a, b, c, d, x, y] = matrix, sx = Math.hypot(a, b), sy = Math.hypot(c, d);
  const [l, t, r, bottom] = bounds;
  if (!(sx > 0 && sy > 0)) return;
  context.save();
  context.transform(a / sx, b / sx, c / sy, d / sy, x, y);
  if (grid) drawHorizontalCaps(context, image, {x: l * sx, y: t * sy, width: (r - l) * sx,
    height: (bottom - t) * sy, left: (grid[0] - l) * sy, right: (r - grid[2]) * sy,
    sourceLeft: grid[0] - l, sourceRight: r - grid[2], sourceWidth: r - l});
  else context.drawImage(image, l * sx, t * sy, (r - l) * sx, (bottom - t) * sy);
  context.restore();
}
