// Parts of buildings in the detailed style (PLAN §68). S: pixels a world unit; what would be thinner than a pixel is left
// out (S 1 and 2) or drawn (4 and 8). u runs along a wall, z up. Real bricks would be half a pixel, so ours are larger.
import { P, box, hash } from '../../render/voxel.js';

export const WALLS = { red: ['wallR', 'wallRd', 'wallRl'], yellow: ['wallY', 'wallYd', 'wallYd'], blue: ['wallB', 'wallB', 'wallB'] };
const SLATES = ['slateV', 'slateVd', 'slateVp'];

/** Brickwork: most bricks one colour, some fired darker or lighter, in clumps rather than evenly. */
export function bricks(u, z, S, kind = 'red') {
  const W = WALLS[kind]; if (S < 2) return W[0];
  const h = 0.5, r = Math.floor(z / h), l = 1.25, b = Math.floor((u + 50) / l + (r & 1) * 0.5);
  if (S >= 8 && (z - r * h < 0.13 || ((u + 50) / l + (r & 1) * 0.5 - b) * l < 0.13)) return W[1];
  const lump = hash(Math.floor(b / 4) + 7, Math.floor(r / 5)), n = hash(b, r * 3 + 11);
  return n < 0.05 + lump * 0.16 ? W[1] : n > 0.93 - lump * 0.08 ? W[2] : W[0];
}

/** Slates in courses along u, v down the slope: a shadow line under each course, some slates of another shade. */
export function slates(u, v, S) {
  if (S < 2) return SLATES[0];
  const h = S < 4 ? 1.5 : 1, r = Math.floor(v / h), b = Math.floor(u / 1.1 + (r & 1) * 0.5 + 60), n = hash(b, r + 31);
  if (S >= 4 && v - r * h < 0.25) return 'slateVd';
  if (S >= 8 && ((u / 1.1 + (r & 1) * 0.5 + 60) - b) * 1.1 < 0.12) return 'slateVd';
  return n < 0.1 ? 'slateVp' : n < 0.24 ? 'slateVd' : 'slateV';
}

/**
 * A sash window on a wall, middle c, sill at z0, w wide, h high: what is there at depth d behind the wall's face, or
 * undefined outside it. arch: how much its top rises in a curve. Curtains in the lower corners, a blind in some (look).
 */
export function sash(u, z, d, S, { c, z0, w = 2, h = 3.6, arch = 0, paint = 'paintW', look = 0 }) {
  const x = Math.abs(u - c), half = w / 2, v = z - z0, top = h - (arch ? arch * (x / half) ** 2 : 0);
  if (x > half || v < 0 || v > top) return undefined;
  if (d < 0.3) return null;                                                          // the reveal: the window stands back
  const fr = S >= 4 ? 0.26 : S >= 2 ? 0.3 : 0.5, mid = h * 0.52;
  if (x > half - fr || v < fr || v > top - fr || Math.abs(v - mid) < fr * 0.6 || (w > 1.6 && S >= 2 && x < (S >= 4 ? 0.13 : 0.26))) return paint;
  if (S >= 4) {
    if (look === 1 && v > mid) return 'blind';
    if (look !== 2 && x > half - fr - 0.36 + (v > mid ? -0.12 : 0.1 * (mid - v))) return 'blind';
  }
  return 'glass';
}

/** The arch over a window: bricks standing on end, red and pale by turns; undefined outside it. */
export function gauged(u, z, S, { c, z0, w = 2, h = 3.6, arch = 0 }, dark = 'wallRl', pale = 'ashlar') {
  const x = u - c, half = w / 2; if (Math.abs(x) > half + 0.55) return undefined;
  const lower = h - (arch ? arch * Math.min(1, (x / half) ** 2) : 0), v = z - z0; if (v < lower || v > lower + 1) return undefined;
  if (S < 4) return pale;
  return Math.floor((x + 20) / 0.5) & 1 ? dark : pale;
}

/** Corner stones: long and short by turns. a: distance to the corner. */
export const quoin = (a, z, l = 1.15, s = 0.6, h = 1) => a < (Math.floor(z / h) & 1 ? l : s);

/** A gabled roof along y (ridge at xc, half as wide as hw, eaves at z0, ridge at z1), t thick, slated, with a ridge of tiles. */
export function slateRoofY(xc, hw, y0, y1, z0, z1, S, t = 0.7) {
  const k = (z1 - z0) / hw, len = Math.hypot(1, k), nx = k / len, nz = 1 / len;
  const f = (X, Y, Z) => { const top = z1 - Math.abs(X - xc) * k; return Z <= top && Z > top - t * len; };
  return [P([xc - hw, y0, z0 - t * len, xc + hw, y1, z1], f, (X, Y, Z) => (Y < y0 + 0.3 || Y > y1 - 0.3 ? 'slateVd' : slates(Y, Math.abs(X - xc) * len, S)), (X, Y, Z, e) => (Y > y1 - e ? [0, 1, 0] : Y < y0 + e ? [0, -1, 0] : [X < xc ? -nx : nx, 0, nz])),
    ...ridge('y', xc, y0, y1, z1, S)];
}
/** The same along x. */
export function slateRoofX(yc, hw, x0, x1, z0, z1, S, t = 0.7) {
  const k = (z1 - z0) / hw, len = Math.hypot(1, k), ny = k / len, nz = 1 / len;
  const f = (X, Y, Z) => { const top = z1 - Math.abs(Y - yc) * k; return Z <= top && Z > top - t * len; };
  return [P([x0, yc - hw, z0 - t * len, x1, yc + hw, z1], f, (X, Y) => (X < x0 + 0.3 || X > x1 - 0.3 ? 'slateVd' : slates(X, Math.abs(Y - yc) * len, S)), (X, Y, Z, e) => (X > x1 - e ? [1, 0, 0] : X < x0 + e ? [-1, 0, 0] : [0, Y < yc ? -ny : ny, nz])),
    ...ridge('x', yc, x0, x1, z1, S)];
}
/** Ridge tiles, with a crest of points when there are pixels for it. */
function ridge(axis, c, a, b, z, S) {
  const at = (l0, l1, w, z0, z1, m) => (axis === 'y' ? box(c - w, c + w, l0, l1, z0, z1, m) : box(l0, l1, c - w, c + w, z0, z1, m)), out = [at(a, b, 0.45, z - 0.45, z + 0.3, 'crest')];
  if (S >= 4) for (let u = a + 0.4; u < b - 0.5; u += 1.25) out.push(at(u, u + 0.6, 0.15, z + 0.3, z + 0.75, 'crest'));
  return out;
}

/** A chimney stack with a base, a band, an oversailing cap and pots, its foot at z0, its shoulders at z1. n pots along y. */
export function stack(x, y, z0, z1, S, { hx = 0.8, hy = 1.6, n = 3, kind = 'red' } = {}) {
  const wall = (X, Y, Z) => (Math.abs(Z - z1 + 1.7) < 0.3 ? 'ashlar' : bricks(X + Y, Z, S, kind));
  const out = [box(x - hx, x + hx, y - hy, y + hy, z0, z1, wall), box(x - hx - 0.25, x + hx + 0.25, y - hy - 0.25, y + hy + 0.25, z1 - 0.9, z1 - 0.4, wall), box(x - hx - 0.4, x + hx + 0.4, y - hy - 0.4, y + hy + 0.4, z1 - 0.4, z1 + 0.1, 'ashlar')];
  for (let i = 0; i < n; i++) {
    const py = y + (i - (n - 1) / 2) * (2 * hy / n), t = z1 + 1.7 + (i & 1) * 0.4;
    out.push(pot(x, py, 0.42, z1, t), ...(S >= 2 ? [pot(x, py, 0.52, t - 0.3, t), pot(x, py, 0.27, t - 0.2, t + 0.02, 'castI')] : []));
  }
  return out;
}
const pot = (x, y, r, z0, z1, m = 'crest') => P([x - r, y - r, z0, x + r, y + r, z1], (X, Y) => (X - x) ** 2 + (Y - y) ** 2 <= r * r, m, (X, Y, Z, e) => (Z > z1 - e ? [0, 0, 1] : [X - x, Y - y, 0]));

/** Iron railings along x or y with spear heads, a rail top and bottom. */
export function railings(axis, c, a, b, z0, S, h = 2.6) {
  const at = (l0, l1, w, z, y, m) => (axis === 'y' ? box(c - w, c + w, l0, l1, z, y, m) : box(l0, l1, c - w, c + w, z, y, m)), w = S >= 4 ? 0.125 : 0.25, step = S >= 4 ? 0.75 : S >= 2 ? 1.5 : 2, out = [at(a, b, w, z0 + h - 0.8, z0 + h - 0.8 + 2 * w, 'castI')];
  if (S >= 2) out.push(at(a, b, w, z0 + 0.4, z0 + 0.4 + 2 * w, 'castI'));
  for (let u = a; u <= b - 2 * w + 1e-6; u += step) out.push(at(u, u + 2 * w, w, z0, z0 + h, 'castI'));
  return out;
}
