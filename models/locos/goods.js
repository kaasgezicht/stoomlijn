// The 0-6-0 goods engine (PLAN §73) in the manner of the Caledonian's 812 class of 1899: bright blue lined in white over crimson
// frames, a round-topped firebox, a tall chimney with a rolled lip, a painted dome, a Westinghouse pump beside the boiler. Six small
// coupled wheels carry all its weight. Ours has its cylinders outside, with Walschaerts gear, so that there is something to see.
// S: pixels a world unit (1: the small sprites, with wheels). Origin: the middle of the frame at rail height, +x the front.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { fixedGear } from './gear.js';
import { motion, spoked, smallTurn } from './motion.js';
import { lining, chassis, lampOn, beam, steps, brakes, sandPipe, handrail, backhead, arched, numberPlate, doorRing, britTender, brighter } from './british.js';
import { both, side, rivets, pipe, around, turned, flaredBox, boxDoor, bust } from './plates.js';

const FP = 7.6, BZ = 11, RB = 3.75, R = 3.3, LIV = { paint: 'cal', edge: 'calD', line: 'white', val: 'claret' }, face = lining(LIV);
export const GOODS = { drivers: [-2, 5.2, -9.2], R, rc: 1.6, L: 8.2, cyl: [9.4, 12.9], cz: 4.4, rcyl: 1.45, yc: 5.4, link: [2.5, 6.6], yw: 3.6, spokes: 13, paint: 'cal', flute: 'calD', cylinder: 'soot', top: FP - 0.3, arm: 1.7, drop: 4 };
const TENDER = { ...LIV, FP: 6.4, H: 12.4, half: 11, axles: [-7.5, 0, 7.5], r: 2.6, text: 'C  R', ink: 'sigyellow', size: 2.5, seed: 11 };
export const GOODS_TENDER = { yw: 3.4, small: TENDER.axles.map(x => [x, TENDER.r, 10]), paint: 'cal' };

function boiler(S) {
  const f = S > 2, bands = [0.875, 5.125, 8.875], skin = X => { const b = Math.min(...bands.map(q => Math.abs(X - q))); return f ? (b < 0.13 ? 'white' : b < 0.38 ? 'calD' : 'cal') : b < (S > 1 ? 0.25 : 0.35) ? 'white' : 'cal'; };
  return [
    cylX(0, BZ, RB, -4, 9.8, skin),
    // the round-topped firebox, a little fatter than the boiler, straight sides down to the plate
    P([-8.9, -4.1, FP, -3.6, 4.1, BZ + 4.05], (X, Y, Z) => (Z > BZ ? Math.hypot(Y, Z - BZ) < 4.05 : Math.abs(Y) < 4.05), (X, Y, Z) => (X > -3.9 ? 'calD' : Math.abs(X + 4.15) < 0.15 && S > 1 ? 'white' : Z < BZ + 0.6 ? face(S, X, Z, -8.7, -4.4, FP + 0.5, BZ + 0.4) : 'cal'), (X, Y, Z) => (X > -3.85 ? [1, 0, 0] : [0, Y, Math.max(0, Z - BZ)])),
    flaredBox(9.6, 13, BZ, RB + 0.2, FP, 4.7, (X, Y, Z) => (f && Z > 9 && (rivets(Y + Z, X - 9.9, 0.75) || rivets(Y + Z, X - 12.7, 0.75)) ? 'rivet' : 'soot')), cylX(0, BZ, RB + 0.35, 12.7, 13.2, 'soot'), ...doorRing(S, 13.1, BZ, 3.2), ...boxDoor(13.1, BZ, 3.2, S, 'soot', 'bright', -1.3),
    // tall chimney with its rolled lip, painted dome, safety valves on the firebox, whistle
    turned(11.4, 0, [[BZ + 3.3, 2.2], [BZ + 4, 1.75], [BZ + 4.6, 1.35], [19, 1.16]], 'soot'), turned(11.4, 0, [[18.8, 1.25], [19.3, 1.45], [19.7, 1.85], [20.1, 1.85], [20.4, 1.6]], 'soot', 19.8), cylZ(11.4, 0, 1.1, 19.3, 19.8, 'coal'),
    turned(3.1, 0, [[BZ + 3.2, 2.3], [BZ + 3.9, 1.95], [BZ + 4.4, 1.8], [16.5, 1.8], [17.1, 1.6], [17.5, 1.15], [17.7, 0.5]], 'cal'), ...(S > 1 ? [turned(3.1, 0, [[BZ + 3.75, 2.15], [BZ + 4, 2.1]], 'calD')] : []),
    box(-7, -4.8, -1.25, 1.25, BZ + 3.7, BZ + 4.6, 'brass'), ...both(s => [cylZ(-5.9, s * 0.65, 0.42, BZ + 4.5, 16.9, 'brass'), cylZ(-5.9, s * 0.65, 0.55, 16.3, 16.7, 'copper')]), ...(S > 1 ? [box(-7.6, -5.8, -0.13, 0.13, 16.9, 17.15, 'bright'), cylZ(-7.9, 1.6, 0.25, 14.4, 17.4, 'brass'), cylZ(-7.9, 1.6, 0.4, 16.5, 17.3, 'brass')] : []),
    ...handrail(S, BZ, RB + 0.5, -8.6, 13.4, [12.3, 8, 4, 0, -3.8]),
    // the Westinghouse pump on the left, the reservoir of an oiler and the clack valve's pipe on the right
    cylZ(-0.8, 4.35, 0.8, FP, 9.4, 'soot'), cylZ(-0.8, 4.35, 0.45, 9.3, 9.9, 'bright'), cylZ(-0.8, 4.35, 0.75, 9.8, 11.4, 'calD'), cylZ(-0.8, 4.35, 0.88, 11.3, 11.6, 'brass'), ...(S > 1 ? pipe([[-0.8, 4.3, 11.6], [-0.8, 3.8, 12.6], [-5, 4.1, 12.9], [-8.6, 4.2, 12.9]], 0.16, 'copper') : []),
    ...both(s => (f ? [box(7.2, 8, ...side(s, 3.4, 4.3), 10.6, 11.5, 'brass'), ...pipe([[7.6, s * 4, 10.7], [7.4, s * 4.2, 9.2], [6.9, s * 4.3, FP]], 0.16, 'copper')] : [])),
  ];
}

function cab(S) {
  const x0 = -15, x1 = -8.7, ROOF = 17.6, f = S > 1, roof = Y => ROOF - 0.3 - (Y / 5.3) ** 2 * 1.8, eye = (Y, Z) => Math.hypot(Math.abs(Y) - 2.7, Z - 14.9);
  // the side is cut away in a quarter circle behind the driver's shoulder
  const back = Z => (Z < 11.6 ? x0 : x0 + 0.4 + 3.4 * Math.sqrt(Math.max(0, 1 - ((14.6 - Math.min(14.6, Z)) / 3) ** 2)));
  return [
    ...both(s => [
      P([x0, side(s, f ? 4.6 : 4.3, 4.9)[0], FP, x1, side(s, f ? 4.6 : 4.3, 4.9)[1], 16], (X, Y, Z) => X > back(Z), (X, Y, Z) => (f && (X < back(Z) + 0.25 || (Z < 11.6 && Z > 11.35 && X < x0 + 3)) ? 'brass' : Z < 11.4 ? face(S, X, Z, x0 + 0.4, x1 - 0.3, FP + 0.4, 11) : X > x0 + 3.9 ? face(S, X, Z, x0 + 4.1, x1 - 0.3, 11.4, 15.7, 0.4) : 'cal')),
      ...numberPlate(S, '828', (x0 + x1) / 2, s, 4.85, 9.6, 1.5), ...(f ? [...pipe([[x0 + 0.1, s * 5.15, FP + 0.5], [x0 + 0.1, s * 5.15, 13]], 0.15, 'bright'), ...bust(-13.2, s * 3.5, 10.6, s, s > 0 ? { cap: 'overall' } : {})] : []),
    ]),
    P([x1 - 0.3, -4.9, FP, x1, 4.9, ROOF], (X, Y, Z) => Z < roof(Y), (X, Y, Z) => { const e = eye(Y, Z); return e < 0.95 ? 'glass' : e < 1.3 ? 'brass' : f && Math.abs(Z - roof(Y) + 0.55) < 0.13 ? 'white' : 'cal'; }),
    ...arched(S, x0 - 0.7, x1 + 0.6, 5.4, ROOF, 1.9, { vent: -12 }), box(x0, x1, -4.6, 4.6, FP, 9, 'wood'), backhead(-10.1, x1 - 0.3, 3, 8.9, 14.4), ...both(s => [cylZ(x0 + 0.4, s * 4.4, 0.16, 11, 16, 'bright')]),
  ];
}

const frames = S => [
  ...chassis(S, -15, 13.8, FP, LIV), ...beam(S, 14.4, 1, FP, { len: 2.1 }), ...lampOn(S, 13.7, 0, FP, 1), ...lampOn(S, 13.7, -3.9, FP, 1), box(-15.9, -15, -0.5, 0.5, 3.6, 4.6, 'iron'), box(-15.4, -14.8, -4.6, 4.6, 4.2, FP, 'soot'),
  ...steps(-14.9, -13.5, FP), ...brakes(GOODS.drivers, R, FP, 'claret'), ...(S > 1 ? [...sandPipe(5.2, R, FP), ...sandPipe(-2, R, FP)] : []),
  P([-8.8, -4.2, 4, -3.8, 4.2, FP], (X, Y, Z) => Math.abs(Y) < 4.1 - (FP - Z) * 0.6, 'soot'),
  ...both(s => [
    // sandbox ahead of the leading wheel, tool box, springs over the axles seen through the frames
    box(5.6, 7, ...side(s, 3.3, 4.7), FP, 9.1, (X, Y, Z) => (S > 1 && s * Y > 4.45 && (Z > 8.85 || X < 5.85 || X > 6.75) ? 'calD' : 'cal')), cylZ(6.3, s * 4, 0.42, 9.1, 9.45, 'brass'), ...(s > 0 ? [] : [box(-2.6, 0.8, -4.8, -4, FP, 8.8, (X, Y, Z) => (S > 1 && Z > 8.55 ? 'calD' : 'cal'))]),
    P([12.8, side(s, 2.9, 3.4)[0], FP, 13.9, side(s, 2.9, 3.4)[1], 9.4], (X, Y, Z) => Z < FP + 1.9 - 1.8 * Math.sqrt(Math.max(0, 1 - ((13.9 - X) / 1.2) ** 2)), 'soot'),
    ...(S > 1 ? [cylX(s * 4.7, 5.2, 0.5, -13.2, -11.8, 'brass'), ...pipe([[-13.6, s * 4.7, 6.6], [-13.2, s * 4.7, 5.2]], 0.18, 'copper'), ...pipe([[-11.8, s * 4.7, 5.2], [-10.8, s * 4.8, 6]], S > 2 ? 0.14 : 0.2, 'copper')] : []),
    ...(S > 2 ? pipe([...around(-3.75, BZ, 4.1, s * 88, s * 92, 1)], 0.1, 'calD') : []),
  ]),
];

export const goods = (S = 4) => [...frames(S), ...boiler(S), ...cab(S), ...(S > 1 ? fixedGear(GOODS) : [])];
export const goodsTender = (S = 4) => britTender(S, TENDER);
export const goodsSmall = (phase = 0) => brighter([...goods(1), ...motion({ ...GOODS, phase, yr: 4.25, paint: 'soot', spoke: 'cal' })]);
export const goodsTenderSmall = (phase = 0) => brighter([...goodsTender(1), ...both(s => TENDER.axles.map(x => spoked(x, s * 3.4, TENDER.r, phase * Math.PI * 2 * smallTurn(R, TENDER.r, 10), { spokes: 10, colour: 'cal', half: 0.5 })))]);
