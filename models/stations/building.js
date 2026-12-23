// Station buildings (PLAN §76), after English stations of the 1860s to 90s, put together per tile from two ends, bays and an
// entrance, so any length looks right. Written with the platform at +x and the street at -x (base.js `front` turns them).
// Origin: the tile's middle at rail height, which is the street's level; one goes up three steps to the platform's floor.
import { P, box } from '../../render/voxel.js';
import { roof, stack, skin } from '../sites/parts.js';
import { wallOf, shell, gables, bargeboard, gutter } from '../sites/walls.js';
import { frontGable, steps, columns } from '../sites/front.js';
import { hedge, bed, gasLamp } from '../sites/garden.js';
import { FLOOR as F, OVER, front, about, both, flags, dial, words, edging, bracket } from './base.js';
import { glazing, valance } from './platform.js';

// what a station is built of: a hamlet's, a village's (a clock), a town's (two floors of stone) and a junction's (two of brick)
export const SMALL = { kind: 'yellow', corner: 'wallR', dark: 'wallR', pale: 'wallRl', H: 14.8, R: 5.8, two: false, door: 'paintG', cover: 'slate' };
export const VILLAGE = { kind: 'red', corner: 'ashlar', dark: 'wallRl', pale: 'ashlar', H: 15.4, R: 6.4, two: false, door: 'paintB', cover: 'slate', clock: true };
export const TOWN = { kind: 'rubble', corner: 'ashlar', dark: 'ashlar', pale: 'ashlarD', H: 23.4, R: 5.8, two: true, door: 'paintM', cover: 'slate', clock: true };
export const JUNCTION = { kind: 'red', corner: 'ashlar', dark: 'wallY', pale: 'ashlar', H: 23.8, R: 6, two: true, door: 'paintG', cover: 'tile', clock: true };

const X1 = 5, HW = 6.1, END = 7;                          // half depth, half width at the eaves, where a gable end stands
const win = (T, c, z0 = F + 2.4, h = 5.2, w = 2.5) => ({ c, z0, w, h, arch: 0.7, head: 'gauged', dark: T.dark, pale: T.pale, glass: 'glass' });
const door = (T, c, w = 3) => ({ t: 'door', c, z0: F, w, h: 7.4, paint: T.door, head: 'gauged', dark: T.dark, pale: T.pale });
const upper = (T, cs) => (T.two ? cs.map(c => win(T, c, 16, 4.4, 2.2)) : []);

/** Walls, roof and the glazed roof before them, for one tile; l, r: does it end at -y, at +y? on: openings per face. */
function body(S, T, { l = false, r = false, on, extra = null }) {
  const a = l ? -END : -OVER, b = r ? END : OVER, H = T.H, far = 60;
  const side = l || r ? [win(T, 0), ...upper(T, [0])] : [], m = wallOf(S, { x0: -X1, x1: X1, y0: l ? a : -far, y1: r ? b : far, kind: T.kind, on: { l: side, r: side, ...on }, corner: l || r ? T.corner : null, plinth: [1.4, 'wallB'], home: false, extra,
    bands: [[F - 0.4, F + 0.1, T.pale], [H - 1.5, H - 1.05, T.dark], [H - 0.6, H, 'ashlar'], ...(T.two ? [[13.6, 14.2, 'ashlar']] : [])].map(([z0, z1, m]) => [z0, S < 2 ? z0 + 1 : z1, m]) });
  const g = [r && 1, l && 0].filter(q => q !== false), top = H + T.R;
  return [...shell({ x0: -X1, x1: X1, y0: a, y1: b, z1: H, foot: -8 }, m), ...gables({ x0: -X1, x1: X1, y0: a, y1: b }, H, top - 0.9, (X, Y, Z) => (S >= 2 && Math.hypot(X, Z - H - 2) < 1.05 ? (Math.hypot(X, Z - H - 2) < 0.7 ? 'soot' : 'ashlar') : skin(T.kind, X, Z, S)), 'y', g),
    ...roof({ axis: 'y', c: 0, hw: HW, a: l ? a - 0.8 : a, b: r ? b + 0.8 : b, z0: H - 0.3, z1: top, S, cover: T.cover }),
    ...(l ? bargeboard('y', 0, HW, a - 0.8, H - 0.3, top + 0.1, S, { out: -1 }) : []), ...(r ? bargeboard('y', 0, HW, b + 0.8, H - 0.3, top + 0.1, S) : []),
    ...both(d => gutter('y', d * (HW - 0.1), a, b, H - 0.1, S, l || r ? [d * (X1 + 0.15), l ? a + 0.9 : b - 0.9] : null)), ...veranda(S, a, b)];
}
/** The floor from the wall to the platform, and glass over it; lead against the wall. */
function veranda(S, a, b) {
  const w = [...glazing(S, a, b, -8, -4.9), valance(S, a, b, -7.9, -1)], z = 12.9;
  return [box(X1 - 0.5, 8.3, a, b, -1.5, F, (X, Y, Z) => (Z > F - 0.4 ? flags(Y, X, S) : edging(X, Z, S))), ...w.map(turnBack), box(X1, X1 + 0.35, a, b, z + 1.4, z + 1.9, 'lead'),
    ...(S >= 2 ? [bracket(S, 'x', X1, a > -8 ? a + 0.6 : 0, z, 2.6, 1), ...(b < 8 ? [bracket(S, 'x', X1, b - 0.6, z, 2.6, 1)] : [])] : [])];
}
// platform.js parts run along x and face -y: back into this file's frame
const turnBack = ({ b, f, m, n }) => ({ b: [-b[4], b[0], b[2], -b[1], b[3], b[5]], f: f && ((X, Y, Z) => f(Y, -X, Z)), m: typeof m === 'function' ? (X, Y, Z) => m(Y, -X, Z) : m, n: n && ((X, Y, Z, e) => { const v = n(Y, -X, Z, e); return [-v[1], v[0], v[2]]; }) });
/** A bill in a frame on the wall at (x, c): posters, the timetable. */
const bill = (S, x, c, z, i = 0) => (S < 2 ? [] : [box(Math.min(x, x + 0.2 * Math.sign(x)), Math.max(x, x + 0.2 * Math.sign(x)), c - 0.8, c + 0.8, z, z + 2.4, (X, Y, Z) => { const u = Math.abs(Y - c), v = Z - z; if (S >= 4 && (u > 0.6 || v < 0.2 || v > 2.2)) return 'castI'; return v > 1.5 ? ['paintM', 'paintB', 'paintG'][i % 3] : v > 0.9 || (S >= 4 && Math.floor(Z / 0.25) & 1) ? 'blind' : ['ochreV', 'paintM', 'paintB'][i % 3]; })]);
/** The street's side: beds under the windows, a lamp. */
const garden = (S, y0, y1, seed) => (S < 2 ? [hedge(-7.4, -6, y0, y1, 0.9, S)] : [...bed(-7.4, -5.6, y0, y1, S, seed), box(-7.7, -7.4, y0, y1, -1, 0.7, 'ashlar')]);

/** A middle bay: a door between two windows on the platform, windows and flowers to the street, a chimney. */
export const bayPart = (S, T = SMALL) => front([...body(S, T, { on: { f: [win(T, -5), door(T, 0), win(T, 5), ...upper(T, [-5, 0, 5])], b: [win(T, -4), win(T, 4), ...upper(T, [-4, 4])] } }),
  ...stack(0.3, 0, T.H + 1.5, T.H + T.R + 4.2, S, { hx: 0.8, hy: 1.4, n: 2, kind: T.kind }), ...bill(S, X1, 2.4, F + 2.4, 0), ...bill(S, X1, -2.4, F + 2.4, 1), ...garden(S, -7, 7, 3)]);

/** An end with a gable, a window in it, and a chimney. dir -1: closed at -x of the model. */
export function endPart(S, dir = -1, T = SMALL) {
  const l = dir < 0, q = -dir;
  return front([...body(S, T, { l, r: !l, on: { f: [win(T, dir * 3.6), door(T, q * 1.4), ...upper(T, [dir * 3.8, q * 1.4])], b: [win(T, dir * 3.2), win(T, q * 3), ...upper(T, [dir * 3.2, q * 3])] } }),
    ...stack(0.3, dir * 4.2, T.H + 1.5, T.H + T.R + 4.6, S, { hx: 0.9, hy: 1.7, n: 3, kind: T.kind === 'rubble' ? 'rubble' : T.kind }), ...bill(S, X1, q * 4.6, F + 2.4, 2), ...garden(S, l ? -6.4 : -6, l ? 6 : 6.4, 5)]);
}

/** The gable over an entrance, facing +x at x: a clock or a round window in it. */
function crown(S, T, x, clock) {
  const hw = 4.6, z0 = T.H, z1 = z0 + (T.two ? 6 : 6.3), cz = z0 + 2.4;
  const m = (X, Y, Z) => { const r = Math.hypot(Y, Z - cz); if (r < 1.7) return clock ? dial(-Y, Z - cz, 1.7, S) : r < 1.2 ? (S >= 4 && (Math.abs(Y) < 0.13 || Math.abs(Z - cz) < 0.13) ? 'paintW' : 'glass') : 'ashlar'; if (r < 2.2) return 'ashlar'; if (Z < z0 + 0.5) return 'ashlar'; return S >= 4 && Math.floor(Y / 0.75 + Z / 0.75 + 60) % 3 === 0 && Math.floor(Z / 0.5) % 2 ? T.dark : skin(T.kind, Y, Z, S); };
  // it stands out over the gutter on stone corbels
  return [...frontGable(S, { x, c: 0, hw, z0, z1, back: x + 0.5, m, cover: T.cover, out: 0.7 }), box(x - 1.4, x, -hw + 0.4, hw - 0.4, z0 - 0.7, z0, 'ashlar'), ...both(d => [box(x - 1.4, x - 0.2, d * (hw - 1.1) - 0.5, d * (hw - 1.1) + 0.5, z0 - 1.7, z0 - 0.7, 'ashlar')])];
}

/** The entrance: double doors under a gable with a clock; to the street steps, a porch and the word STATION. */
export function doorPart(S, T = SMALL) {
  const say = words(S, 'STATION');
  return front([...body(S, T, { on: { f: [win(T, -5.6, undefined, undefined, 2), door(T, 0, 4.2), win(T, 5.6, undefined, undefined, 2), ...upper(T, [-5.4, -1.7, 1.7, 5.4])], b: [win(T, -5.6, undefined, undefined, 2), door(T, 0, 3.6), win(T, 5.6, undefined, undefined, 2), ...upper(T, [-5.4, 0, 5.4])] } }),
    ...crown(S, T, HW + 0.2, T.clock), ...about(crown(S, T, HW + 0.2, false)), ...bill(S, X1, 3.4, F + 2.4, 1), ...bill(S, X1, -3.4, F + 2.4, 2),
    ...about([...steps(X1, 0, 2.6, F, S, 3), ...columns(S, X1, 0, 11.6, { w: 2.6, deep: 2.2 }).map(p => ({ ...p })), box(X1 + 2.2, X1 + 2.5, -3.9, 3.9, 11.4, 13.4, (X, Y, Z) => (S >= 2 && (Math.abs(Y) > 3.6 || Z < 11.65 || Z > 13.15) ? 'gilt' : say(-Y, Z - 12.4) ? 'gilt' : 'paintB')),
      ...(S >= 2 ? [box(X1, X1 + 0.3, -2.9, -2.6, 0, F + 2.2, 'castI'), box(X1, X1 + 0.3, 2.6, 2.9, 0, F + 2.2, 'castI')] : [])])]);
}

/** A station of one tile: both gables, a door and two windows, one chimney, the name of the company over the door. */
export function stationHouse(S) {
  const T = SMALL;
  return front([...body(S, T, { l: true, r: true, on: { f: [win(T, -4.4, undefined, undefined, 2.2), door(T, 0), win(T, 4.4, undefined, undefined, 2.2)], b: [win(T, -4), door(T, 0, 2.8), win(T, 4)] } }),
    ...stack(0.3, -4.2, T.H + 1.5, T.H + T.R + 4.6, S, { hx: 0.9, hy: 1.7, n: 3, kind: T.kind }), ...bill(S, X1, 2.4, F + 2.4, 0), ...bill(S, X1, -2.4, F + 2.4, 1), ...about(steps(X1, 0, 2, F, S, 3)), ...garden(S, -6.6, -2.8, 2), ...garden(S, 2.8, 6.6, 6)]);
}

/** A halt's timber shelter: boards on a frame, open to the platform, a slate roof with a toothed edge, a bench and bills. */
export function shelter(S) {
  const z = F + 7.6, plank = (u, Z) => (Z < F + 2.8 ? (S >= 4 && ((u + 40) % 0.8) < 0.25 ? 'soot' : 'oak') : Z < F + 3.1 ? 'paintW' : S >= 4 && ((u + 40) % 0.8) < 0.2 ? 'limeD' : 'lime'), post = (x, y) => box(x - 0.35, x + 0.35, y - 0.35, y + 0.35, F, z, 'oak');
  const glass = (u, Z) => Z > F + 3.8 && Z < F + 6.2 && Math.abs(u) < 1.4;
  return front([box(-5, 8.3, -7.4, 7.4, -6, F, (X, Y, Z) => (Z > F - 0.4 ? flags(Y, X, S) : edging(X + Y, Z, S))),
    box(-4, -3.6, -6, 6, F, z, (X, Y, Z) => { const u = ((Y + 60) % 4) - 2; return glass(u, Z) ? (S >= 2 && (Math.abs(u) > 1.1 || (S >= 4 && (Math.abs(u) < 0.13 || Math.abs(Z - F - 5) < 0.13))) ? 'paintW' : 'glass') : plank(Y, Z); }),
    ...both(d => [P([-3.6, d > 0 ? 5.6 : -6, F, 2.4, d > 0 ? 6 : -5.6, z + 2.6], (X, Y, Z) => Z < z + 2.4 - Math.abs(X + 0.2) * 0.62, (X, Y, Z) => (glass((X + 0.6) * 0.9, Z) ? (S >= 2 && Math.abs((X + 0.6) * 0.9) > 1.1 ? 'paintW' : 'glass') : plank(X, Z)), () => [0, d, 0]), post(-3.8, d * 5.8), post(2.4, d * 5.8), post(2.4, d * 2.2), ...(S >= 2 ? [bracket(S, 'y', d * 2.5, 2.4, z, 1.8, d, 'oak'), bracket(S, 'y', d * 5.5, 2.4, z, 1.8, -d, 'oak')] : [])]),
    ...roof({ axis: 'y', c: -0.4, hw: 4.6, a: -7, b: 7, z0: z - 0.2, z1: z + 3, S, cover: 'slate' }), ...bargeboard('y', -0.4, 4.6, 7, z - 0.2, z + 3.1, S), ...bargeboard('y', -0.4, 4.6, -7, z - 0.2, z + 3.1, S, { out: -1 }), turnBack(valance(S, -7, 7, -4.2, -1, z + 0.1 - 0)),
    box(-3.4, -2, -4.6, 4.6, F + 1.5, F + 1.9, 'oak'), ...[-4, 0, 4].map(y => box(-3.3, -2.2, y - 0.2, y + 0.2, F, F + 1.5, 'castI')), ...(S >= 4 ? [box(-3.6, -3.4, -5.4, -4.2, F + 3.6, F + 6, 'paintM')] : []), ...gasLamp(5.4, -6.4, S, F + 7.4, F)]);
}
/** Brickwork under a forecourt or concourse whose floor lies up to 3 quarter levels above its ground. */
export const plinthWide = S => [box(-8, 8, -8, 8, -8, -1, (X, Y, Z) => edging(X + Y, Z, S))];
