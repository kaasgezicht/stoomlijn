// What the five works share (PLAN §77): halls of brick or boards, round chimneys, signs, ridge vents, heaps, trestles for tubs,
// bunkers. A works is written in the frame of its site: x along the track, the track's row in front at the largest y (to the
// viewer, as are +x or -x, by its turn), z 0 the yard. S: pixels a world unit.
import { P, box, cylX, cylZ, cone, hash } from '../../../render/voxel.js';
import { roof, bricks, skin } from '../parts.js';
import { wallOf, shell, gables, bargeboard, gutter } from '../walls.js';
import { words, both, louvre } from '../../stations/base.js';
import { bar } from '../../wood/gantry.js';
import { BUNKER_Z, TUB_Z } from '../../bulk/layout.js';

export { P, box, cylX, cylZ, cone, hash, bar, both, words, louvre, bricks, skin };
/** Thin things: at least so much is needed to show at this size. */
export const thin = (S, r) => Math.max(r, S >= 4 ? 0.13 : S >= 2 ? 0.25 : 0.4);
/** Move parts by (dx, dy). */
export const shift = (parts, dx, dy) => parts.map(({ b, f, m, n }) => ({
  b: [b[0] + dx, b[1] + dy, b[2], b[3] + dx, b[4] + dy, b[5]], f: f && ((X, Y, Z) => f(X - dx, Y - dy, Z)),
  m: typeof m === 'function' ? (X, Y, Z) => m(X - dx, Y - dy, Z) : m, n: n && ((X, Y, Z, e) => n(X - dx, Y - dy, Z, e)) }));

/** An arched window of a works, with iron bars; undefined where it is not. */
export const win = (c, z0, w = 2.6, h = 6, more = {}) => ({ c, z0, w, h, arch: w * 0.42, head: 'gauged', paint: 'paintW', look: 2, ...more });
/** A hall with its ridge along x and gables at both ends. on: openings (walls.js); extra(face, u, z, d): anything else on its walls. */
export function hall(S, { x0, x1, y0, y1, H, R, kind = 'red', cover = 'slate', on = {}, extra = null, corner = 'ashlar', bands, eave = 0.9, piers = [], plinth = [1.6, 'wallB'], open = null }) {
  const yc = (y0 + y1) / 2, hw = (y1 - y0) / 2 + eave, wall = wallOf(S, { x0, x1, y0, y1, kind, on, extra, corner, plinth, home: false, bands: bands || [[H - 1.1, H - 0.6, 'wallY'], [H - 0.5, H, 'ashlar']] });
  const m = open ? (X, Y, Z) => (open(X, Y, Z) ? null : wall(X, Y, Z)) : wall;
  return [...shell({ x0, x1, y0, y1, z1: H, foot: -2 }, m), ...gables({ x0, x1, y0, y1 }, H, H + R, m, 'x'),
    ...piers.flatMap(x => both(d => [box(x - 0.6, x + 0.6, d > 0 ? y1 : y0 - 0.45, d > 0 ? y1 + 0.45 : y0, 0, H - 1.2, (X, Y, Z) => (Z < 1.6 ? 'wallB' : Z > H - 1.8 ? 'ashlar' : skin(kind, X + 0.4, Z, S)))])),
    ...roof({ axis: 'x', c: yc, hw, a: x0 - 0.7, b: x1 + 0.7, z0: H - 0.1, z1: H + R + 0.5, S, cover }),
    ...both(d => bargeboard('x', yc, hw, d > 0 ? x1 + 0.7 : x0 - 0.7, H - 0.1, H + R + 0.6, S, { plain: true, out: d })), ...both(d => gutter('x', yc + d * hw, x0 - 0.6, x1 + 0.6, H, S))];
}
/** A louvred vent along a ridge at (c, z). */
export const vent = (S, x0, x1, c, z, w = 1.4, h = 1.8) => [box(x0, x1, c - w, c + w, z - 1.6, z + h, (X, Y, Z) => (Math.abs(Y - c) > w - 0.4 && X > x0 + 0.4 && X < x1 - 0.4 ? louvre(Z, S) : 'oak')), ...roof({ axis: 'x', c, hw: w + 0.8, a: x0 - 0.6, b: x1 + 0.6, z0: z + h - 0.2, z1: z + h + 1.5, S, t: 0.4, cover: 'lead' })];

/** A tall round chimney of brick on a square base: tapering, hooped with iron, pale bands and a cap that juts out. */
export function chimney(S, x, y, r, z1, { base = 9, kind = 'red' } = {}) {
  const b = r + 1.1, R = z => r - (r * 0.32) * (z - base) / (z1 - base), hoops = [0.3, 0.52, 0.74].map(f => base + (z1 - base) * f);
  const ang = (X, Y) => Math.atan2(Y - y, X - x) * r, n = (X, Y) => [X - x, Y - y, 0];
  return [box(x - b, x + b, y - b, y + b, -2, base, (X, Y, Z) => (Z < 1.6 ? 'wallB' : Z > base - 0.5 ? 'ashlar' : Z > base - 2 && Z < base - 1.5 ? 'wallY' : Math.max(Math.abs(X - x), Math.abs(Y - y)) > b - 0.5 && Math.min(Math.abs(X - x), Math.abs(Y - y)) < b - 1.1 && Z > 2.6 && Z < base - 2.6 ? null : skin(kind, X + Y, Z, S))),
    box(x - b + 0.45, x + b - 0.45, y - b + 0.45, y + b - 0.45, -2, base - 0.5, (X, Y, Z) => skin(kind === 'red' ? 'dark' : kind, X + Y, Z, S)),
    P([x - r, y - r, base, x + r, y + r, z1], (X, Y, Z) => Math.hypot(X - x, Y - y) <= R(Z), (X, Y, Z) => (Z > z1 - 5 && Z < z1 - 4 ? 'wallY' : hoops.some(h => Math.abs(Z - h) < (S >= 4 ? 0.2 : 0.3)) ? 'castI' : skin(kind, ang(X, Y), Z, S)), n),
    ...[[z1 - 3.2, z1 - 2.5, 0.35], [z1 - 2.5, z1 - 1.2, 0.8], [z1 - 1.2, z1 - 0.5, 0.45]].map(([a, c, o], k) => cylZ(x, y, R(z1) + o, a, c, k === 1 ? 'wallY' : 'ashlar')), cylZ(x, y, R(z1) + 0.1, z1 - 0.5, z1 + 0.6, 'wallB'), cylZ(x, y, R(z1) - 0.5, z1 + 0.1, z1 + 0.62, 'soot'),
    ...(S >= 4 ? [box(x + r * 0.72, x + r * 0.9, y - 0.1, y + 0.1, base, z1 - 3, 'castI')] : [])];
}
/** A painted board with a name on a wall that faces +y (its face at y), or straight on the wall (bg null). px: size of a letter's stroke. */
export function sign(S, text, x, y, z, px = 0.25, { bg = 'paintB', fg = 'paintW', rim = fg } = {}) {
  const hw = (text.length * 4 + 1) * px / 2 + (bg ? 0.4 : 0), hh = 3.5 * px + (bg ? 0.25 : 0), say = words(S, text, px), e = S >= 4 ? 0.25 : 0.5;
  return box(x - hw, x + hw, y, y + (bg ? 0.4 : 0.26), z - hh, z + hh, (X, Y, Z) => (say(X - x, Z - z) ? fg : bg && S >= 2 && Math.min(hw - Math.abs(X - x), hh - Math.abs(Z - z)) < e ? rim : bg));
}
/** Loose stuff in a heap: lumps, some darker, some paler. */
export function heap(S, x, y, r, h, m, dark = m, seed = 0) {
  const l = S >= 4 ? 0.75 : 1; return P([x - r, y - r, -1, x + r, y + r, h + 0.8], (X, Y, Z) => { const a = Math.atan2(Y - y, X - x), d = Math.hypot(X - x, Y - y) / (r * (0.93 + 0.07 * Math.sin(a * 3 + seed))); return Z <= h * (1 - d ** 1.15) + 0.55 * (hash(Math.floor(X / l) + seed, Math.floor(Y / l)) - 0.4); },
    (X, Y, Z) => (hash(Math.floor(X / l) + 3, Math.floor(Y / l) * 5 + Math.floor(Z / l)) < 0.3 ? dark : m));
}
/** Planks and squared timber: a stack along x with laths between its layers, the ends sawn clean. */
export function planks(S, x0, x1, y0, y1, h, m = 'cut') {
  const l = S >= 4 ? 0.75 : 1; return box(x0, x1, y0, y1, 0, h, (X, Y, Z) => { const k = Math.floor(Z / l), gap = Z - k * l < (S >= 4 ? 0.25 : 0.5) && S >= 2; if (gap) return ((X - x0) % 4) < 0.5 ? 'oak' : Math.min(y1 - Y, x1 - X, X - x0) < 0.4 ? null : 'soot'; return S >= 4 && (((Y + 40) % 1) < 0.13 || hash(k, Math.floor(Y) + 3) < 0.25) ? `${m}D` : m; });
}
/** Barrels, tools and an oil lamp are what makes a yard look used. */
export const barrel = (S, x, y, h = 2.3) => [cylZ(x, y, 0.85, -1, h, 'oak'), ...(S >= 2 ? [cylZ(x, y, 0.93, 0.5, 0.75, 'castI'), cylZ(x, y, 0.93, 1.6, 1.85, 'castI')] : [])];
/** A lamp on a bracket from a wall that faces +y. */
export const wallLamp = (S, x, y, z) => (S < 2 ? [box(x - 0.5, x + 0.5, y, y + 1, z - 0.5, z + 0.5, 'lamp')] : [box(x - 0.13, x + 0.13, y, y + 1.4, z + 0.9, z + 1.15, 'castI'), box(x - 0.45, x + 0.45, y + 0.8, y + 1.7, z - 0.4, z + 0.7, 'lamp'), box(x - 0.55, x + 0.55, y + 0.7, y + 1.8, z + 0.6, z + 0.9, 'castI')]);
/** A big wheel with spokes, flat against a wall that faces +y: its axle at (x, z). */
export const flywheel = (S, x, y, z, r, { m = 'paintM', spokes = 6, w = 0.5 } = {}) => [P([x - r, y, z - r, x + r, y + w, z + r], (X, Y, Z) => { const d = Math.hypot(X - x, Z - z), a = Math.atan2(Z - z, X - x); return d < r && (d > r - (S >= 4 ? 0.55 : 0.8) || d < 0.6 || Math.abs((((a + 7) / (2 * Math.PI) * spokes) % 1) - 0.5) * d * 2 * Math.PI / spokes < (S >= 4 ? 0.17 : 0.3)); }, m, () => [0, 1, 0]), box(x - 0.3, x + 0.3, y, y + w + 0.3, z - 0.3, z + 0.3, 'castI')];

/** A trestle along x at y for the tubs, from (x0, z0) to (x1, z1): bents with braces, planks, rails, a handrail on the far side. */
export function tubway(S, x0, z0, x1, z1, y, m = 'timberL') {
  const zAt = x => z0 + (z1 - z0) * (x - x0) / (x1 - x0), out = [], k = (z1 - z0) / (x1 - x0), n = () => [-k, 0, 1];
  const deck = (a, b, h0, h1, mat, up) => out.push(P([x0, y + a, Math.min(z0, z1) + h0, x1, y + b, Math.max(z0, z1) + h1], (X, Y, Z) => { const d = Z - zAt(X); return d >= h0 && d <= h1; }, mat, up));
  deck(-2.8, 2.8, -0.6, 0, X => (S >= 2 && ((X + 90) % 1) < (S >= 4 ? 0.25 : 0.5) ? 'timberD' : m), n); for (const s of [-2.2, 1.6]) deck(s, s + 0.6, -1.7, -0.6, 'timberD'); for (const s of [-1.8, 1.45]) deck(s, s + 0.35, 0, S >= 4 ? 0.35 : 0.6, 'castI');
  const t = S < 2 ? 0.3 : thin(S, 0.13), h = -2.9 - t; deck(h - t, h + t, 2.6, 2.6 + 2 * t, m); for (let x = x0 + 1; x < x1; x += S < 2 ? 9 : 4.5) out.push(box(x - t, x + t, y + h - t, y + h + t, zAt(x) - 1, zAt(x) + 2.7, m));
  let last = null; for (let x = x0 + 4; x < x1 - 1; x += 9) {
    const t = zAt(x) - 1.6; if (t < 2) continue; const w = q => 1.9 + 2.2 * (1 - q / t);
    for (const s of [-1, 1]) out.push(bar([x, y + s * 1.9, t], [x, y + s * 4.1, -0.5], 0.55, m), box(x - 0.9, x + 0.9, y + s * 4.1 - 0.9, y + s * 4.1 + 0.9, -1, 0.8, 'ashlar'));
    out.push(box(x - 0.5, x + 0.5, y - 2.9, y + 2.9, t - 0.9, t, 'timberD'));
    if (t > 9) { const q = t * 0.5; out.push(box(x - 0.4, x + 0.4, y - w(q) - 0.5, y + w(q) + 0.5, q - 0.4, q + 0.4, 'timberD'), bar([x + 0.4, y - w(q), q], [x + 0.4, y + w(1), 1], thin(S, 0.25), 'timberD'), bar([x + 0.4, y + w(q), q], [x + 0.4, y - w(t - 1), t - 1], thin(S, 0.25), 'timberD')); }
    if (last && last[1] > 12) for (const s of [1]) out.push(bar([last[0], y + s * 3.2, last[1] * 0.42], [x, y + s * 2.2, t - 1], thin(S, 0.25), 'timberD'));
    last = [x, t];
  }
  return out;
}
/** The loading bunker on its legs: boards between posts with iron straps, heaped full; a name on the side to the track. */
export function bunker(S, { x0, x1, y0, y1 }, { m = 'plank', fill = 'coal', name, post = 'timberL', fg = 'paintW' }) {
  const z0 = BUNKER_Z, z1 = TUB_Z - 1, posts = [0, 1 / 3, 2 / 3, 1].map(f => x0 + 0.6 + (x1 - x0 - 1.2) * f), out = [], xc = (x0 + x1) / 2, say = words(Math.max(S, 2), name, 1);
  const wall = (X, Y, Z) => { const e = Math.min(X - x0, x1 - X, Y - y0, y1 - Y); if (e > 1 && Z > z0 + 1) return Z < z1 - 3.4 + 2.4 * Math.exp(-(((X - x0 - 8) / 9) ** 2)) + (hash(Math.floor(X), Math.floor(Y)) - 0.5) * 0.9 ? fill : null; if (y1 - Y < 0.5 && say(X - xc, Z - (z1 - 5.6))) return fg; return S >= 2 && ((Z + 40) % 1.5) < (S >= 4 ? 0.25 : 0.5) ? `${m}D` : m; };
  out.push(box(x0, x1, y0, y1, z0, z1, wall), box(x0 - 0.5, x1 + 0.5, y0 - 0.5, y1 + 0.5, z0 - 1.2, z0, 'timberD'), box(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, z1 - 0.7, z1 + 0.3, (X, Y) => (Math.min(X - x0, x1 - X, Y - y0, y1 - Y) < 1 ? post : null)));
  const ys = [y0 + 0.6, (y0 + y1) / 2, y1 - 0.6];
  for (const x of posts) for (const s of [0, 1]) out.push(box(x - 0.6, x + 0.6, s ? y1 : y0 - 0.5, s ? y1 + 0.5 : y0, z0, x > xc - 8.6 && x < xc + 8.6 && s ? z1 - 9 : z1, post));
  for (const y of ys) for (const s of [0, 1]) out.push(box(s ? x1 : x0 - 0.5, s ? x1 + 0.5 : x0, y - 0.6, y + 0.6, z0, z1, post));
  if (S >= 2) for (const z of [z0 + 3, z1 - 1.6]) out.push(box(x0 - 0.65, x1 + 0.65, y0 - 0.65, y1 + 0.65, z - 0.25, z + 0.25, (X, Y) => (Math.min(X - x0, x1 - X, Y - y0, y1 - Y) < 0 ? 'castI' : null)));
  out.push(...wallLamp(S, x0 + 0.6, y1 + 0.5, z1 - 2.6), ...wallLamp(S, x1 - 0.6, y1 + 0.5, z1 - 2.6), ...wallLamp(S, (posts[1] + posts[2]) / 2, y1 + 0.5, z0 + 1.6));
  for (const x of posts) for (const y of ys) out.push(box(x - 0.75, x + 0.75, y - 0.75, y + 0.75, 0, z0 - 1.2, post), box(x - 1.1, x + 1.1, y - 1.1, y + 1.1, -1, 0.9, 'ashlar'));
  for (const y of [ys[2]]) for (let k = 0; k < 3; k++) out.push(bar([posts[k], y, 1.4], [posts[k + 1], y, z0 - 2], thin(S, 0.3), 'timberD'), bar([posts[k + 1], y, 1.4], [posts[k], y, z0 - 2], thin(S, 0.3), 'timberD'));
  for (const x of [posts[0], posts[3]]) for (const k of [0, 1]) out.push(bar([x, ys[k], 1.4], [x, ys[k + 1], z0 - 2], thin(S, 0.3), 'timberD'));
  return out;
}
