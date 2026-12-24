// Two shapes the engines are made of: a cylinder across the engine and a bar between two points. What moves is in gear.js.
import { P } from '../../render/voxel.js';

/** A cylinder across the engine (along y), centre (x, z). */
export const cylY = (x, z, r, y0, y1, m) => P([x - r, y0, z - r, x + r, y1, z + r], (X, Y, Z) => (X - x) ** 2 + (Z - z) ** 2 <= r * r, m);

/** A bar between two points in the x-z plane, r thick, across y0..y1. */
export function rod(x0, z0, x1, z1, y0, y1, r, m) {
  const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1;
  return P([Math.min(x0, x1) - r, y0, Math.min(z0, z1) - r, Math.max(x0, x1) + r, y1, Math.max(z0, z1) + r], (X, Y, Z) => {
    const t = Math.max(0, Math.min(1, ((X - x0) * dx + (Z - z0) * dz) / l2));
    return (X - x0 - t * dx) ** 2 + (Z - z0 - t * dz) ** 2 <= r * r;
  }, m);
}
