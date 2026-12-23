// Loading and unloading coal and iron in the detailed style (PLAN §25, §78): the gallery with its belt, the chute carriage with its
// jib and three nested tubes, the feeder from the bunker, the unloading pit, the doors of a hopper over it. x along the track, y across
// (0 = its middle, the camera at +y, the yard at -y), z from the track's height. Places: layout.js. S: pixels a unit.
import { P, box, cylX, cylZ, hash } from '../../render/voxel.js';
import { bar, post } from '../wood/gantry.js';
import { boards } from '../sites/parts.js';
import { words } from '../stations/base.js';
import { GALLERY as G } from './layout.js';

const two = f => [-1, 1].flatMap(f), thin = (S, r) => Math.max(r, S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4), every = (v, n, w) => ((v % n) + n) % n < w, X0 = -18, X1 = 18;
const lumps = (S, m, dark) => (X, Y, Z) => (S >= 2 && hash(Math.floor(X * 1.33) + 3, Math.floor(Y * 1.33) * 5 + Math.floor(Z * 1.33)) < 0.3 ? dark : m);

/** One tile of the gallery: a bent of leaning posts on stone, long beams, planks, a belt in its trough heaped with coal or ore, rails for the carriage, a handrail. */
export function gallery(S, m) {
  const y = G.y, z = G.floor, out = [], t = thin(S, 0.16), dark = m === 'ore' ? 'oreV' : 'coal', L = [-16, 0, 16];
  for (const x of L) {
    for (const s of [-1, 1]) out.push(post([x, y + s * 3.6, z - 3], [x, y + s * 5.6, 0], 0.7, 'timberL'), box(x - 1.2, x + 1.2, y + s * 5.6 - 1.2, y + s * 5.6 + 1.2, -1, 1, 'ashlar'));
    for (const [h, w] of [[10, 5.4], [20, 4.6]]) out.push(box(x - 0.5, x + 0.5, y - w, y + w, h - 0.5, h + 0.5, 'timberD'));
    for (const [a, b] of [[1.4, 9.4], [10.6, 19.4], [20.6, 26.6]]) for (const s of [-1, 1]) out.push(bar([x, y + s * (5.6 - a * 0.07), a], [x, y - s * (5.6 - b * 0.07), b], thin(S, 0.28), 'timberD'));
    out.push(box(x - 0.7, x + 0.7, y - 5, y + 5, z - 3.6, z - 2.5, 'timberL'));
    for (const s of [-1, 1]) for (const d of [-1, 1]) out.push(bar([x, y + s * 4.2, z - 8], [x + d * 5, y + s * 4.2, z - 2.8], thin(S, 0.32), 'timberD'));
  }
  for (const s of [-1, 1]) out.push(box(X0, X1, y + s * 4.2 - 0.45, y + s * 4.2 + 0.45, z - 2.6, z - 0.8, (X, Y, Z) => (S >= 4 && every(X - 4, 8, 0.4) ? 'castI' : 'timberL')), box(X0, X1, y + s * 3.6 - 0.25, y + s * 3.6 + 0.25, z, z + (S >= 4 ? 0.4 : 0.6), 'bright'));
  out.push(box(X0, X1, y - 5, y + 5, z - 0.8, z, X => (S >= 2 && every(X, 1, S >= 4 ? 0.25 : 0.5) ? 'timberD' : hash(Math.floor(X + 40), 3) < 0.2 ? 'timberD' : 'timberL')));
  for (const s of [-1, 1]) out.push(box(X0, X1, y + s * 2.2 - 0.25, y + s * 2.2 + 0.25, z, z + 1.7, (X, Y, Z) => (S >= 4 && every(X, 2, 0.25) ? 'castI' : 'oxide')));
  out.push(P([X0, y - 2, z, X1, y + 2, z + 3.2], (X, Y, Z) => Z - z < 1 + 1.3 * (1 - ((Y - y) / 2) ** 2) + 0.7 * (hash(Math.floor((X + 16) % 16 * 1.33) + 70, Math.floor(Y * 1.33)) - 0.4), lumps(S, m, dark)));
  // the rail at the far side, low lamps on its posts
  for (let x = -16; x <= 16; x += 4) out.push(box(x - t, x + t, y - 4.8 - t, y - 4.8 + t, z, z + 3.6, 'timberL')); for (const h of S >= 2 ? [1.9, 3.5] : [3.4]) out.push(box(X0, X1, y - 4.8 - t, y - 4.8 + t, z + h - t, z + h + t, 'timberL'));
  return out;
}

/** The chute carriage: a portal of plates over the belt on four wheels, the hut with the winch, a lattice jib with the trough down to the head over the track. */
export function carriage(S) {
  const y = G.y, z = G.floor, M = 'paintM', out = [], t = thin(S, 0.16), e = S >= 4 ? 0.25 : 0.5;
  for (const x of [-4, 4]) for (const s of [-1, 1]) {
    out.push(box(x - 0.5, x + 0.5, y + s * 3.6 - 0.5, y + s * 3.6 + 0.5, z + 1, z + 8, (X, Y, Z) => (S >= 4 && every(Z, 1, 0.25) && Math.abs(X - x) < 0.14 ? 'rivet' : M)), cylX(y + s * 3.6, z + 1.2, 1, x - 0.6, x + 0.6, 'castI'), ...(S >= 2 ? [cylX(y + s * 3.6, z + 1.2, 0.35, x - 0.8, x + 0.8, 'brass')] : []));
    out.push(bar([x, y + s * 3.6, z + 5], [x - Math.sign(x) * 2.6, y + s * 3.6, z + 8], thin(S, 0.3), M));
  }
  for (const s of [-1, 1]) out.push(box(-5, 5, y + s * 3.6 - 0.55, y + s * 3.6 + 0.55, z + 1.6, z + 2.4, M));
  out.push(box(-5, 5, y - 4.4, y + 4.4, z + 8, z + 9, (X, Y, Z) => (S >= 2 && (Z > z + 8.7 || Z < z + 8.3) ? 'paintM' : S >= 4 && every(X + Y, 1, 0.25) ? 'rivet' : M)));
  // the winch man's hut: boards, windows to the track, a slate-grey roof with a finial
  const hy = y - 1.6, a = 3, b = 2.3, h0 = z + 9, H = 5.4; out.push(box(-a, a, hy - b, hy + b, h0, h0 + H, (X, Y, Z) => {
    const side = a - Math.abs(X) < b - Math.abs(Y - hy), u = side ? Y - hy : X, l = side ? b : a, v = Z - h0; if (Math.min(a - Math.abs(X), b - Math.abs(Y - hy)) > 0.6) return null;
    if (v > 2.1 && v < 4.6 && Math.abs(u) < l - 0.55) return S >= 2 && (Math.abs(u) < 0.14 || (S >= 4 && Math.abs(v - 3.4) < 0.14)) ? 'paintW' : 'glass'; if (v > 1.8 && v < 4.9 && Math.abs(u) < l - 0.25) return 'paintW'; return S >= 4 && every(u, 0.75, 0.25) ? 'paintGd' : 'paintG'; }),
  P([-a - 0.6, hy - b - 0.6, h0 + H, a + 0.6, hy + b + 0.6, h0 + H + 2.4], (X, Y, Z) => Z - h0 - H < 2.3 * (1 - Math.abs(Y - hy) / (b + 0.7)) + 0.35, (X, Y, Z) => (S >= 4 && every(Y - hy, 0.75, 0.2) ? 'slateVd' : Math.abs(Y - hy) < 0.4 ? 'crest' : 'slateV'), (X, Y) => [0, (Y - hy) * 9, 7]), cylZ(-1.8, hy, 0.4, h0 + H, h0 + H + 3.6, 'castI'));
  // the jib: two trusses falling to the track, the trough of sheet iron with coal between them, stays over a mast
  const y0 = y + 2, y1 = 1.8, zA = Y => z + 5.6 - 2.2 * (Y - y0) / (y1 - y0); for (const s of [-1, 1]) {
    out.push(P([s * 2.5 - 0.3, y0, z + 1.6, s * 2.5 + 0.3, y1, z + 8], (X, Y, Z) => { const v = Z - zA(Y), d = 2.1; if (v < -0.2 || v > d) return false; if (v < 0.35 || v > d - 0.45) return true; const u = ((Y - y0) % 2.6) / 2.6, q = (v - 0.3) / (d - 0.7), w = S >= 4 ? 0.09 : 0.16; return Math.abs(u - q) < w || Math.abs(1 - u - q) < w; }, M, () => [s, 0, 0]));
    out.push(bar([s * 2.5, y1 - 1, z + 5.4], [s * 1.6, y + 3.4, z + 14.4], t, 'castI'), bar([s * 1.6, y + 3.4, z + 14.4], [s * 2.6, y - 4, z + 9.2], t, 'castI'), bar([s * 2.6, y + 3.6, z + 9], [s * 1.6, y + 3.4, z + 14.6], thin(S, 0.35), M));
  }
  out.push(box(-1.9, 1.9, y + 3, y + 3.8, z + 14, z + 14.8, M), cylX(y + 3.4, z + 14.4, 0.8, -0.5, 0.5, 'castI'));
  out.push(P([-2.2, y0 - 2, z, 2.2, y1, z + 8], (X, Y, Z) => { const v = Z - zA(Math.max(Y, y0 - 2)); return v > -0.5 && v < (Math.abs(X) > 1.8 ? 1.4 : 0); }, (X, Y, Z) => (Math.abs(X) > 1.8 ? 'steelg' : 'steelgD'), (X, Y) => (Math.abs(X) > 1.8 ? [Math.sign(X), 0, 0.3] : [0, 0.2, 1])));
  // the head: a funnel of plates with a rim, a lamp under it
  out.push(P([-3, -3, G.spoutTop - 1.2, 3, 3, z + 6.2], (X, Y, Z) => { const r = 2.3 + 0.7 * Math.min(1, Math.max(0, (Z - G.spoutTop + 0.4) / 2.4)), q = Math.max(Math.abs(X), Math.abs(Y)); return q < r && (Z < z + 5 || q > r - e * 1.4); }, (X, Y, Z) => (Z > z + 5.7 ? 'castI' : S >= 4 && every(X + Y, 1.25, 0.25) && Math.abs(Z - z - 5) < 0.14 ? 'rivet' : M), (X, Y) => (Math.abs(X) > Math.abs(Y) ? [Math.sign(X), 0, -0.2] : [0, Math.sign(Y), -0.2])), box(-1.9, 1.9, -1.9, 1.9, G.spoutTop + 2, G.spoutTop + 3.2, 'coal'));
  for (const s of [-1, 1]) out.push(box(s * 3.4 - 0.4, s * 3.4 + 0.4, -0.4, 0.4, G.spoutTop + 0.4, G.spoutTop + 1.6, 'lamp'), box(s * 3.4 - 0.55, s * 3.4 + 0.55, -0.55, 0.55, G.spoutTop + 1.5, G.spoutTop + 2, 'castI'));
  return out;
}

/** The three nested tubes under the head: k 0 (fixed, widest) .. 2 (lowest, with a lip and chains). Origin: the mouth of the head. */
export const TUBE_LEN = 5;
export function tube(S, k) {
  const r = 2.3 - k * 0.45, w = S >= 4 ? 0.35 : 0.6, L = TUBE_LEN; return [P([-r - 0.5, -r - 0.5, -L, r + 0.5, r + 0.5, 0], (X, Y, Z) => { const d = Math.hypot(X, Y), R = r + (k === 2 && Z < 1.2 - L ? (1.2 - L - Z) * 0.35 : 0) + (Z > -0.5 || (Z < 0.5 - L && k < 2) ? 0.25 : 0); return d < R && d > R - w - 0.3; },
    (X, Y, Z) => (Z > -0.5 || Z < 0.5 - L ? 'castI' : S >= 4 && Math.abs(Math.atan2(Y, X) - 0.8) < 0.08 ? 'steelgD' : 'lead'), (X, Y, Z) => (Math.hypot(X, Y) < r - w ? [-X, -Y, 0] : [X, Y, 0])), ...(k === 2 && S >= 2 ? two(s => [box(s * (r + 0.45) - 0.14, s * (r + 0.45) + 0.14, -0.14, 0.14, 0.6 - L, 0, 'castI')]) : [])];
}

/** The covered way from the bunker to the gallery's belt: boards and small windows under a ribbed roof on a braced trestle. y = 0 at the gallery's middle. */
export function feeder(S) {
  const z = G.floor + 1, h = 5, out = [], y0 = -14, y1 = 1, a = 3;
  out.push(box(-a, a, y0, y1, z, z + h, (X, Y, Z) => { const v = Z - z, u = Y + 6.5, side = a - Math.abs(X) < 0.6; if (side && v > 1.9 && v < 3.9 && every(u + 1, 4.6, 2)) return S >= 4 && Math.abs(v - 2.9) < 0.14 ? 'paintW' : 'glass'; if (side && v > 1.6 && v < 4.2 && every(u + 1.3, 4.6, 2.6)) return 'paintW'; return boards(side ? Y : X, S, 'wboard', 1); }),
    P([-a - 0.7, y0 - 0.5, z + h - 0.2, a + 0.7, y1 + 0.8, z + h + 1.8], (X, Y, Z) => { const t = z + h + 1.5 - (Math.abs(X) / (a + 0.7)) ** 2 * 1.5; return Z < t + 0.1 && Z > t - 0.6; }, (X, Y) => (S >= 2 && every(Y, 1, S >= 4 ? 0.3 : 0.5) ? 'leadL' : 'lead'), X => [X * 0.5, 0, 2.4]), box(-a - 0.3, a + 0.3, y0, y1, z - 0.8, z, 'timberD'));
  for (const y of [-8]) { for (const s of [-1, 1]) out.push(post([s * 2.2, y, z - 0.8], [s * 3.6, y, 0], 0.65, 'timberL'), box(s * 3.6 - 1.1, s * 3.6 + 1.1, y - 1.1, y + 1.1, -1, 1, 'ashlar')); for (const q of [10, 20]) out.push(box(-3.1, 3.1, y - 0.45, y + 0.45, q - 0.45, q + 0.45, 'timberD')); for (const [p, q] of [[1.4, 9.6], [10.4, 19.6], [20.4, 29.6]]) for (const s of [-1, 1]) out.push(bar([s * 3.3, y, p], [-s * 2.7, y, q], thin(S, 0.28), 'timberD')); }
  return out;
}

/** The unloading pit, one tile: gratings of flat bars between and beside the rails over the dark, a kerb of dressed stone with a yellow line. */
export function pit(S) {
  const grate = (y0, y1) => box(X0, X1, y0, y1, -0.4, 0.8, (X, Y, Z) => { const n = S >= 4 ? 1 : 2, bar1 = every(X, n, n * 0.5), rim = Math.min(Y - y0, y1 - Y) < (S >= 4 ? 0.25 : 0.5); return rim ? 'castI' : bar1 ? (Z > 0.3 ? 'steelg' : 'castI') : S >= 4 && every(Y, 1.5, 0.25) && Z < 0.6 ? 'castI' : Z > 0.1 ? null : 'soot'; });
  return [grate(-2.2, 2.2), grate(-6.4, -3.9), grate(3.9, 6.4), ...two(s => [box(X0, X1, s * 7 - 0.7, s * 7 + 0.7, -0.6, 1.3, (X, Y, Z) => (S >= 4 && every(X, 4, 0.25) ? 'ashlarD' : Z > 1 && S >= 2 && Math.abs(Math.abs(Y) - 6.6) < 0.3 ? 'crane' : 'ashlar'))])];
}

const DOORS = 8;
/** The side doors of a hopper over the pit, hinged at the top, on the camera's side; ph 0 (just ajar) .. 7/8 (wide open). */
export function doors(S, ph = 0) {
  const a = 0.25 + Math.min(1, ph * DOORS / (DOORS - 1)) * 0.85, dy = Math.sin(a), dz = Math.cos(a), y0 = 4.9, z0 = 7.4, len = 3.8, th = S >= 4 ? 0.25 : 0.5;
  const flap = (x0, x1) => P([x0, y0 - 0.8, z0 - len - 1, x1, y0 + len + 1, z0 + 1], (X, Y, Z) => { const u = (Y - y0) * dy - (Z - z0) * dz, v = (Y - y0) * dz + (Z - z0) * dy, rib = Math.abs(X - x0) < 0.4 || Math.abs(X - x1) < 0.4 || u > len - 0.5 || u < 0.5; return u >= 0 && u <= len && v > -th && v < (rib && S >= 2 ? th + 0.25 : th); },
    (X, Y, Z) => { const u = (Y - y0) * dy - (Z - z0) * dz, e = Math.min(X - x0, x1 - X); return e < 0.4 || u > len - 0.5 ? 'steelgD' : S >= 4 && every(u, 0.9, 0.25) && Math.abs(e - 0.8) < 0.14 ? 'steelgD' : 'oxide'; }, (X, Y, Z) => ((Y - y0) * dz + (Z - z0) * dy > 0 ? [0, dz, dy] : [0, -dz, -dy]));
  return [flap(-5, -0.4), flap(0.4, 5), cylX(y0, z0, S >= 4 ? 0.4 : 0.6, -5.4, 5.4, 'castI')];
}
