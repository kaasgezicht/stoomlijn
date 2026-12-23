// Platforms and what stands on them (PLAN §76). One tile along x; the track of a side platform lies at y 0, its edge at 4.4,
// its back at 8. Origin of platforms, islands and roofs: the tile's middle at rail height; of furniture: at the floor, facing
// the track (-y), its back near y 7.8.
import { P, box, cylZ, sph, hash3 } from '../../render/voxel.js';
import { FLOOR as F, OVER, both, flags, tooth, bracket, column, edging, words, dial } from './base.js';
import { gasLamp } from '../sites/garden.js';

export const FLOOR = F;
const coping = (X, S) => (S >= 4 && ((X + 40) % 2.5) < 0.25 ? 'ashlarD' : 'ashlar');
/** A platform along one side: brick edge, stone coping over it, flags. */
export const platform = S => [
  box(-OVER, OVER, 4.75, 8, -1.5, F, (X, Y, Z) => (Z > F - 0.4 ? flags(X, Y, S) : edging(X, Z, S))),
  box(-OVER, OVER, 4.2, 5.5, S < 2 ? F - 1 : F - 0.55, F, X => coping(X, S))];
/** An island between two tracks: its edges are the platforms of the lanes beside it. */
export const island = S => [box(-OVER, OVER, -8, 8, -1.5, F, (X, Y, Z) => (Z > F - 0.4 ? flags(X, Y, S) : edging(X, Z, S)))];
/** The wall that closes a platform's end, at +x or (dir -1) at -x. */
export const cap = (S, dir, y0 = 4.4) => [box(dir > 0 ? 7.9 : -8.4, dir > 0 ? 8.4 : -7.9, y0, 8, -1.5, F, (X, Y, Z) => (Z > F - 0.5 ? 'ashlar' : edging(Y, Z, S)))];

const Z0 = 12.9, W = 4, RISE = 1.35;                      // the roofs: their gutter's height, the width and rise of a ridge
const saw = u => RISE * (1 - Math.abs((((u + 40) / W) % 1) - 0.5) * 2);
/** Ridges and furrows of glass between iron gutters from y0 to y1, over u from a to b along x. */
export function glazing(S, a, b, y0, y1, z = Z0) {
  return [P([a, y0, z, b, y1, z + RISE + 0.4], (X, Y, Z) => { const t = z + 0.35 + saw(X); return Z <= t && Z > t - 0.45; },
    (X, Y) => { const s = saw(X); return s < (S >= 4 ? 0.16 : 0.3) || s > RISE - (S >= 4 ? 0.14 : 0.25) || (S >= 4 && ((Y + 40) % 1.5) < 0.25) || (S >= 2 && (Y < y0 + 0.3 || Y > y1 - 0.3)) ? 'paintG' : 'pane'; },
    X => { const u = (((X + 40) / W) % 1); return [u < 0.5 ? -0.55 : 0.55, 0, 0.83]; })];
}
/** The toothed board along a roof's edge at y, facing `dir`, following its ridges. */
export const valance = (S, a, b, y, dir, z = Z0) => P([a, Math.min(y, y + 0.3 * dir), z - 1.2, b, Math.max(y, y + 0.3 * dir), z + RISE + 0.5], (X, Y, Z) => (Z > z ? Z <= z + 0.5 + saw(X) : tooth(X, z - Z, S)), (X, Y, Z) => (S >= 4 && Z < z - 0.3 && Z > z - 0.55 ? 'paintG' : 'paintW'), () => [0, dir, 0]);
/** The roof over a side platform, on columns along its back. */
export const roofSide = S => [
  ...glazing(S, -OVER, OVER, 5.3, 8.3), box(-OVER, OVER, 5.3, 5.7, Z0 - 0.3, Z0 + 0.2, 'paintG'), box(-OVER, OVER, 7.2, 7.6, Z0 - 0.3, Z0 + 0.1, 'paintG'), valance(S, -OVER, OVER, 5.3, -1), valance(S, -OVER, OVER, 8.3, 1),
  ...[-4, 4].flatMap(x => [...column(S, x, 7.4, F, Z0), ...(S >= 2 ? [...both(d => [bracket(S, 'x', x, 7.4, Z0, 2.4, d)]), bracket(S, 'y', 7.4, x, Z0, 2, -1)] : [])])];
/** The roof over an island: one row of columns in the middle, brackets to both sides. */
export const roofIsland = S => [
  ...glazing(S, -OVER, OVER, -4.6, 4.6), ...both(d => [valance(S, -OVER, OVER, 4.6 * d, d), box(-OVER, OVER, d * 4.4 - 0.2, d * 4.4 + 0.2, Z0 - 0.3, Z0 + 0.2, 'paintG')]), box(-OVER, OVER, -0.25, 0.25, Z0 - 0.4, Z0 + 0.1, 'paintG'),
  ...[-4, 4].flatMap(x => [...column(S, x, 0, F, Z0), ...both(d => [bracket(S, 'y', 0, x, Z0, 3.4, d), bracket(S, 'x', x, 0, Z0, 2.4, d)])])];
/** The board that closes a roof's end between y0 and y1. */
export const roofCap = (S, dir, y0, y1) => [P([dir > 0 ? 7.8 : -8.3, y0, Z0 - 1.2, dir > 0 ? 8.3 : -7.8, y1, Z0 + 0.5], (X, Y, Z) => tooth(Y, Z0 + 0.3 - Z, S, 1.5), 'paintW', () => [dir, 0, 0])];

// ---- what stands about: origin on the floor ----
export const lamp = S => gasLamp(0, 7.2, S, 8, 0);
/** A bench with a back and iron ends, for the wall side; twice: back to back for an island. */
export function bench(S, twice = false) {
  const one = (y, d) => [box(-3, 3, Math.min(y, y - 1.3 * d), Math.max(y, y - 1.3 * d), 1.5, 1.85, 'oak'), box(-3, 3, y - 0.15, y + 0.15, 2, S >= 4 ? 2.5 : 3.4, 'oak'), ...(S >= 4 ? [box(-3, 3, y - 0.15, y + 0.15, 2.8, 3.4, 'oak')] : []), ...[-2.7, 0, 2.7].flatMap(x => [box(x - 0.15, x + 0.15, Math.min(y, y - 1.3 * d), Math.max(y, y - 1.3 * d), 0, 1.5, 'castI'), box(x - 0.15, x + 0.15, y - 0.2, y + 0.2, 0, 3.4, 'castI')])];
  return twice ? [...one(0.25, -1), ...one(-0.25, 1)] : one(7.6, 1);
}
/** Trunks and a hat box on a barrow, milk churns beside it. */
export function luggage(S, y = 6.9) {
  const strap = (x0, x1, z0, z1, m) => (X, Y) => (S >= 4 && [0.25, 0.7].some(f => Math.abs(X - x0 - (x1 - x0) * f) < 0.14) ? 'brass' : m), out = [];
  out.push(box(-3.6, 0.6, y - 0.9, y + 0.9, 0.9, 1.15, 'oak'), box(0.4, 1.8, y - 0.8, y - 0.55, 0.9, 1.15, 'oak'), box(0.4, 1.8, y + 0.55, y + 0.8, 0.9, 1.15, 'oak'), ...both(d => [cylXY(-2.6, y + d * 0.95, 0.75)]), box(0, 0.25, y - 0.7, y + 0.7, 0, 0.9, 'castI'));
  out.push(box(-3.3, -0.8, y - 0.75, y + 0.75, 1.15, 2.5, strap(-3.3, -0.8, 0, 0, 'mahog')), box(-2.9, -1.1, y - 0.6, y + 0.6, 2.5, 3.5, strap(-2.9, -1.1, 0, 0, 'paintB')), box(-0.6, 0.5, y - 0.6, y + 0.5, 1.15, 2.1, 'paintM'), ...(S >= 2 ? [cylZ(-0.05, y, 0.45, 2.1, 2.7, 'straw')] : []));
  for (const [x, d] of [[3, -0.3], [4.1, 0.25], [3.5, 0.75]]) out.push(cylZ(x, y + d, 0.5, 0, 1.5, 'lead'), cylZ(x, y + d, 0.32, 1.5, 2.1, 'lead'));
  return out;
}
const cylXY = (x, y, r) => P([x - r, y - 0.13, 0, x + r, y + 0.13, 2 * r], (X, Y, Z) => Math.hypot(X - x, Z - r) <= r, (X, Y, Z) => { const d = Math.hypot(X - x, Z - r); return d > r - 0.25 || d < 0.2 ? 'castI' : 'paintM'; }, () => [0, 1, 0]);
/** A stone tub of flowers; between two of them a chocolate machine. */
export function tubs(S, y = 7) {
  const tub = (x, m) => [box(x - 1, x + 1, y - 0.7, y + 0.7, 0, 1.1, 'crest'), box(x - 1.1, x + 1.1, y - 0.8, y + 0.8, 0.8, 1.1, 'crest'), P([x - 1.2, y - 0.9, 1, x + 1.2, y + 0.9, 2.6], (X, Y, Z) => Math.hypot((X - x) / 1.15, (Y - y) / 0.85, (Z - 1.1) / 1.2) < 1, (X, Y, Z) => (hash3(Math.floor(X * 2), Math.floor(Y * 2), Math.floor(Z * 2)) > 0.6 ? m : 'hedge'))];
  return [...tub(-3, 'flowerR'), ...tub(3, 'flowerY'), box(-0.7, 0.7, y - 0.3, y + 0.8, 0, 4.2, (X, Y, Z) => (Y < y - 0.1 && Z > 2.4 && Z < 3.8 && Math.abs(X) < 0.45 ? 'glass' : 'paintM')), box(-0.85, 0.85, y - 0.45, y + 0.95, 4.2, 4.5, 'brass')];
}
/** A white paling fence along the back. */
export function fence(S) {
  const w = S >= 4 ? 0.14 : 0.25, step = S >= 4 ? 0.8 : S >= 2 ? 1 : 2, out = [box(-OVER, OVER, 7.65, 7.9, 0.8, 1.1, 'paintW'), box(-OVER, OVER, 7.65, 7.9, 2.1, 2.4, 'paintW')];
  for (let x = -OVER; x < OVER; x += step) out.push(box(x, x + step / 2, 7.9 - w, 7.9 + w, 0, S >= 4 && Math.round((x + OVER) / step) % 5 === 0 ? 3.3 : 2.9, 'paintW'));
  return out;
}
/** Lines a name is written in on its board: at most 13 letters each, two at most. */
export function nameLines(name) {
  const out = ['']; for (const w of name.toUpperCase().replace(/[^A-Z0-9 .'&-]/g, '').split(' ').filter(Boolean)) { const l = out[out.length - 1]; if (!l) out[out.length - 1] = w; else if (l.length + 1 + w.length <= 13) out[out.length - 1] += ` ${w}`; else out.push(w); }
  return out.slice(0, 2).map(l => l.slice(0, 13).trim());
}
/** The name board on two posts, white on blue, to be read from both sides; y: across. */
export function nameBoard(S, name, y = 7.4) {
  const L = nameLines(name), on = L.map(l => words(S, l)), hw = Math.max(2.5, ...L.map(l => l.length / 2 + 0.6)), h = L.length * 1.75 + 0.75, z = 3.4;
  const text = (u, Z) => L.some((l, i) => on[i](u, Z - (z + h - 1.25 - i * 1.75)));
  return [box(-hw, hw, y - 0.2, y + 0.2, z, z + h, (X, Y, Z) => (Math.min(hw - Math.abs(X), Z - z, z + h - Z) < (S >= 2 ? 0.26 : 0.4) || text(Y > y ? X : -X, Z) ? 'paintW' : 'paintB')),
    ...both(d => [box(d * (hw - 0.6) - (S >= 2 ? 0.2 : 0.3), d * (hw - 0.6) + (S >= 2 ? 0.2 : 0.3), y - 0.35, y + 0.35, 0, z + h + 0.5, 'paintW'), ...(S >= 2 ? [sph(d * (hw - 0.6), y, z + h + 0.8, 0.35, 'paintW')] : [])])];
}
/** A clock hanging under a roof, a dial to either end; origin at the floor. */
export const hungClock = (S, y = 0) => [box(-0.13, 0.13, y - 0.13, y + 0.13, 8, 9.5, 'castI'), P([-0.5, y - 1.5, 5.2, 0.5, y + 1.5, 8.2], (X, Y, Z) => Math.hypot(Y - y, Z - 6.7) < 1.5, (X, Y, Z) => dial(X > 0 ? y - Y : Y - y, Z - 6.7, 1.5, S), (X, Y, Z, e) => (Math.hypot(Y - y, Z - 6.7) > 1.5 - e && Math.abs(X) < 0.5 - e ? [0, Y - y, Z - 6.7] : [Math.sign(X), 0, 0]))];
