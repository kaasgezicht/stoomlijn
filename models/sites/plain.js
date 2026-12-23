// Two simple shapes in the coarse style, used by the industries and the land.
import { P } from '../../render/voxel.js';

/** Gabled roof along y over x0..x1 (ridge at the middle), eaves at z0, ridge at z1. */
export const roofY = (x0, x1, y0, y1, z0, z1, m) => {
  const xc = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  return P([x0, y0, z0, x1, y1, z1], (X, Y, Z) => { const t = z0 + (z1 - z0) * (1 - Math.abs(X - xc) / hw); return Z <= t && Z > t - 1.6; }, m);
};

/** The demo's rock (two lumps); big makes a boulder. */
export const rock = (s, big = 1) => [
  P([-3 * big, -2.4 * big, -0.5, 3 * big, 2.4 * big, 2.4 * big], (X, Y, Z) => (X / (3 * big)) ** 2 + (Y / (2.4 * big)) ** 2 + ((Z + 0.4) / (2.6 * big)) ** 2 <= 1 + 0.15 * Math.sin(X * 2 + s), 'rock'),
  P([1.5 * big, 0, -0.5, 4.4 * big, 2.4 * big, 1.6 * big], (X, Y, Z) => ((X - 3 * big) / (1.4 * big)) ** 2 + ((Y - 1.2 * big) / (1.2 * big)) ** 2 + ((Z + 0.2) / (1.6 * big)) ** 2 <= 1, 'rock'),
];
