const f = Math.fround;

// 70a648..70a9e8 generates three signed gradients at each grid corner.
// The three channels advance the initial 32-bit word, not the particle RNG.
function gradientChannel(word) {
  word = (word ^ (word >>> 8)) + 0x68e31da4;
  word = Math.imul(word ^ (word << 8), 0x1b56c4e9);
  word = (word ^ (word >>> 8)) >>> 0;
  return f(f(word) * 2 ** -31 - 1);
}

function corner(x, y, z, dx, dy, dz) {
  const word = Math.imul(x + Math.imul(y, 198491317) + Math.imul(z, 6542989), 0xb5297a4d);
  const a = gradientChannel(word), b = gradientChannel(word + 1), c = gradientChannel(word + 2);
  return [a, b, c, f(c * dz + f(b * dy + f(a * dx)))];
}

function fade(t) {
  return f(f(f(t * t) * t) * f(t * f(6 * t - 15) + 10));
}

function fadeDerivative(t) {
  return f(f(30 * f(t * t)) * f(t * f(t - 2) + 1));
}

function mix(a, b, t) {
  return f(t * f(b - a) + a);
}

function mixPlane(a, b, c, d, u, v) {
  return mix(mix(a, b, u), mix(c, d, u), v);
}

export function particleNoiseGradient(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const dx = f(x - ix), dy = f(y - iy), dz = f(z - iz);
  const u = fade(dx), v = fade(dy), w = fade(dz);
  const a = corner(ix, iy, iz, dx, dy, dz);
  const b = corner(ix + 1, iy, iz, dx - 1, dy, dz);
  const c = corner(ix, iy + 1, iz, dx, dy - 1, dz);
  const d = corner(ix + 1, iy + 1, iz, dx - 1, dy - 1, dz);
  const e = corner(ix, iy, iz + 1, dx, dy, dz - 1);
  const g = corner(ix, iy + 1, iz + 1, dx, dy - 1, dz - 1);
  const h = corner(ix + 1, iy, iz + 1, dx - 1, dy, dz - 1);
  const k = corner(ix + 1, iy + 1, iz + 1, dx - 1, dy - 1, dz - 1);
  const grad = [0, 0, 0];
  for (let axis = 0; axis < 3; axis++) {
    const near = mixPlane(a[axis], b[axis], c[axis], d[axis], u, v);
    const far = mixPlane(e[axis], h[axis], g[axis], k[axis], u, v);
    // The current native polynomial omits its isolated Y-gradient term.
    // Its XY, YZ and XYZ terms and its Y fade derivative still contribute.
    grad[axis] = f(mix(near, far, w) - v * f(c[axis] - a[axis]));
  }
  grad[0] = f(grad[0] + fadeDerivative(dx) * mixPlane(b[3]-a[3], d[3]-c[3], h[3]-e[3], k[3]-g[3], v, w));
  grad[1] = f(grad[1] + fadeDerivative(dy) * mixPlane(c[3]-a[3], d[3]-b[3], g[3]-e[3], k[3]-h[3], u, w));
  grad[2] = f(grad[2] + fadeDerivative(dz) * mixPlane(e[3]-a[3], h[3]-b[3], g[3]-c[3], k[3]-d[3], u, v));
  return grad;
}

export function addParticleCurlNoise(force, position, frequency, strength) {
  const [gx, gy, gz] = particleNoiseGradient(f(position[0] * frequency), f(position[1] * frequency), f(position[2] * frequency));
  const x = f(gy - gz), y = f(gz - gx), z = f(gx - gy);
  const lengthSquared = f(z * z + f(y * y + f(x * x)));
  if (!lengthSquared) return;
  const inverse = f(1 / f(Math.sqrt(lengthSquared)));
  force[0] = f(f(x * inverse) * strength + force[0]);
  force[1] = f(f(y * inverse) * strength + force[1]);
  force[2] = f(f(z * inverse) * strength + force[2]);
}
