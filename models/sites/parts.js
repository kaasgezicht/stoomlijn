// Parts of buildings in the detailed style (PLAN §68). S: pixels a world unit; what would be thinner than a pixel is left
// out (S 1 and 2) or drawn (4 and 8). u runs along a wall, z up. Real bricks would be half a pixel, so ours are larger.
import { P, box, hash } from '../../render/voxel.js';

export const WALLS = { red: ['wallR', 'wallRd', 'wallRl'], dark: ['wallRd', 'wallR', 'wallRd'], yellow: ['wallY', 'wallYd', 'wallYd'], blue: ['wallB', 'wallB', 'wallB'] };
const SLATES = ['slateV', 'slateVd', 'slateVp'];

/** Brickwork: most bricks one colour, some fired darker or lighter, in clumps rather than evenly. */
export function bricks(u, z, S, kind = 'red') {
  const W = WALLS[kind]; if (S < 2) return W[0];
  const h = 0.5, r = Math.floor(z / h), l = 1.25, b = Math.floor((u + 50) / l + (r & 1) * 0.5);
  if (S >= 8 && (z - r * h < 0.13 || ((u + 50) / l + (r & 1) * 0.5 - b) * l < 0.13)) return W[1];
  const lump = hash(Math.floor(b / 4) + 7, Math.floor(r / 5)), n = hash(b, r * 3 + 11);
  return n < 0.05 + lump * 0.16 ? W[1] : n > 0.93 - lump * 0.08 ? W[2] : W[0];
}

/** Rubble stone: blocks of many lengths in uneven courses, some darker, some paler. */
export function rubble(u, z, S) {
  if (S < 2) return 'rubble';
  const h = 1.05, r = Math.floor((z + 20) / h), l = 1.5 + hash(r, 5) * 0.9, b = Math.floor((u + 50) / l + hash(r, 9)), n = hash(b * 3 + 1, r * 5 + 2);
  return n < 0.2 ? 'rubbleD' : n > 0.8 ? 'rubbleL' : 'rubble';
}
/** Boards along the wall, each lapped over the one below; up: boards standing. */
export const boards = (a, S, m, w = 1) => (S >= 2 && ((a + 60) % w) < (S >= 4 ? 0.25 : 0.5) ? `${m}D` : m);
/** The face of a wall of a kind at u along it and height z. */
export function skin(kind, u, z, S) {
  if (WALLS[kind]) return bricks(u, z, S, kind);
  if (kind === 'rubble') return rubble(u, z, S);
  if (kind === 'lime') return S >= 2 && z < 2.4 && hash(Math.floor(u / 1.3) + 40, 3) > z / 2.4 + 0.35 ? 'limeD' : 'lime';      // whitewash, splashed by rain at its foot
  if (kind === 'tar') return boards(z, S, 'tar');
  if (kind === 'ashlar') return S >= 4 && (((z + 40) % 2) < 0.25 || ((u + 40 + (Math.floor((z + 40) / 2) & 1) * 1.5) % 3) < 0.25) ? 'ashlarD' : 'ashlar';
  return kind;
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
export function sash(u, z, d, S, { c, z0, w = 2, h = 3.6, arch = 0, paint = 'paintW', look = 0, glass = 'glass' }) {
  const x = Math.abs(u - c), half = w / 2, v = z - z0, top = h - (arch ? arch * (x / half) ** 2 : 0);
  if (x > half || v < 0 || v > top) return undefined;
  if (d < 0.3) return null;                                                          // the reveal: the window stands back
  const fr = S >= 4 ? 0.26 : S >= 2 ? 0.3 : 0.5, mid = h * 0.52;
  if (x > half - fr || v < fr || v > top - fr || Math.abs(v - mid) < fr * 0.6 || (w > 1.6 && S >= 2 && x < (S >= 4 ? 0.13 : 0.26))) return paint;
  if (S >= 4) {
    if (look === 1 && v > mid) return 'blind';
    if (look !== 2 && x > half - fr - 0.36 + (v > mid ? -0.12 : 0.1 * (mid - v))) return 'blind';
  }
  return glass;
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

/** Clay tiles: narrow courses, many shades, as old roofs have. */
export function tiles(u, v, S) {
  if (S < 2) return 'tileV';
  const h = S < 4 ? 1 : 0.75, r = Math.floor(v / h), b = Math.floor(u / 0.9 + (r & 1) * 0.5 + 60), lump = hash(Math.floor(b / 5), Math.floor(r / 4) + 9), n = hash(b, r + 77);
  if (S >= 4 && v - r * h < 0.25) return 'tileVd';
  return n < 0.08 + lump * 0.14 ? 'tileVd' : n > 0.86 ? 'tileVl' : 'tileV';
}
/** Thatch: straw down the slope in soft streaks, a patterned band under the ridge. */
export function thatch(u, v, S) {
  if (S < 2) return 'thatchV';
  if (v < 2) return S >= 4 && v > 1.5 ? 'thatchVd' : S >= 4 && v > 0.4 && Math.abs(((u + 60) % 1.5) - 0.75) < v * 0.42 ? 'thatchVd' : 'thatchVl';
  const w = S >= 4 ? 0.5 : 1, b = Math.floor((u + 60) / w), n = hash(b * 3 + 5, Math.floor((v + hash(b, 3) * 3) / 3));
  return n < 0.22 ? 'thatchVd' : n > 0.84 ? 'thatchVl' : 'thatchV';
}
const COVER = { slate: slates, tile: tiles, thatch, lead: (u, v, S) => (S >= 2 && ((u + 60) % 2) < 0.3 ? 'leadL' : 'lead'), copper: (u, v, S) => (S >= 2 && ((u + 60) % 1.8) < 0.3 ? 'copperL' : 'copperV') }, EDGE = { slate: 'slateVd', tile: 'tileVd', thatch: 'thatchVd', lead: 'lead', copper: 'copperV' };

/**
 * A pitched roof with its ridge along `axis` over the middle c, hw wide to each side at the eaves (z0), z1 at the ridge, from a
 * to b; hip: how far the ridge stands back at its ends (0: gables). cover: slate, tile, thatch, lead, copper.
 */
export function roof({ axis = 'y', c = 0, hw, a, b, z0, z1, S, t = 0.7, hip = 0, cover = 'slate', crest = cover !== 'thatch' && cover !== 'lead' && cover !== 'copper' }) {
  const k = (z1 - z0) / hw, len = Math.hypot(1, k), nk = k / len, nz = 1 / len, kh = hip ? (z1 - z0) / hip : 0, lh = Math.hypot(1, kh), Y = axis === 'y', cov = COVER[cover], ed = EDGE[cover];
  const end = l => Math.min(l - a, b - l), hips = (u, l) => hip && end(l) * kh < (z1 - z0) - Math.abs(u - c) * k;
  const top = (u, l) => Math.min(z1 - Math.abs(u - c) * k, hip ? z0 + end(l) * kh : 1e9), puff = cover === 'thatch' ? 0.5 : 0;
  const at = (X, Yy) => (Y ? [X, Yy] : [Yy, X]);
  const f = (X, Yy, Z) => { const [u, l] = at(X, Yy), q = top(u, l) - (puff && Math.abs(u - c) < 0.8 ? 0.2 : 0); return Z <= q && Z > q - t * len; };
  const m = (X, Yy, Z) => { const [u, l] = at(X, Yy); if (!hip && end(l) < 0.3) return ed; if (S >= 2 && Z < top(u, l) - t * len * 0.5) return ed; return hips(u, l) ? cov(u, (hip - end(l)) * lh, S) : cov(l, Math.abs(u - c) * len, S); };
  const n = (X, Yy, Z, e) => { const [u, l] = at(X, Yy), w = (p, q, r) => (Y ? [p, q, r] : [q, p, r]); if (!hip && l > b - e) return w(0, 1, 0); if (!hip && l < a + e) return w(0, -1, 0); if (hips(u, l)) return w(0, (l > (a + b) / 2 ? 1 : -1) * kh / lh, 1 / lh); return w(u < c ? -nk : nk, 0, nz); };
  const lo = z0 - t * len, bb = Y ? [c - hw, a, lo, c + hw, b, z1] : [a, c - hw, lo, b, c + hw, z1];
  return [P(bb, f, m, n), ...(crest ? ridge(axis, c, a + hip, b - hip, z1, S, cover) : cover === 'thatch' ? [] : [Y ? box(c - 0.4, c + 0.4, a + hip, b - hip, z1 - 0.4, z1 + 0.2, ed) : box(a + hip, b - hip, c - 0.4, c + 0.4, z1 - 0.4, z1 + 0.2, ed)])];
}
export const slateRoofY = (c, hw, a, b, z0, z1, S, t) => roof({ axis: 'y', c, hw, a, b, z0, z1, S, t });
export const slateRoofX = (c, hw, a, b, z0, z1, S, t) => roof({ axis: 'x', c, hw, a, b, z0, z1, S, t });
/** Ridge tiles, with a crest of points when there are pixels for it. */
function ridge(axis, c, a, b, z, S, cover = 'slate') {
  const at = (l0, l1, w, z0, z1, m) => (axis === 'y' ? box(c - w, c + w, l0, l1, z0, z1, m) : box(l0, l1, c - w, c + w, z0, z1, m)), out = [at(a, b, 0.45, z - 0.45, z + 0.3, 'crest')];
  if (S >= 4 && cover === 'slate') for (let u = a + 0.4; u < b - 0.5; u += 1.25) out.push(at(u, u + 0.6, 0.15, z + 0.3, z + 0.75, 'crest'));
  return out;
}

/** A chimney stack with a base, a band, an oversailing cap and pots, its foot at z0, its shoulders at z1. n pots along y. */
export function stack(x, y, z0, z1, S, { hx = 0.8, hy = 1.6, n = 3, kind = 'red' } = {}) {
  const wall = (X, Y, Z) => (Math.abs(Z - z1 + 1.7) < 0.3 ? 'ashlar' : skin(kind, X + Y, Z, S));
  const out = [box(x - hx, x + hx, y - hy, y + hy, z0, z1, wall), box(x - hx - 0.25, x + hx + 0.25, y - hy - 0.25, y + hy + 0.25, z1 - 0.9, z1 - 0.4, wall), box(x - hx - 0.4, x + hx + 0.4, y - hy - 0.4, y + hy + 0.4, z1 - 0.4, z1 + 0.1, 'ashlar')];
  for (let i = 0; i < n; i++) {
    const along = (i - (n - 1) / 2) * (2 * Math.max(hx, hy) / n), py = hy >= hx ? y + along : y, px = hy >= hx ? x : x + along, t = z1 + 1.7 + (i & 1) * 0.4;
    out.push(pot(px, py, 0.42, z1, t), ...(S >= 2 ? [pot(px, py, 0.52, t - 0.3, t), pot(px, py, 0.27, t - 0.2, t + 0.02, 'castI')] : []));
  }
  return out;
}
export const pot = (x, y, r, z0, z1, m = 'crest') => P([x - r, y - r, z0, x + r, y + r, z1], (X, Y) => (X - x) ** 2 + (Y - y) ** 2 <= r * r, m, (X, Y, Z, e) => (Z > z1 - e ? [0, 0, 1] : [X - x, Y - y, 0]));

/** Iron railings along x or y with spear heads, a rail top and bottom. */
export function railings(axis, c, a, b, z0, S, h = 2.6) {
  const at = (l0, l1, w, z, y, m) => (axis === 'y' ? box(c - w, c + w, l0, l1, z, y, m) : box(l0, l1, c - w, c + w, z, y, m)), w = S >= 4 ? 0.125 : 0.25, step = S >= 4 ? 0.75 : S >= 2 ? 1.5 : 2, out = [at(a, b, w, z0 + h - 0.8, z0 + h - 0.8 + 2 * w, 'castI')];
  if (S >= 2) out.push(at(a, b, w, z0 + 0.4, z0 + 0.4 + 2 * w, 'castI'));
  for (let u = a; u <= b - 2 * w + 1e-6; u += step) out.push(at(u, u + 2 * w, w, z0, z0 + h, 'castI'));
  return out;
}
