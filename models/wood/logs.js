// Trunks and boards as they lie in the yards of the sawmill and the workshop (PLAN §78).
import { P, box, cylZ, hash } from '../../render/voxel.js';

/** A trunk along x, its underside at z = 0: bark in ridges, knots, sawn ends with rings. */
export function log(S, len, r, seed = 0) {
  const L = len / 2, bend = X => 0.12 * Math.sin(X * 0.3 + seed) * (S >= 2), R = X => r * (1 - 0.05 * (X + L) / len);
  return [P([-L, -r - 0.2, 0, L, r + 0.2, 2 * r], (X, Y, Z) => Math.hypot(Y - bend(X), Z - r) < R(X) - (S >= 2 ? 0.04 * (1 + Math.sin(X * 0.9 + seed)) : 0), (X, Y, Z) => {
    const y = Y - bend(X), z = Z - r, d = Math.hypot(y, z), end = L - Math.abs(X) < (S >= 4 ? 0.2 : 0.5);
    if (end) return d > r - (S >= 4 ? 0.35 : 0.5) && S >= 2 ? 'barkD' : S >= 4 && (d < 0.2 || Math.abs(d - r * 0.42) < 0.13 || Math.abs(d - r * 0.68) < 0.1) ? 'cutD' : 'cut';
    if (S < 2) return hash(Math.floor(X / 2.5) + seed, Math.floor(Math.atan2(z, y) * 1.5) + 9) < 0.25 ? 'barkD' : 'bark';
    const t = Math.atan2(z, y), k = Math.sin(t * 9 + Math.sin(X * 0.6 + seed) * 1.4) + 0.5 * Math.sin(X * 1.5 + t * 3 + seed); return k > 1.05 ? 'barkL' : k < -0.75 ? 'barkD' : 'bark';
  }, (X, Y, Z, e) => (X < e - L || X > L - e ? [Math.sign(X), 0, 0] : [0, Y - bend(X), Z - r])),
  ...(S >= 4 ? [-0.55, 0.1, 0.62].map((f, i) => cylZ(f * L, (i - 1) * 0.5, 0.4, 1.6 * r, 2 * r + 0.15, 'barkD')) : [])];
}

/** Three sawn boards side by side, the outer ones with bark still on their edge; h thick. */
export const boardRow = (S, half, h) => [-2.5, 0, 2.5].flatMap((y, k) => {
  const a = -half + k * 0.6, b = half - 0.8 + k * 0.4;
  return [box(a, b, y - 1.1, y + 1.1, 0, h, (X, Y, Z) => (S >= 2 && k !== 1 && (Y - y) * (k - 1) > 1.1 - (S >= 4 ? 0.3 : 0.5) ? 'bark' : S >= 4 && Z > h - 0.3 && Math.abs(Math.sin((Y - y) * 2.4 + Math.sin(X * 0.25 + k) * 0.9)) < 0.12 ? 'cutD' : S >= 2 && k === 1 && Z < h - 0.4 ? 'cutD' : 'cut'))];
});
