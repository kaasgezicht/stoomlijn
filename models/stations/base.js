// What the station parts share (PLAN §76). A building is written with its front to +x, like the houses (models/sites/walls.js),
// and turned so that this front looks to -y, where the platform is. Where a part goes on in the next tile it is drawn on to
// OVER and cut off at the tile's edge by render/detail.js (`clip`), so that no seam shows. S: pixels a world unit.
import { P, box, cylZ, hash } from '../../render/voxel.js';
import { bricks } from '../sites/parts.js';
import { letters } from '../locos/plates.js';

export const FLOOR = 3.4;                     // the platform over the rail
export const OVER = 10;                       // so far into the next tile
export const both = f => [-1, 1].flatMap(f);

/** Turn parts a quarter: what faced +x faces -y, what ran along +y runs along +x. */
export const front = parts => parts.map(({ b, f, m, n }) => ({
  b: [b[1], -b[3], b[2], b[4], -b[0], b[5]], f: f && ((X, Y, Z) => f(-Y, X, Z)), m: typeof m === 'function' ? (X, Y, Z) => m(-Y, X, Z) : m,
  n: n && ((X, Y, Z, e) => { const v = n(-Y, X, Z, e); return [v[1], -v[0], v[2]]; }) }));
/** Turn parts half round. */
export const about = parts => parts.map(({ b, f, m, n }) => ({
  b: [-b[3], -b[4], b[2], -b[0], -b[1], b[5]], f: f && ((X, Y, Z) => f(-X, -Y, Z)), m: typeof m === 'function' ? (X, Y, Z) => m(-X, -Y, Z) : m,
  n: n && ((X, Y, Z, e) => { const v = n(-X, -Y, Z, e); return [-v[0], -v[1], v[2]]; }) }));

/** Flagstones, some darker. */
export const flags = (X, Y, S) => {
  const r = Math.floor((Y + 40) / 1.75), u = X + 40 + (r & 1) * 1.1 + hash(r, 4), l = u % 2.25;
  if (S >= 4 && (l < 0.25 || ((Y + 40) % 1.75) < 0.25)) return 'flagVd';
  return S >= 2 && hash(Math.floor(u / 2.25), r + 9) < 0.14 ? 'flagVd' : 'flagV';
};
/** The dial of a clock at (u, z) from its middle, or undefined outside radius r; lit after dark. */
export function dial(u, z, r, S, rim = 'castI', face = 'dialV') {
  const d = Math.hypot(u, z), t = S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4; if (d > r) return undefined;
  if (d > r - (S >= 4 ? 0.28 : 0.5)) return rim;
  if ((Math.abs(u) < t && z > -t && z < r * 0.66) || (Math.abs(z) < t && u > -t && u < r * 0.5)) return 'castI';
  return S >= 4 && d > r * 0.64 && Math.abs(((Math.atan2(z, u) / Math.PI * 6 + 12.5) % 1) - 0.5) < 0.17 ? 'castI' : face;
}
/** A board of cut teeth hanging from z over v: is there wood v below its top? */
export const tooth = (u, v, S, deep = 1.2) => { const p = ((u + 60) % 0.8) / 0.8; return v < deep - 0.45 + (S >= 4 ? 0.5 * (1 - Math.abs(p - 0.5) * 2) : 0.3); };
/** A bracket of cast iron in the plane of u: from the post out by l, down by h; a ring in its corner. */
export function bracket(S, axis, u, c, z, l, dir = 1, m = 'paintG', h = l) {
  const w = S >= 4 ? 0.13 : 0.25, b = axis === 'x' ? [dir > 0 ? u : u - l, c - w, z - h, dir > 0 ? u + l : u, c + w, z] : [c - w, dir > 0 ? u : u - l, z - h, c + w, dir > 0 ? u + l : u, z];
  return P(b, (X, Y, Z) => { const a = Math.abs((axis === 'x' ? X : Y) - u) / l, v = (z - Z) / h, e = Math.hypot(a - 1, v - 1); return (e > 0.88 && e < (S >= 4 ? 1.05 : 1.15)) || (S >= 4 && Math.abs(Math.hypot(a - 0.29, v - 0.29) - 0.2) < 0.06); }, m, () => (axis === 'x' ? [0, 1, 0] : [1, 0, 0]));
}
/** An iron column with a foot, a collar and a capital. */
export const column = (S, x, y, z0, z1, m = 'paintG', r = S >= 4 ? 0.3 : 0.4) => [cylZ(x, y, r, z0, z1, m), ...(S >= 2 ? [cylZ(x, y, r + 0.3, z0, z0 + 1, m), cylZ(x, y, r + 0.25, z1 - 0.6, z1, m)] : []), ...(S >= 4 ? [cylZ(x, y, r + 0.15, z0 + 1, z0 + 1.25, 'brass'), cylZ(x, y, r + 0.15, z1 - 3, z1 - 2.75, 'brass')] : [])];
/** Brickwork of a platform's edge: blue bricks at its foot, a string of dark ones. */
export const edging = (u, z, S) => (z < 0.2 ? 'wallB' : S >= 4 && z > 2.3 && z < 2.55 ? 'wallRd' : bricks(u, z, S));
/** Words on a board: (u to the reader's right, v up) from its middle; without room for letters a broken line of paint. */
export function words(S, text, px = 0.25) {
  const w = (text.length * 4 - 1) * px, k = 0.25 / px;
  if (S * px < 1) return (u, v) => Math.abs(v) < (S < 2 ? 0.5 : 0.4) && Math.abs(u) < w / 2 && text[Math.floor((u + w / 2) / (4 * px))] !== ' ';
  const f = letters(text); return (u, v) => f((u + w / 2) * k, (v + 2.5 * px) * k);
}
/** Louvres in a wall: slats with dark between. */
export const louvre = (z, S, m = 'oak') => (S >= 2 && ((z + 40) % (S >= 4 ? 0.75 : 1)) < (S >= 4 ? 0.3 : 0.5) ? 'soot' : m);
export const slab = (x0, x1, y0, y1, z0, z1, m) => box(x0, x1, y0, y1, z0, z1, m);
