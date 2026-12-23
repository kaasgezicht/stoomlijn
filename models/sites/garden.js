// What stands round a house in the detailed style (PLAN §75): hedges, picket fences, garden walls, beds, rows of vegetables,
// a water butt, a wood pile, a washing line, pots, climbing roses. z 0 is the ground; feet go a little below it.
import { P, box, cylZ, cylX, sph, hash3, hash } from '../../render/voxel.js';
import { skin } from './parts.js';

const FLOWERS = ['flowerR', 'flowerW', 'flowerY'];
/** A clipped or loose bush over a box; bloom: flowers in it. */
export const hedge = (x0, x1, y0, y1, h, S, { seed = 1, bloom = null, loose = 0.35 } = {}) => P([x0, y0, -2, x1, y1, h + loose], (X, Y, Z) => Z <= h + loose * Math.sin(X * 2.3 + seed) * Math.cos(Y * 1.9 + seed), (X, Y, Z) => (bloom && S >= 2 && Z > h - 0.9 && hash3(Math.floor(X * 2), Math.floor(Y * 2), Math.floor(Z * 2) + seed) > 0.8 ? bloom : 'hedge'));
/** Pickets along x or y at c, from a to b. */
export function pickets(axis, c, a, b, S, { h = 2.2, m = 'paintW' } = {}) {
  const at = (l0, l1, w, z0, z1) => (axis === 'y' ? box(c - w, c + w, l0, l1, z0, z1, m) : box(l0, l1, c - w, c + w, z0, z1, m)), w = S >= 4 ? 0.125 : S >= 2 ? 0.25 : 0.3, step = S >= 4 ? 0.75 : S >= 2 ? 1 : 2, out = [at(a, b, w, h - 0.75, h - 0.5), at(a, b, w, 0.6, 0.85)];
  for (let u = a; u + step / 2 <= b + 1e-6; u += step) out.push(at(u, u + step / 2, w, -1, h));
  return out;
}
/** A low wall of a kind with a coping. */
export const lowWall = (x0, x1, y0, y1, h, S, kind = 'red') => [box(x0, x1, y0, y1, -3, h, (X, Y, Z) => skin(kind, X + Y, Z, S)), box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, h, h + 0.3, 'ashlar')];
/** A path of flags. */
export const path = (x0, x1, y0, y1, S, m = 'flagV') => box(x0, x1, y0, y1, -0.6, 0.55, (X, Y) => (S >= 4 && m === 'flagV' && ((Math.floor(X + 40) + Math.floor((Y + 40) * 0.8)) & 1) ? 'flagVd' : m));
/** A bed with flowers in clumps. */
export function bed(x0, x1, y0, y1, S, seed = 0) {
  const f = FLOWERS[Math.floor(hash(seed, 3) * 3)], g = FLOWERS[Math.floor(hash(seed, 8) * 3)];
  return [P([x0, y0, -0.5, x1, y1, 1.5], (X, Y, Z) => Z < 0.55 + 0.75 * hash(Math.floor(X * 1.6) + seed, Math.floor(Y * 1.6) + 9), (X, Y, Z) => (Z > 0.6 && S >= 2 ? (hash(Math.floor(X * 1.6) + seed, Math.floor(Y * 1.6)) > 0.5 ? f : g) : 'hedge'))];
}
/** Rows of vegetables in dug soil, along x. */
export function veg(x0, x1, y0, y1, S) {
  const out = [box(x0, x1, y0, y1, -0.5, 0.55, 'soil')];
  for (let y = y0 + 0.7, k = 0; y < y1 - 0.3; y += 1.3, k++) for (let x = x0 + 0.6; x < x1 - 0.3; x += k % 2 ? 0.9 : 1.2) out.push(k % 2 ? box(x - 0.25, x + 0.25, y - 0.25, y + 0.25, 0, 0.9, 'hedge') : sph(x, y, 0.35, 0.45, 'cabbage'));
  return out;
}
export const butt = (x, y) => [cylZ(x, y, 0.75, -1, 2.3, 'oak'), cylZ(x, y, 0.82, 0.5, 0.75, 'castI'), cylZ(x, y, 0.82, 1.6, 1.85, 'castI'), cylZ(x, y, 0.55, 2.2, 2.35, 'slateVd')];
/** Logs stacked against a wall, their ends to +x. */
export function logs(x, y0, y1, S, rows = 3) {
  const out = []; for (let r = 0; r < rows; r++) for (let y = y0 + 0.35 + (r & 1) * 0.35; y < y1 - 0.2; y += 0.7) out.push(cylX(y, 0.35 + r * 0.6, 0.35, x, x + 1.7, 'bark'), ...(S >= 2 ? [cylX(y, 0.35 + r * 0.6, 0.24, x + 1.68, x + 1.76, 'cut')] : []));
  return out;
}
/** Washing on a line along y between two posts. */
export function washing(x, y0, y1, S, seed = 0) {
  const out = [box(x - 0.17, x + 0.17, y0 - 0.17, y0 + 0.17, -2, 4.4, 'oak'), box(x - 0.17, x + 0.17, y1 - 0.17, y1 + 0.17, -2, 4.4, 'oak')]; if (S < 2) return [...out, box(x - 0.25, x + 0.25, y0 + 0.6, y1 - 0.6, 2.4, 4.2, 'paintW')];
  if (S >= 4) out.push(box(x - 0.07, x + 0.07, y0, y1, 4.05, 4.2, 'rivet'));
  for (let y = y0 + 0.5, k = 0; y < y1 - 1; k++) { const w = 0.8 + hash(k, seed) * 0.8, h = 1 + hash(k + 9, seed) * 1.3; out.push(box(x - 0.13, x + 0.13, y, Math.min(y + w, y1 - 0.4), 4.1 - h, 4.1, hash(k, seed + 4) > 0.75 ? 'paintB' : hash(k, seed + 5) > 0.8 ? 'flowerR' : 'paintW')); y += w + 0.3; }
  return out;
}
/** A rose climbing a wall that faces +x at x, up to z, spreading from y by w. */
export const climber = (x, y, w, z, S, bloom = 'flowerR', seed = 0) => P([x, y - w, 0, x + 0.6, y + w, z], (X, Y, Z) => { const r = Math.abs(Y - y) / w, t = Z / z; return r < 0.25 + 0.75 * t && hash3(Math.floor(X * 2), Math.floor(Y * 1.5), Math.floor(Z * 1.5) + seed) > 0.32 - (r < 0.2 ? 0.3 : 0) && X < x + 0.35 + 0.25 * Math.sin(Y * 3 + Z * 2); }, (X, Y, Z) => (S >= 2 && Z > 2 && hash3(Math.floor(X * 2), Math.floor(Y * 2), Math.floor(Z * 2) + seed + 5) > 0.78 ? bloom : 'hedge'), () => [1, 0, 0.3]);
export const flowerpot = (x, y, m = 'flowerR', z = 0) => [cylZ(x, y, 0.4, z - (z ? 0 : 1), z + 0.7, 'crest'), sph(x, y, z + 1, 0.55, (X, Y, Z) => (hash3(X * 3, Y * 3, Z * 3) > 0.45 ? m : 'hedge'))];
/** A gas lamp on its post. */
export const gasLamp = (x, y, S, h = 8, z = -1) => [cylZ(x, y, 0.45, z, z + 1.6, 'paintG'), cylZ(x, y, S >= 4 ? 0.18 : 0.25, z, h, 'paintG'), box(x - 0.5, x + 0.5, y - 0.5, y + 0.5, h, h + 1.3, 'lamp'), ...(S >= 2 ? [box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, h - 0.2, h, 'paintG'), box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, h + 1.3, h + 1.55, 'paintG'), box(x - 0.3, x + 0.3, y - 0.3, y + 0.3, h + 1.55, h + 1.9, 'paintG')] : [box(x - 0.5, x + 0.5, y - 0.5, y + 0.5, h + 1.3, h + 1.8, 'paintG')]), ...(S >= 4 ? [box(x - 0.12, x + 0.12, y - 0.8, y + 0.8, h - 0.9, h - 0.65, 'paintG')] : [])];
/** The pavement before a wall at x: flags with a kerb to the street. */
export const pavement = (x, S) => box(x - 0.2, 8, -8, 8, -2, 0.55, (X, Y) => (X > 7.6 ? 'ashlar' : S >= 4 && (((X + 40) % 1.6) < 0.25 || ((Y + 40 + (Math.floor((X + 40) / 1.6) & 1)) % 2) < 0.25) ? 'flagVd' : 'flagV'));
