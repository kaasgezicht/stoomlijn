// The 4-4-0 (PLAN §73) in the manner of the Midland's crimson lake expresses, the compounds of 1902 above all: a flush, straight
// boiler with fine yellow lines, a square-shouldered firebox, a splasher over either driving wheel, a cab with a hollow side, large
// gold numerals on the tender. Outside cylinders over the bogie; their valves are between the frames, so only the rods show.
// S: pixels a world unit (1: the small sprites, with wheels). Origin: the middle of the frame at rail height, +x the front.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { motion, spoked, smallTurn } from './motion.js';
import { lining, chassis, lampOn, beam, steps, brakes, sandPipe, handrail, backhead, arched, cylinder, doorRing, britTender, brighter } from './british.js';
import { both, side, rivets, pipe, turned, flaredBox, boxDoor, bust } from './plates.js';

const FP = 7.3, BZ = 11.1, RB = 3.85, R = 4.2, LIV = { paint: 'lake', edge: 'lakeD', line: 'line', val: 'lakeD' }, face = lining(LIV);
export const MIXED = { drivers: [-1.4, -11], R, rc: 2.1, L: 7.6, cyl: [9.4, 13.9], cz: 4.4, rcyl: 1.65, yc: 5.4, yw: 3.6, small: [[8, 2.2, 10], [13.2, 2.2, 10]], spokes: 18, paint: 'lake', flute: 'lakeD', cylinder: 'lake', line: 'line' };
const TENDER = { ...LIV, FP: 6.4, H: 12.4, half: 11, axles: [-7.5, 0, 7.5], r: 2.6, text: '1 0 0 0', ink: 'sigyellow', size: 2.5, seed: 3 };
export const MIXED_TENDER = { yw: 3.4, small: TENDER.axles.map(x => [x, TENDER.r, 10]), paint: 'lake' };

function boiler(S) {
  const f = S > 2, bands = [-0.4, 4, 8.4], skin = X => { const b = Math.min(...bands.map(q => Math.abs(X - q))); return f ? (b < 0.13 ? 'coal' : b < 0.38 ? 'line' : 'lake') : b < (S > 1 ? 0.25 : 0.4) ? 'line' : 'lake'; };
  return [
    cylX(0, BZ, RB, -4.4, 11.2, skin),
    // Belpaire firebox: square shoulders, its corners a little rounded
    P([-9.8, -4.15, FP, -3.9, 4.15, BZ + RB + 0.3], (X, Y, Z) => { const a = Math.max(0, Math.abs(Y) - 2.95), b = Math.max(0, Z - BZ - RB + 0.9); return Math.hypot(a, b) < 1.2 && Math.abs(Y) < 4.15 - Math.max(0, 9.5 - Z) * 0.2; }, (X, Y, Z) => (Z < BZ + 2.7 && Math.abs(Y) > 2.6 ? face(S, X, Z, -9.6, -4.2, FP + 0.6, BZ + 2.5) : f && Math.abs(X + 4.2) < 0.13 ? 'line' : X > -4.3 ? 'lakeD' : 'lake')),
    flaredBox(11, 14.7, BZ, RB + 0.2, FP, 4.7, (X, Y, Z) => (f && Z > 9 && (rivets(Y + Z, X - 11.3, 0.75) || rivets(Y + Z, X - 14.4, 0.75)) ? 'rivet' : 'soot')), cylX(0, BZ, RB + 0.35, 14.4, 14.9, 'soot'), ...doorRing(S, 14.8, BZ, 3.3), ...boxDoor(14.8, BZ, 3.3, S, 'soot', 'bright', -1.3),
    // chimney with its rolled lip, dome, the lock-up safety valves on the firebox, whistle
    turned(12.8, 0, [[BZ + 3.4, 2.3], [BZ + 4.1, 1.85], [BZ + 4.7, 1.42], [19, 1.24]], 'soot'), turned(12.8, 0, [[18.8, 1.3], [19.3, 1.5], [19.8, 1.95], [20.2, 2], [20.5, 1.75]], 'soot', 19.9), cylZ(12.8, 0, 1.2, 19.4, 19.9, 'coal'),
    turned(3, 0, [[BZ + 3.3, 2.5], [BZ + 4.1, 2.1], [BZ + 4.6, 1.95], [16.6, 1.95], [17.2, 1.75], [17.65, 1.25], [17.85, 0.6]], 'lake'), ...(S > 1 ? [turned(3, 0, [[BZ + 3.9, 2.35], [BZ + 4.15, 2.28]], 'lakeD')] : []),
    turned(-6.4, 0, [[BZ + 4, 1.3], [BZ + 4.5, 1.05], [16.4, 0.95], [16.7, 1.1]], 'brass'), ...both(s => [cylZ(-6.4, s * 0.42, 0.28, 16.6, 17.5, 'brass')]), ...(S > 1 ? [cylZ(-8.6, 1.2, 0.26, 15, 17.8, 'brass'), cylZ(-8.6, 1.2, 0.42, 16.9, 17.7, 'brass')] : []),
    ...handrail(S, BZ, RB + 0.45, -9.4, 15.1, [14, 10, 5.8, 1.6, -2.6]),
    ...both(s => (S > 2 ? [box(8.8, 9.6, ...side(s, 3.5, 4.4), 10.6, 11.6, 'brass'), ...pipe([[9.2, s * 4.1, 10.7], [9, s * 4.3, 9], [8.4, s * 4.4, FP]], 0.16, 'copper')] : [])),
  ];
}

/** Splashers: a red arc over each driving wheel, beaded in brass, the plate between them; the sandbox in front. */
const splashers = S => both(s => [
  ...MIXED.drivers.map(x => P([x - 5.1, side(s, 3, 4.9)[0], FP, x + 5.1, side(s, 3, 4.9)[1], R + 5.1], (X, Y, Z) => { const d = Math.hypot(X - x, Z - R); return d < 5.05 && (s * Y > 4.55 || d > 4.7); }, (X, Y, Z) => { const d = Math.hypot(X - x, Z - R); return s * Y < 4.5 ? 'lake' : S > 1 && d > 4.72 ? 'brass'  : S > 1 && d > 4.45 ? 'lakeD' : 'lake'; }, (X, Y, Z) => (s * Y > 4.65 ? [0, s, 0] : [X - x, 0, Z - R]))),
  box(3.9, 5.7, ...side(s, 3.3, 4.7), FP, 9.4, (X, Y, Z) => (S > 1 && s * Y > 4.45 && (Z > 9.15 || X < 4.15 || X > 5.45) ? 'lakeD' : 'lake')), cylZ(4.8, s * 4, 0.45, 9.4, 9.75, 'brass'),
]);

function cab(S) {
  const x0 = -16.4, x1 = -9.8, ROOF = 18.5, f = S > 1, roof = Y => ROOF - 0.3 - (Y / 5.3) ** 2 * 2, eye = (Y, Z) => Math.hypot(Math.max(0, Math.abs(Math.abs(Y) - 2.9) - 0.35), Math.max(0, Math.abs(Z - 15) - 0.7));
  // the side: full height in front, cut away behind in a curve down to the handrail
  const back = Z => (Z < 11.6 ? x0 : Z < 14.2 ? x0 + 3.6 * Math.sqrt(1 - ((14.2 - Z) / 2.6) ** 2) : x0 + 3.6 - Math.max(0, Z - 15) ** 2 * 1.1);
  return [
    ...both(s => [
      P([x0, side(s, f ? 4.6 : 4.3, 4.9)[0], FP, x1, side(s, f ? 4.6 : 4.3, 4.9)[1], 16.8], (X, Y, Z) => X > back(Z), (X, Y, Z) => (f && (X < back(Z) + 0.25 || (Z < 11.6 && Z > 11.35 && X < x0 + 3.4)) ? 'brass' : Z < 11.5 ? face(S, X, Z, x0 + 0.4, x1 - 0.4, FP + 0.5, 11) : X > x0 + 4 ? face(S, X, Z, x0 + 4.1, x1 - 0.4, 11.4, 16.3, 0.5) : 'lake')),
      ...(f ? [...pipe([[x0 + 0.1, s * 5.15, FP + 0.6], [x0 + 0.1, s * 5.15, 13.2]], 0.15, 'bright'), ...bust(-14.4, s * 3.5, 10.8, s, s > 0 ? { cap: 'overall' } : {})] : []),
    ]),
    P([x1 - 0.3, -4.9, FP, x1, 4.9, ROOF], (X, Y, Z) => Z < roof(Y), (X, Y, Z) => { const e = eye(Y, Z); return e < 0.65 ? 'glass' : e < 1 ? 'brass' : f && Math.abs(Z - roof(Y) + 0.7) < 0.15 ? 'line' : 'lake'; }),
    ...arched(S, x0 - 0.7, x1 + 0.7, 5.4, ROOF, 2.1, { vent: -13.4 }), box(x0, x1, -4.6, 4.6, FP, 9, 'wood'), backhead(-11.2, x1 - 0.3, 3, 8.9, 14.6), ...both(s => [cylZ(x0 + 0.5, s * 4.3, 0.16, 11, 16.6, 'bright')]),
  ];
}

const frames = S => [
  ...chassis(S, -16.4, 15.7, FP, LIV), ...beam(S, 16.2, 1, FP, { len: 2.2 }), ...lampOn(S, 15.5, 0, FP, 1), ...lampOn(S, 15.5, 3.9, FP, 1), box(-17.4, -16.4, -0.5, 0.5, 3.6, 4.6, 'iron'), box(-16.8, -16.2, -4.6, 4.6, 4.2, FP, 'soot'),
  ...steps(-16.3, -14.8, FP), ...brakes(MIXED.drivers, R, FP), ...(S > 1 ? sandPipe(-1.4, R, FP) : []), ...cylinder(S, MIXED, FP - 0.2, 'lake'),
  P([-9.4, -4.4, 4.2, -4, 4.4, FP], (X, Y, Z) => Math.abs(Y) < 4.3 - (FP - Z) * 0.6, 'soot'),
  ...both(s => [
    // the bogie's frame, dipping between its wheels, with its spring
    P([6, side(s, 2.5, 2.9)[0], 1.9, 15.2, side(s, 2.5, 2.9)[1], 5.6], (X, Y, Z) => Z > 2.2 + Math.abs(Math.abs(X - 10.6) - 2.6) * 0.5, 'claret'),
    P([14.2, side(s, 2.9, 3.4)[0], FP, 15.7, side(s, 2.9, 3.4)[1], 9.4], (X, Y, Z) => Z < FP + 2 - 1.9 * Math.sqrt(Math.max(0, 1 - ((15.7 - X) / 1.6) ** 2)), 'soot'),
    ...(S > 1 ? [cylX(s * 4.7, 5, 0.5, -14.4, -12.9, 'brass'), ...pipe([[-15.1, s * 4.7, 6.4], [-14.4, s * 4.7, 5]], 0.18, 'copper'), ...pipe([[-10.4, s * 5, FP + 0.35], [3.6, s * 5, FP + 0.35]], S > 2 ? 0.14 : 0.2, 'copper')] : []),
  ]),
];

export const mixed = (S = 4) => [...frames(S), ...boiler(S), ...splashers(S), ...cab(S)];
export const mixedTender = (S = 4) => britTender(S, TENDER);
export const mixedSmall = (phase = 0) => brighter([...mixed(1), ...motion({ ...MIXED, small: MIXED.small.map(([x, r]) => [x, r]), phase, yr: 4.25, spoke: 'lake', valve: false })]);
export const mixedTenderSmall = (phase = 0) => brighter([...mixedTender(1), ...both(s => TENDER.axles.map(x => spoked(x, s * 3.4, TENDER.r, phase * Math.PI * 2 * smallTurn(R, TENDER.r, 10), { spokes: 10, colour: 'lake', half: 0.5 })))]);
