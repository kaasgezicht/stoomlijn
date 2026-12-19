// Shared recipe parts, so new models match the old ones (like Trein's art/lib/kit.py).
// Units: world units (16 per tile, 0.5 per voxel). x along the model, y across, z up.
import { P, cylX, cylZ, box } from '../render/voxel.js';

/** Spoked wheel standing on z=0, centred at x, on side y; ro turns the spokes. */
export const wheel = (x, y, r, ro = 0) => P([x - r, y - 0.55, 0, x + r, y + 0.55, 2 * r],
  (X, Y, Z) => (X - x) ** 2 + (Z - r) ** 2 <= r * r,
  (X, Y, Z) => {
    const dx = X - x, dz = Z - r, d = Math.hypot(dx, dz);
    if (d > r - 0.7) return 'iron';
    if (d < 0.8) return 'brass';
    const a = Math.atan2(dz, dx) + ro;
    return Math.abs(((a * 8 / Math.PI) % 2 + 2) % 2 - 1) < 0.38 ? 'red' : 'black';
  });

/** A pair of buffers at height 4.2, track gauge +-3. x0 = beam face, dir = +1 front / -1 back. */
export function buffers(x0, dir, stem, head, rStem, rHead) {
  const out = [], a = x0, b = x0 + dir * stem, c = b + dir * head;
  for (const y of [-3, 3]) {
    out.push(cylX(y, 4.2, rStem, Math.min(a, b), Math.max(a, b), 'iron'),
      cylX(y, 4.2, rHead, Math.min(b, c), Math.max(b, c), 'iron'));
  }
  return out;
}

/** Material fn for bands across a cylinder along x: `band` within w of any of xs, else `base`. */
export const bands = (xs, base, band, w = 0.4) => X => (xs.some(b => Math.abs(X - b) < w) ? band : base);

/** Stretcher bond: courses 1.5 high, bricks 3 long, alternate courses offset. u runs along the wall. */
export const brick = (u, z, a, b) => { const r = Math.floor(z / 1.5); return ((r + Math.floor((u + 100 + (r & 1) * 1.5) / 3)) & 1) ? a : b; };

/** Round-arched window with a stone surround, centred at c along the wall; null outside it. */
export function archWindow(u, z, c, sill = 8.6, top = 16.5) {
  const d = Math.abs(u - c);
  if (z >= sill + 0.9 && z <= top && d <= 1.9) return 'glass';
  if (z > top && (u - c) ** 2 + (z - top) ** 2 <= 3.6) return 'glass';
  if (z >= sill && z <= top && d <= 2.8) return 'stone';
  if (z > top && (u - c) ** 2 + (z - top) ** 2 <= 7.8) return 'stone';
  return null;
}

/** Chimney stack with a cap and two pots. brickFn(x, z) gives the stack's material. */
export function chimneyStack(cx, cy, z0, brickFn) {
  return [
    box(cx - 2, cx + 2, cy - 2.5, cy + 1.5, z0 + 4, z0 + 16, (x, y, z) => brickFn(x, z)),
    box(cx - 2.6, cx + 2.6, cy - 3.1, cy + 2.1, z0 + 16, z0 + 17, 'stone'),
    cylZ(cx - 1, cy - 0.5, 0.8, z0 + 17, z0 + 19.6, 'terra'),
    cylZ(cx + 1, cy - 0.5, 0.8, z0 + 17, z0 + 19, 'terra'),
  ];
}

/** Pyramid roof over a square, apex at z1 (lanterns, cupolas). */
export const pyramid = (x, y, half, z0, z1, m) => P([x - half, y - half, z0, x + half, y + half, z1],
  (X, Y, Z) => { const t = 1 - (Z - z0) / (z1 - z0); return Math.abs(X - x) <= half * t && Math.abs(Y - y) <= half * t; }, m);
