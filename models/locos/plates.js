// Things several detailed engines share (PLAN §70): letters on plates and sides, rivets, pipes that follow the boiler, domes.
// Sizes in world units; one letter pixel is a quarter unit, one pixel at 4x zoom.
import { P, sph, box } from '../../render/voxel.js';

const PX = 0.25;
// letters 5 high, as rows of bits; numbers in the narrow shape of German number plates
const SIGNS = { 0: ['111', '101', '101', '101', '111'], 1: ['01', '11', '01', '01', '01'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], ' ': ['0', '0', '0', '0', '0'] };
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
