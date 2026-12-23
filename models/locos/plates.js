// Things several detailed engines share (PLAN §70): letters on plates and sides, rivets, pipes that follow the boiler, domes.
// Sizes in world units; one letter pixel is a quarter unit, one pixel at 4x zoom.
import { P, sph, box, cylX } from '../../render/voxel.js';

const PX = 0.25;
// letters 5 high, as rows of bits; numbers in the narrow shape of German number plates
const SIGNS = { 0: ['111', '101', '101', '101', '111'], 1: ['01', '11', '01', '01', '01'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], ' ': ['0', '0', '0', '0', '0'],
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], G: ['111', '100', '101', '101', '111'], H: ['101', '101', '111', '101', '101'], I: ['1', '1', '1', '1', '1'], L: ['100', '100', '100', '100', '111'], N: ['1001', '1101', '1011', '1001', '1001'], O: ['111', '101', '101', '101', '111'],
  D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], K: ['101', '101', '110', '101', '101'], M: ['10001', '11011', '10101', '10001', '10001'], S: ['111', '100', '111', '001', '111'], T: ['111', '010', '010', '010', '010'], Y: ['101', '101', '010', '010', '010'], '.': ['0', '0', '0', '0', '1'],
  F: ['111', '100', '110', '100', '100'], U: ['101', '101', '101', '101', '111'], C: ['111', '100', '100', '100', '111'], W: ['10001', '10001', '10101', '11011', '10001'],
  J: ['001', '001', '001', '101', '111'], Q: ['111', '101', '101', '111', '001'], V: ['101', '101', '101', '101', '010'], Z: ['111', '001', '010', '100', '111'], '&': ['010', '101', '010', '101', '011'], "'": ['1', '1', '0', '0', '0'], '-': ['000', '000', '111', '000', '000'], P: ['110', '101', '110', '100', '100'], R: ['110', '101', '110', '101', '101'], X: ['101', '101', '010', '101', '101'], o: ['000', '000', '111', '101', '111'] };
/** The columns of a text: each a string of 5. */
const columns = text => [...text].flatMap((c, i) => { const g = SIGNS[c], w = g[0].length; return [...(i ? ['00000'] : []), ...Array.from({ length: w }, (_, k) => g.map(r => r[k]).join(''))]; });
export const textWidth = text => columns(text).length * PX;
/** Is there ink at (u, v): u to the right from the text's left end, v up from its foot? */
export const letters = text => { const c = columns(text); return (u, v) => { const i = Math.floor(u / PX), j = 4 - Math.floor(v / PX); return i >= 0 && i < c.length && j >= 0 && j < 5 && c[i][j] === '1'; }; };

export const every = (v, n, w = 0.25) => ((v % n) + n) % n < w;
/** A row of rivets along u where v is 0. */
export const rivets = (u, v, n = 1) => Math.abs(v) < 0.13 && every(u, n);

export const both = f => [1, -1].flatMap(f);
export const side = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];

/** A pipe through points [[x, y, z]...], r thick. */
export const pipe = (pts, r, m) => pts.slice(1).map((b, i) => {
  const a = pts[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, off = (X, Y, Z) => { const t = Math.max(0, Math.min(1, ((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / l2)); return [X - a[0] - t * d[0], Y - a[1] - t * d[1], Z - a[2] - t * d[2]]; };
  return P([0, 1, 2].map(k => Math.min(a[k], b[k]) - r).concat([0, 1, 2].map(k => Math.max(a[k], b[k]) + r)), (X, Y, Z) => { const v = off(X, Y, Z); return v[0] ** 2 + v[1] ** 2 + v[2] ** 2 <= r * r; }, m, off);
});
/** Points round a boiler (axis height bz, radius r) at x, from angle a to b (degrees from the top, + is the +y side). */
export const around = (x, bz, r, a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [x, r * Math.sin(t), bz + r * Math.cos(t)]; });

/** A dome with straight sides and a round top: middle x, half its straight length, radius, z of the shoulder and of the top. */
export function dome(x, half, r, z0, z1, z2, m) {
  const h = z2 - z1, off = (X, Y) => [X - x - Math.max(-half, Math.min(half, X - x)), Y];
  return P([x - half - r, -r, z0, x + half + r, r, z2], (X, Y, Z) => { const [a, b] = off(X, Y), k = Z > z1 ? Math.sqrt(Math.max(0, 1 - ((Z - z1) / h) ** 2)) : 1; return a * a + b * b <= (r * (0.35 + 0.65 * k)) ** 2; }, m,
    (X, Y, Z) => { const [a, b] = off(X, Y), t = Math.max(0, (Z - z1) / h); return Math.hypot(a, b) < 0.3 * r ? [0, 0, 1] : [a, b, r * t * t * 2.2]; });
}

/** A heap of coal from x0 to x1, half wide, from z0 up to about `top`: a rough heap with lumps lying on it. */
export function coalHeap(x0, x1, half, z0, top, seed = 1) {
  const rnd = i => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
  const h = (X, Y) => { const u = (X - x0) / (x1 - x0), v = Math.abs(Y) / half; return z0 + (top - z0) * (0.42 + 0.55 * Math.min(1, u * 1.6 + 0.25)) * (1 - 0.42 * v ** 2.2) * (1 - 0.35 * Math.max(0, u - 0.75) * 4) + 0.3 * Math.sin(X * 1.3 + seed) * Math.cos(Y * 1.7 - X * 0.4); };
  const lumps = Array.from({ length: Math.round((x1 - x0) * half * 2.6) }, (_, i) => { const x = x0 + 0.5 + rnd(i) * (x1 - x0 - 1), y = (rnd(i + 500) * 2 - 1) * (half - 0.5), r = 0.3 + rnd(i + 900) ** 2 * 0.65; return sph(x, y, h(x, y) + r * 0.15, r, 'coal'); });
  return [P([x0, -half, z0, x1, half, top + 0.8], (X, Y, Z) => Z < h(X, Y), 'coal'), ...lumps];
}

/** A driver or fireman from the waist up at (x, y), feet of the bust at z, looking along +x, leaning s * lean out sideways. */
export function bust(x, y, z, s = 1, { cap = 'soot', coat = 'overall' } = {}) {
  return [
    P([x - 0.75, y - 1.15, z, x + 0.75, y + 1.15, z + 2.1], (X, Y, Z) => ((X - x) / 0.75) ** 2 + ((Y - y) / (Z > z + 1.5 ? 0.95 : 1.15)) ** 2 <= 1, coat, (X, Y) => [(X - x) * 2, Y - y, 0.3]),
    box(x - 0.35, x + 0.4, y - 0.4, y + 0.4, z + 2, z + 2.4, 'skin'), sph(x + 0.1, y + s * 0.1, z + 2.95, 0.78, 'skin'),
    P([x - 0.8, y - 0.85, z + 3.2, x + 1.25, y + 0.95, z + 4], (X, Y, Z) => (Z > z + 3.42 ? Math.hypot(X - x, Y - y - s * 0.1) <= 0.86 : Math.hypot(X - x - 0.35, Y - y - s * 0.1) <= 0.85 && X > x), cap),
    ...pipe([[x + 0.1, y + s * 0.95, z + 1.6], [x + 0.9, y + s * 1.05, z + 0.95]], 0.32, coat), sph(x + 1.15, y + s * 1.1, z + 0.95, 0.3, 'skin'),
  ];
}

/**
 * A painted panel with a lined edge: at (u, v) of a side, from u0 to u1 and v0 to v1, corners rounded r: `edge` outside it, then
 * a line w wide, `base` within.
 */
export function panel(u, v, u0, u1, v0, v1, base, edge, line, w = 0.25, r = 0.8) {
  const cx = Math.max(u0 + r - u, u - u1 + r, 0), cy = Math.max(v0 + r - v, v - v1 + r, 0), d = cx > 0 && cy > 0 ? r - Math.hypot(cx, cy) : Math.min(u - u0, u1 - u, v - v0, v1 - v);
  return d < 0 ? edge : d < w ? line : base;
}
/** A round thing on end at (x, y): its radius at each height from pts [[z, r]...], straight between them; hole: hollow above this height. */
export function turned(x, y, pts, m, hole = null) {
  const R = Math.max(...pts.map(p => p[1])), z0 = pts[0][0], z1 = pts.at(-1)[0];
  const at = Z => { for (let i = 1; i < pts.length; i++) if (Z <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i], t = (Z - a) / (b - a || 1); return [p + (q - p) * t, (q - p) / (b - a || 1)]; } return [pts.at(-1)[1], 0]; };
  return P([x - R, y - R, z0, x + R, y + R, z1], (X, Y, Z) => { const d = Math.hypot(X - x, Y - y), r = at(Z)[0]; return d <= r && !(hole !== null && Z > hole && d < r - 0.4); }, m, (X, Y, Z) => { const d = Math.hypot(X - x, Y - y), [r, k] = at(Z); return Z > z1 - 0.2 && d < r - 0.2 ? [0, 0, 1] : [X - x, Y - y, -k * r]; });
}
/** A British smokebox from x0 to x1, axis bz, radius r: round above, its sides spreading to `half` at the footplate z0. */
export function flaredBox(x0, x1, bz, r, z0, half, m) {
  const w = Z => { const t = Math.max(0, 1 - (Z - z0) / (bz - 0.6 - z0)); return r * 0.98 + (half - r * 0.98) * t ** 2.4; };
  return P([x0, -half, z0, x1, half, bz + r], (X, Y, Z) => (Z >= bz ? Y * Y + (Z - bz) ** 2 <= r * r : Math.abs(Y) <= w(Z)), m, (X, Y, Z) => (X > x1 - 0.25 ? [1, 0, 0] : X < x0 + 0.25 ? [-1, 0, 0] : Z >= bz ? [0, Y, Z - bz] : Math.abs(Y) > w(Z) - 0.3 ? [0, Math.sign(Y), Math.max(0, w(Z - 0.2) - w(Z)) * 5] : [0, 0, 1]));
}
/** A smokebox door at x: a dished disc, its two strap hinges, and the crossed handles in the middle. */
export const boxDoor = (x, bz, r, S, m = 'soot', strap = 'bright', from = 0.1) => {
  const dish = d => x + 0.55 * (1 - (d / r) ** 2);
  return [P([x, -r, bz - r, x + 0.6, r, bz + r], (X, Y, Z) => { const d = Math.hypot(Y, Z - bz); return d <= r && X <= dish(d) + 0.12; }, m, (X, Y, Z) => { const d = Math.hypot(Y, Z - bz); return d > r - 0.25 ? [0.7, Y / r, (Z - bz) / r] : [1, Y * 0.12, (Z - bz) * 0.12]; }),
    ...(S > 1 ? [bz + r * 0.42, bz - r * 0.42].map(z => box(x, dish(r * 0.45) + 0.3, from, r + 0.2, z - 0.14, z + 0.14, strap)) : []), ...(S > 2 ? [box(x, x + 0.5, r, r + 0.3, bz - r * 0.6, bz + r * 0.6, strap)] : []),
    cylX(0, bz, 0.36, x + 0.4, x + 0.95, 'steel'), ...(S > 2 ? pipe([[x + 0.95, 0, bz], [x + 0.95, -0.3, bz - 1.1]], 0.15, 'steel') : [])];
};
/** Buffers at both sides of a beam at x facing dir (1 or -1): a turned housing on its flange, a big steel head. */
export const pegs = (x, dir, z, y, len, house, head = 'bright', r = 1.05) => both(s => {
  const X = (a, b) => [Math.min(x + dir * a, x + dir * b), Math.max(x + dir * a, x + dir * b)], c = (rr, a, b, m) => cylX(s * y, z, rr, ...X(a, b), m);
  return [c(1.05, 0, 0.25, house), c(0.72, 0.2, len * 0.62, house), c(0.45, len * 0.5, len - 0.2, 'iron'), c(r, len - 0.3, len, head)];
});
/** A hook with a screw coupling hanging from it, and a hose beside it. */
export const hook = (x, dir, z, S) => [box(Math.min(x, x + dir * 0.8), Math.max(x, x + dir * 0.8), -0.25, 0.25, z - 0.4, z + 0.4, 'iron'), ...pipe([[x + dir * 0.8, 0, z], [x + dir, 0, z - 0.9], [x + dir * 0.7, 0, z - 2.1]], S > 2 ? 0.18 : 0.25, 'steel'),
  ...(S > 1 ? pipe([[x + dir * 0.2, -1.2, z - 0.3], [x + dir * 0.8, -1.2, z - 0.9], [x + dir * 0.8, -1.3, z - 1.9], [x + dir * 0.3, -1.1, z - 2.4]], 0.2, 'coal') : [])];
