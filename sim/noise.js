// Deterministic value noise for terrain (no Math.random). Same seed, same hills.
export const hash2 = (s, x, y) => {
  let h = (s ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

/** Smooth value noise in [0,1) at (x, y), with lattice spacing 1. */
export function valueNoise(seed, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(seed, xi, yi), b = hash2(seed, xi + 1, yi), c = hash2(seed, xi, yi + 1), d = hash2(seed, xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal noise: octaves of value noise, each twice as fine and `gain` as strong. Result in [0,1). */
export function fbm(seed, x, y, octaves = 5, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(seed + o * 1013, x * f, y * f) * amp;
    norm += amp; amp *= gain; f *= 2;
  }
  return sum / norm;
}

/** Ridged noise for mountain chains: sharp crests where value noise crosses 0.5. */
export function ridged(seed, x, y, octaves = 4) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    const n = 1 - Math.abs(valueNoise(seed + o * 7919, x * f, y * f) * 2 - 1);
    sum += n * n * amp; norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

/** A 32-bit integer seed from any string. */
export function seedInt(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h | 0;
}
