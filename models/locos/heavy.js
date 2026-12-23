// The 2-8-0 heavy goods engine (PLAN §73) in the manner of the Prussian G 8.2 of 1919 (DR class 56.20), and with the bulk of the Great
// Central's 8K: black over red frames and wheels, no lining at all, a fat boiler set high, a short wide chimney, sand and steam domes,
// a feedwater heater on one side and an air pump on the other, a hand rail along everything, a cab with two windows a side.
// S: pixels a world unit (1: the small sprites, with wheels). Origin: the middle of the frame at rail height, +x the front.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { fixedGear } from './gear.js';
import { rod, motion, spoked, smallTurn } from './motion.js';
import { lampOn, beam, steps, brakes, sandPipe, handrail, backhead, arched, numberPlate, doorRing, brighter } from './british.js';
import { both, side, every, rivets, pipe, around, turned, boxDoor, bust, coalHeap } from './plates.js';

const FP = 8.5, BZ = 12.5, RB = 4.35, R = 3;
export const HEAVY = { drivers: [-0.6, 5.8, -7, -13.4], R, rc: 1.5, L: 9, cyl: [11, 15.2], cz: 4.8, rcyl: 1.75, yc: 5.5, link: [4.4, 7], yw: 3.6, small: [[12.8, 1.9, 9]], spokes: 12, paint: 'verm', flute: 'verm', cylinder: 'grime', top: FP - 0.3, arm: 1.8, drop: 4.4 };
const F = 13, AX = [-9.6, -4.4, 4.4, 9.6];
export const HEAVY_TENDER = { yw: 3.4, small: AX.map(x => [x, 2.3, 9]), paint: 'verm' };
const at = (Y, Z) => Math.hypot(Y, Z - BZ);

function boiler(S) {
  const f = S > 2, bands = [-3.125, 1.125, 5.125, 9.375], skin = X => (Math.min(...bands.map(q => Math.abs(X - q))) < (f ? 0.13 : 0.2) ? 'rivet' : 'grime');
  const domeAt = (x, r, top) => [turned(x, 0, [[BZ + 3.7, r + 0.45], [BZ + 4.5, r + 0.1], [BZ + 4.9, r], [top - 0.9, r], [top - 0.35, r - 0.3], [top, r - 0.8]], 'grime'), ...(f ? [turned(x, 0, [[BZ + 4.5, r + 0.22], [BZ + 4.75, r + 0.18]], 'rivet')] : [])];
  return [
    cylX(0, BZ, RB, -6.4, 11.8, skin),
    // the wide firebox with its rows of stays and washout plugs
    P([-13, -4.75, FP, -5.8, 4.75, BZ + RB + 0.25], (X, Y, Z) => (Z > BZ ? at(Y, Z) < RB + 0.25 : Math.abs(Y) < RB + 0.25 + (BZ - Z) * 0.04), (X, Y, Z) => (f && Z < BZ && every(X, 1) && every(Z, 1) && X < -6.4 ? 'rivet' : f && rivets(Z, X + 6.1) ? 'rivet' : 'grime'), (X, Y, Z) => (X > -6 ? [1, 0, 0] : Z > BZ ? [0, Y, Z - BZ] : [0, Math.sign(Y), 0.05])),
    ...(S > 1 ? both(s => [-11.6, -9.6, -7.6].map(x => { const [, y, z] = around(x, BZ, RB + 0.35, s * 58, 0, 1)[0]; return box(x - 0.3, x + 0.3, y - 0.3, y + 0.3, z - 0.3, z + 0.3, 'brass'); })) : []),
    cylX(0, BZ, RB + 0.2, 11.6, 16.2, (X, Y, Z) => (f && (rivets(Math.atan2(Y, Z - BZ) * RB, X - 11.9, 0.75) || rivets(Math.atan2(Y, Z - BZ) * RB, X - 15.6, 0.75)) ? 'rivet' : 'grime')), cylX(0, BZ, RB + 0.35, 15.9, 16.4, 'grime'), ...doorRing(S, 16.3, BZ, 3.75), ...boxDoor(16.3, BZ, 3.75, S, 'grime', 'rivet', -1.6),
    ...(f ? Array.from({ length: 12 }, (_, i) => { const a = (i + 0.5) * Math.PI / 6, y = 3.95 * Math.cos(a), z = BZ + 3.95 * Math.sin(a); return box(16.3, 16.75, y - 0.2, y + 0.2, z - 0.2, z + 0.2, 'bright'); }) : []),
    P([10.8, -3.6, 5.6, 15.6, 3.6, BZ], (X, Y, Z) => at(Y, Z) > RB - 0.4, 'grime'),                                                                                                   // saddle
    // short wide chimney, sand dome, steam dome, sand dome, safety valves, whistle, turbo generator
    turned(13.8, 0, [[BZ + 3.9, 2.5], [BZ + 4.6, 2.1], [BZ + 5, 1.75], [19, 1.62]], 'grime'), turned(13.8, 0, [[18.7, 1.7], [19.2, 1.85], [19.5, 2.1], [19.8, 2]], 'grime', 19.3), cylZ(13.8, 0, 1.55, 18.8, 19.3, 'coal'),
    ...domeAt(8.2, 1.6, 18.9), ...domeAt(3, 1.95, 19.1), ...domeAt(-2.4, 1.6, 18.9),
    ...both(s => [turned(-8.6, s * 0.75, [[BZ + 4.3, 0.6], [17.9, 0.5], [18.3, 0.62]], 'brass')]), ...(S > 1 ? [box(-9.6, -7.6, -1.4, 1.4, BZ + 4.3, BZ + 4.9, 'grime'), cylZ(-11.4, 1.5, 0.28, BZ + 4, 18.6, 'brass'), cylZ(-11.4, 1.5, 0.45, 17.6, 18.4, 'brass'), cylX(-1.9, BZ + 4.5, 0.6, 10, 11.6, 'grime'), cylX(-1.9, BZ + 4.5, 0.7, 10.6, 10.9, 'rivet')] : []),
    ...handrail(S, BZ, RB + 0.6, -12.6, 16.6, [15, 11, 6.6, 2, -2.6, -7, -11], 'rivet', 60),
    // sand pipes down either side
    ...both(s => (f ? [8.2, -2.4].flatMap(x => [-0.8, 0.8].flatMap(d => pipe([...around(x + d, BZ, RB + 0.1, s * 24, s * 95, 8), [x + d * 2.2, s * 4.2, FP]], 0.13, 'rivet'))) : [])),
    // the feedwater heater on the right, the air pump and its pipes on the left
    cylX(-4.95, 10.4, 1.15, -4.6, 4.4, 'grime'), ...[-4.7, 3.9].map(x => cylX(-4.95, 10.4, 1.3, x, x + 0.6, 'rivet')), ...(S > 1 ? [-1.8, 1.4].map(x => cylX(-4.95, 10.4, 1.22, x - 0.15, x + 0.15, 'rivet')) : []), ...pipe([[4.4, -4.9, 10.4], [6.6, -4.6, 10.6], [10.6, -4.6, 10], [11.6, -4.3, 9]], S > 1 ? 0.3 : 0.45, 'grime'),
    ...[[FP + 0.2, 10.3, 1], [10.9, 12.8, 0.85]].flatMap(([a, b, r]) => [cylZ(6.4, 5, r, a, b, 'grime'), ...(f ? [0.15, 0.55, 0.95, 1.35].map(d => cylZ(6.4, 5, r + 0.12, a + d, a + d + 0.2, 'rivet')) : [])]), cylZ(6.4, 5, 0.4, 10.2, 11, 'bright'), ...pipe([[6.4, 4.9, 12.8], [6.4, 4.5, 13.6], [2, 4.6, 13.6], [-12.4, 4.7, 13.4]], S > 1 ? 0.18 : 0.3, 'copper'),
    ...(S > 1 ? pipe([[7.4, 5, 9.2], [10, 5, 9.2], [10.8, 4.5, 8.8]], 0.22, 'grime') : []),
  ];
}

function cab(S) {
  const x0 = -18.6, x1 = -12.6, ROOF = 19, f = S > 1, roof = Y => ROOF - 0.3 - (Y / 5.5) ** 2 * 2.2;
  const pane = (X, Z) => Z > 13.2 && Z < 15.9 && ((X > -18.1 && X < -15.9) || (X > -15.3 && X < -13.4)), rim = (X, Z) => pane(X - 0.25, Z) || pane(X + 0.25, Z) || pane(X, Z - 0.25) || pane(X, Z + 0.25);
  return [
    ...both(s => [
      box(x0, x1, ...side(s, f ? 4.75 : 4.45, 5.05), 7.2, 17, (X, Y, Z) => (pane(X, Z) ? (X < -15.8 ? null : 'glass') : f && rim(X, Z) ? 'rivet' : S > 2 && (rivets(X, Z - 7.6) || rivets(X, Z - 12.4) || rivets(Z, X - x1 + 0.4)) ? 'rivet' : 'grime')),
      ...numberPlate(S, '56 20', (x0 + x1) / 2, s, 5, 10, 1, 'coal'), ...(f ? [...pipe([[x0 + 0.1, s * 5.3, 7.6], [x0 + 0.1, s * 5.3, 14]], 0.15, 'bright'), box(-17.9, -16, ...side(s, 5, 5.5), 12.8, 13.05, 'wood'), ...bust(-17, s * 4.1, 11.5, s, s > 0 ? { cap: 'overall' } : {})] : []),
    ]),
    P([x1 - 0.3, -5.05, FP, x1, 5.05, ROOF], (X, Y, Z) => Z < roof(Y), (X, Y, Z) => { const e = Math.hypot(Math.max(0, Math.abs(Math.abs(Y) - 3.9) - 0.2), Math.max(0, Math.abs(Z - 15.6) - 0.6)); return e < 0.6 ? 'glass' : e < 0.9 ? 'bright' : 'grime'; }),
    ...arched(S, x0 - 0.8, x1 + 0.8, 5.6, ROOF, 2.4, { vent: -15.8 }), box(x0, x1, -4.7, 4.7, 7.2, 9.4, 'wood'), backhead(-14, x1 - 0.3, 3.2, 9.3, 15.6),
  ];
}

function frames(S) {
  const f = S > 2;
  return [
    box(-18.4, 16.6, -2.5, 2.5, 2.8, FP - 0.6, (X, Y, Z) => (Z > 6.6 ? 'grime' : 'verm')), box(-12.6, 16.4, -5.1, 5.1, FP - 0.35, FP, (X, Y) => (f && every(X, 0.5) && every(Y + (every(X, 1) ? 0.5 : 0), 1) ? 'rivet' : 'grime')), ...both(s => [box(-12.6, 16.4, ...side(s, 4.85, 5.1), FP - 0.75, FP - 0.05, 'grime')]),
    ...beam(S, 17.4, 1, 7.4, { len: 1.8, line: 'verm', house: 'grime' }), P([15.8, -4.6, 7.2, 17.3, 4.6, FP], (X, Y, Z) => Z < FP - (X - 15.8) * 0.75, 'grime'),
    ...both(s => [...lampOn(S, 16.6, s * 3.7, 7.6, 1), ...(f ? pipe([[16.9, s * 4.9, 7.4], [16.9, s * 4.9, 10], [16.9, s * 4.1, 10.6]], 0.13, 'bright') : [])]), ...lampOn(S, 15.9, 0, FP + 7.9, 1),
    box(-19.4, -18.4, -0.5, 0.5, 3.6, 4.6, 'iron'), box(-18.8, -18.3, -4.7, 4.7, 4.4, 7.4, 'grime'), box(-12.8, -5.6, -4.3, 4.3, 5, FP, (X, Y, Z) => (Z < 6 ? 'grime' : 'rivet')),
    ...steps(-18.5, -17, 7.6), ...brakes(HEAVY.drivers, R, FP, 'verm'), ...(S > 1 ? [...sandPipe(5.8, R, FP), ...sandPipe(-7, R, FP)] : []),
    ...both(s => [
      P([10.6, side(s, 2.5, 3)[0], 1.7, 15, side(s, 2.5, 3)[1], 4.4], (X, Y, Z) => Z > 1.9 + Math.abs(X - 12.8) * 0.5, 'verm'),
      ...(S > 1 ? [-10.2, -3.8, 2.6].map(x => P([x - 0.6, side(s, 3, 5)[0], 6.6, x + 0.6, side(s, 3, 5)[1], FP - 0.3], (X, Y, Z) => Math.abs(X - x) < 0.25 + (Z - 6.6) * 0.2 && s * Y > 4.8 - (Z - 6.6) * 1.3, 'grime')) : []),
      ...(S > 1 ? [cylX(s * 4.3, 6, 0.9, -17.6, -15.4, 'grime'), ...pipe([[-15.4, s * 4.4, 6], [-13.6, s * 4.8, 7], [-12.6, s * 4.95, FP + 0.35], [5, s * 4.95, FP + 0.35]], f ? 0.15 : 0.2, 'copper')] : []),
    ]),
  ];
}
export const heavy = (S = 4) => [...frames(S), ...boiler(S), ...cab(S), ...(S > 1 ? fixedGear(HEAVY) : [])];

/** Its tender on two four-wheeled bogies: a plain riveted tank, a bunker set in from its edges, tool boxes, a ladder behind. */
export function heavyTender(S = 4) {
  const H = 12.8, TOP = 16.2, f = S > 2;
  return [
    box(-F, F, -2.4, 2.4, 3, 6, 'verm'), box(-F - 0.2, F + 0.2, -4.9, 4.9, 5.9, 6.4, 'grime'),
    box(-F + 0.1, F - 0.4, -4.8, 4.8, 6.4, H, (X, Y, Z) => (Z > H - 0.25 ? (Math.abs(Y) > 4.5 ? 'rivet' : 'grime') : f && (rivets(X, Z - 6.8, 0.75) || rivets(X, Z - H + 0.6, 0.75) || (Math.abs(X) < F - 1 && rivets(Z, Math.abs(X) - 4.4, 0.75))) ? 'rivet' : S > 1 && X < -F + 0.35 && rivets(Y, Z - 9.6, 0.75) ? 'rivet' : 'grime')),
    ...both(s => [
      box(-6.6, F - 0.8, ...side(s, 3.6, 3.9), H, TOP, (X, Y, Z) => (f && (rivets(X, Z - TOP + 0.3) || rivets(X, Z - H - 0.4)) ? 'rivet' : 'grime')), box(-6.6, F - 0.8, ...side(s, 3.5, 4.05), TOP - 0.1, TOP + 0.15, 'rivet'), ...[-5.6, -1.4, 2.8, 7, 11].map(x => P([x - 0.18, side(s, 3.8, 4.7)[0], H, x + 0.18, side(s, 3.8, 4.7)[1], TOP], (X, Y, Z) => s * Y < 3.9 + (TOP - Z) * 0.22, 'rivet')),
      ...numberPlate(S, '56 20', 0, s, 4.75, 9.4, 1, 'coal'), ...lampOn(S, -F - 0.4, s * 3.7, 7.2, -1), ...(S > 1 ? pipe([[F - 0.6, s * 5, 6.8], [F - 0.6, s * 5, H + 0.4]], 0.15, 'bright').concat(pipe([[-F + 0.2, s * 5, 6.8], [-F + 0.2, s * 5, H - 0.4]], 0.15, 'bright')) : []),
      box(F - 1.9, F - 0.5, ...side(s, 4.7, 5.5), 2.7, 2.95, 'grime'), box(F - 1.9, F - 0.5, ...side(s, 4.7, 5.5), 4.6, 4.85, 'grime'), ...[F - 1.9, F - 0.75].map(x => box(x, x + 0.25, ...side(s, 4.6, 4.9), 2.7, 6, 'grime')),
      box(-2, 2, ...side(s, 3, 4.8), 3.4, 5.9, (X, Y, Z) => (S > 1 && (Math.abs(X) > 1.75 || Math.abs(X) < 0.13 || Z > 5.6 || Z < 3.65) ? 'rivet' : 'grime')),                                                         // tool box between the bogies
      // bogie frames with a dip at either axle, springs, boxes
      ...[-7, 7].flatMap(c => [P([c - 4.2, side(s, 4, 4.35)[0], 2.2, c + 4.2, side(s, 4, 4.35)[1], 4.9], (X, Y, Z) => { const u = Math.abs(X - c), v = Math.abs(u - 2.6); return u < 1.3 ? Z > 2.3 : v < 1 ? Z > 2.2 : Z > 3.3; }, 'verm'),
        ...[c - 2.6, c + 2.6].flatMap(x => [box(x - 0.75, x + 0.75, ...side(s, 4.2, 4.85), 1.7, 3.1, 'grime'), box(x - 0.42, x + 0.42, ...side(s, 4.75, 5), 1.95, 2.75, 'bright')]), ...(S > 1 ? [0, 1, 2].map(i => box(c - 1.6 + i * 0.4, c + 1.6 - i * 0.4, ...side(s, 4.3, 4.75), 4.5 - i * 0.3, 4.72 - i * 0.3, 'rivet')) : [])]),
    ]),
    ...[-6.9, F - 1.1].map(x => box(x, x + 0.3, -3.8, 3.8, H, TOP - (x > 0 ? 1.4 : 0), 'grime')), ...coalHeap(-6.5, F - 1.1, 3.5, H, TOP + 1.1, 9),
    box(-11.4, -8, -1.7, 1.7, H, H + 0.6, 'grime'), cylZ(-9.7, 0, 0.9, H + 0.5, H + 1, 'rivet'), ...both(s => [box(-12.4, -7.4, ...side(s, 2.6, 4.2), H, H + 0.9, (X, Y, Z) => (S > 1 && (Z > H + 0.7 || Math.abs(X + 9.9) < 0.13) ? 'rivet' : 'grime'))]),
    ...beam(S, -F - 0.6, -1, 6.6, { len: 1.8, line: 'verm', house: 'grime' }), box(F, F + 0.9, -0.5, 0.5, 4, 4.8, 'iron'),
    ...(S > 1 ? [...both(s => pipe([[-F - 0.2, s * 0.8 - 2.4, 6.6], [-F - 0.2, s * 0.8 - 2.4, H + 0.6]], 0.14, 'rivet')), ...[8, 9.2, 10.4, 11.6].map(z => rod(-F - 0.2, z, -F - 0.2, z, -3.2, -1.6, 0.14, 'rivet'))] : []),
  ];
}
export const heavySmall = (phase = 0) => brighter([...heavy(1), ...motion({ ...HEAVY, small: HEAVY.small.map(([x, r]) => [x, r]), phase, yr: 4.25, paint: 'grime', spoke: 'verm' })]);
export const heavyTenderSmall = (phase = 0) => brighter([...heavyTender(1), ...both(s => AX.map(x => spoked(x, s * 3.4, 2.3, phase * Math.PI * 2 * smallTurn(R, 2.3, 10), { spokes: 10, colour: 'verm', half: 0.5 })))]);
