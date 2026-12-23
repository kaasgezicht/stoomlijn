// The Bavarian S 3/6 of 1908, number 3673 (PLAN §72), after photographs of the two that are left: Maffei's four-cylinder express
// engine. A long green boiler lined in white with a pointed smokebox door, a tall chimney with a wide black lip, two fat domes close
// together, big lined cylinder casings, the inner cylinders' covers under the smokebox, a cab with a wedge front. Its two outer
// cylinders drive the middle axle. S: pixels a world unit (1: the small sprites, with wheels).
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { fixedGear } from './gear.js';
import { rod, cylY, motion, spoked, smallTurn } from './motion.js';
import { both, side, every, rivets, letters, textWidth, pipe, around, panel, turned, bust, coalHeap } from './plates.js';

const BZ = 12.7, RB = 4.05, FP = 9, NUM = '3673', ink = letters('3 6 7 3'), NW = textWidth('3 6 7 3') * 1.5;
export const S36 = { drivers: [-2.2, 6, -10.4], R: 4.05, rc: 1.7, L: 10.6, cyl: [11.7, 15.4], cz: 4.8, rcyl: 1.95, yc: 5.4, link: [3.2, 7], yw: 3.6, small: [[17, 2, 9], [11.8, 2, 9], [-16.4, 2.5, 10]], spokes: 15, paint: 'bav', flute: 'bavD', cylinder: 'soot' };
export const S36_TENDER = { yw: 3.5, small: [-7.4, -2.6, 2.8, 7.6].map(x => [x, 2.2, 9]), paint: 'bav' };
const at = (Y, Z) => Math.hypot(Y, Z - BZ), LINE = 'white';
const lined = (S, u, v, ...a) => (S > 1 ? panel(u, v, ...a, 'bav', 'bavD', LINE, 0.25, 0.7) : u < a[0] || u > a[1] || v < a[2] || v > a[3] ? 'bavD' : 'bav');

function boiler(S) {
  const f = S > 2, bands = [-6.375, -2.625, 1.125, 11.125], skin = X => { const b = Math.min(...bands.map(q => Math.abs(X - q))); return b < (f ? 0.13 : S > 1 ? 0.2 : 0.26) ? LINE : b < 0.4 ? 'bavD' : 'bav'; };
  return [
    cylX(0, BZ, RB, -8, 16.6, (X, Y, Z) => (f && X > 11 && (rivets(Math.atan2(Y, Z - BZ) * RB, X - 11.6) || rivets(Math.atan2(Y, Z - BZ) * RB, X - 15.8)) ? 'bavD' : skin(X))),
    // the firebox, wider below, ends in the cab's wedge
    P([-13.6, -4.7, 8, -7.8, 4.7, BZ + RB], (X, Y, Z) => (Z > BZ ? at(Y, Z) < RB : Math.abs(Y) < RB + (BZ - Z) * 0.13), (X, Y, Z) => (f && rivets(Z, X + 8.3) ? 'bavD' : Math.abs(X + 10.9) < 0.13 ? 'bavD' : 'bav'), (X, Y, Z) => (Z > BZ ? [0, Y, Z - BZ] : [0, Math.sign(Y), 0.1])),
    // smokebox ring with its clamps, and the pointed door
    cylX(0, BZ, RB + 0.2, 16.4, 17.1, (X, Y, Z) => (X < 16.65 ? LINE : 'bav')),
    P([17, -3.65, BZ - 3.65, 20.2, 3.65, BZ + 3.65], (X, Y, Z) => { const d = at(Y, Z); return d <= 3.65 && X <= 17.2 + 2.9 * (1 - d / 3.75) ** 0.94; }, 'soot', (X, Y, Z) => { const d = at(Y, Z) || 1; return d < 0.35 ? [1, 0, 0] : [1.05, Y / d, (Z - BZ) / d]; }),
    ...(f ? Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) * Math.PI / 8, y = 3.72 * Math.cos(a), z = BZ + 3.72 * Math.sin(a); return box(17, 17.5, y - 0.2, y + 0.2, z - 0.2, z + 0.2, 'rivet'); }) : []),
    cylX(-1.9, BZ + 0.9, 0.85, 18, 19.9, 'soot'), cylX(-1.9, BZ + 0.9, S > 1 ? 0.65 : 0.85, 19.8, 20.2, 'lamp'), ...(f ? [cylX(-1.9, BZ + 0.9, 0.98, 19.6, 19.85, 'bright')] : []),            // the third lamp, on the door
    // chimney, wide black lip
    turned(13.6, 0, [[BZ + 3.4, 1.9], [BZ + 4.1, 1.5], [BZ + 4.5, 1.32], [19.4, 1.32]], 'bav'), turned(13.6, 0, [[19.3, 1.45], [19.7, 1.5], [20.1, 2.05], [20.4, 2.1], [20.6, 1.9]], 'soot', 20.1), cylZ(13.6, 0, 1.2, 19.8, 20.2, 'coal'),
    // sand and steam domes, close together; the safety valves' little drum behind
    ...[[4.4, 2.05], [-0.4, 1.85]].map(([x, r]) => turned(x, 0, [[BZ + 3, r + 0.2], [BZ + 3.9, r], [18.6, r], [18.85, r - 0.2], [19, r - 0.5]], 'bav')), ...(f ? [[4.4, 2.05], [-0.4, 1.85]].map(([x, r]) => turned(x, 0, [[18.2, r + 0.1], [18.4, r + 0.1]], 'bavD')) : []),
    turned(-5, 0, [[BZ + 3.6, 1.1], [18.1, 1.05], [18.3, 0.9]], 'bavD', 17.8), ...both(s => [cylZ(-5, s * 0.4, 0.28, 17.6, 18.7, 'brass')]),
    ...(S > 1 ? [cylX(-1.7, 17.2, 0.5, 9.4, 11.2, 'soot'), cylZ(10.3, -1.7, 0.32, 16.4, 17.9, 'brass'), cylZ(-8.6, 1.4, 0.3, 16.4, 18, 'brass')] : []),                                    // turbo generator, whistle
    ...both(s => [
      ...(S > 1 ? [...pipe([[16.4, s * 3.3, BZ + 2.9], [-8.6, s * 3.3, BZ + 2.9]], 0.14, 'rivet'), ...[14.6, 8.6, 3.6, -1.4, -6.4].map(x => box(x - 0.14, x + 0.14, ...side(s, 2.7, 3.45), BZ + 2.7, BZ + 3.1, 'rivet'))] : []),
      // number plate, feed pump and pipes along the side
      box(2, 2 + NW + 0.7, ...side(s, RB - 0.5, RB + 0.2), BZ - 1.4, BZ + 1.5, (X, Y, Z) => { const u = s > 0 ? X - 2.375 : 2.375 + NW - X; return f ? (ink(u / 1.5, (Z - BZ + 0.87) / 1.5) ? 'brass' : u < -0.125 || u > NW + 0.125 || Z < BZ - 1.15 ? 'brass' : 'coal') : every(X, 1, 0.5) && Z > BZ - 0.8 && Z < BZ + 0.9 ? 'brass' : 'coal'; }),
      ...pipe([[-12.6, s * 4.9, 10.4], [1, s * 4.75, 10.4], [2.4, s * 4.6, 9.4]], 0.26, 'soot'), ...(f ? pipe([[-10.6, s * 4.9, 9.7], [6, s * 4.9, 9.7]], 0.15, 'copper') : []),
      cylZ(-1.2, s * 4.8, 0.55, FP, 11.5, 'soot'), cylZ(-1.2, s * 4.8, 0.65, 10.5, 10.8, 'brass'), ...(S > 1 ? [box(3.6, 5.2, ...side(s, 4.3, 5.2), FP, 10.3, 'soot'), cylZ(4.4, s * 4.75, 0.35, 10.2, 11, 'brass')] : []),
      ...(f ? [8, -3.8].flatMap(x => pipe([...around(x, BZ, RB + 0.05, s * 28, s * 95, 7), [x + 0.4, s * 4.3, FP]], 0.13, 'bavD')) : []),
    ]),
  ];
}

/** The front: inner cylinder covers with their tail rods, casings of the outer ones, a low platform, stays, lamps, beam. */
function front(S) {
  const f = S > 2;
  return [
    P([10.6, -4.6, 6.4, 17.6, 4.6, BZ - 2.4], (X, Y, Z) => at(Y, Z) > RB - 0.4 && X < 17.6 - (Z - 6.4) * 0.12, 'soot'),                                                  // saddle
    ...both(s => [
      cylX(s * 1.45, 7.7, 1.25, 17.4, 18, 'iron'), cylX(s * 1.45, 7.7, 0.95, 17.9, 18.25, 'bright'), cylX(s * 1.45, 7.7, 0.32, 18.2, 19.8, 'bright'), cylX(s * 4, 7.7, 1.15, 17.2, 17.9, 'soot'), cylX(s * 4, 7.7, 0.5, 17.8, 18.2, 'iron'),
      // casing
      P([11.4, side(s, 5.2, 7.4)[0], 3, 15.7, side(s, 5.2, 7.4)[1], FP + 0.2], (X, Y, Z) => s * Y < 7.3 - Math.max(0, Z - 7) ** 2 * 0.28 - Math.max(0, 4 - Z) ** 2 * 0.6, (X, Y, Z) => (f && X > 13.1 && X < 14.3 && Z > 6 && Z < 7 ? (X < 13.3 || X > 14.1 || Z < 6.2 || Z > 6.8 ? 'brass' : 'coal') : s * Y > 6.5 ? lined(S, X, Z, 11.7, 15.4, 3.6, 8.7) : 'soot'), (X, Y, Z) => (X > 15.45 ? [1, 0, 0] : X < 11.65 ? [-1, 0, 0] : [0, s, Z > 7 ? (Z - 7) * 0.5 : Z < 4 ? -0.6 : 0])),
      cylX(s * 5.4, 4.8, 1.8, 15.6, 16, 'iron'), cylX(s * 5.4, 4.8, 1.2, 15.9, 16.3, 'bright'), cylX(s * 5.4, 4.8, 0.35, 16.2, 17.6, 'bright'), cylX(s * 5.2, 7.7, 1.15, 15.6, 16.2, 'soot'),                  // covers and the tail rod
      // running plate, high over the wheels, a pale sloping plate where it steps up to the smokebox
      box(-13.6, 10.6, ...side(s, 3, 5.4), FP - 0.3, FP, 'soot'), box(-13.6, 10.6, ...side(s, 5.3, 5.55), FP - 0.6, FP, (X, Y, Z) => (S > 1 && Z > FP - 0.25 ? 'bright' : 'soot')), box(10.4, 16, ...side(s, 3.4, 5.6), FP, FP + 0.25, 'soot'),
      P([9.2, side(s, 3.4, 5.3)[0], FP, 12.8, side(s, 3.4, 5.3)[1], 13.4], (X, Y, Z) => Math.abs((Z - FP) - (X - 9.4) * 1.35) < 0.45 && s * Y < 5.35 - (Z - FP) * 0.16, 'bav', () => [-0.7, 0, 0.7]),
      P([11.8, side(s, 3.3, 3.9)[0], FP, 15.8, side(s, 3.3, 3.9)[1], 11], null, 'bavD'),
      ...pipe([[17.2, s * 2.9, BZ - 2.4], [20, s * 3.3, 6.4]], S > 1 ? 0.22 : 0.35, 'soot'),                                                                             // stays
      cylX(s * 3.5, 8, 0.95, 19, 20, 'soot'), cylX(s * 3.5, 8, S > 1 ? 0.72 : 0.9, 19.9, 20.35, 'lamp'), ...(f ? [cylX(s * 3.5, 8, 1.05, 19.75, 19.95, 'bright'), turned(19.5, s * 3.5, [[8.8, 0.45], [9.2, 0.4], [9.3, 0.2], [9.7, 0.3], [9.9, 0.15]], 'brass')] : []), box(19.2, 19.8, ...side(s, 3.1, 3.9), 6.3, 7.2, 'soot'),
      cylX(s * 3.6, 5.1, 0.9, 20.2, 20.6, 'soot'), cylX(s * 3.6, 5.1, 0.6, 20.5, 21.5, 'soot'), cylX(s * 3.6, 5.1, 1.35, 21.4, 21.8, 'bright'),
      rod(19.8, 3.6, 19.3, 0.7, ...side(s, 3.1, 3.5), 0.28, 'soot'), ...pipe([[20.3, s * 1.5, 4.7], [20.9, s * 1.5, 4.2], [20.8, s * 1.4, 2.6]], f ? 0.2 : 0.3, 'coal'),
      ...(f ? pipe([[16.8, s * 4.9, 6.4], [16.8, s * 4.9, 12.2], [16.9, s * 4.2, 13]], 0.13, 'bright') : []),                                                                                 // the long grab iron
    ]),
    box(15.4, 20, -4.9, 4.9, 6, 6.35, (X, Y) => (f && every(X, 0.5) && every(Y + (every(X, 1) ? 0.5 : 0), 1) ? 'rivet' : 'soot')), box(19.7, 20.3, -5.1, 5.1, 3.9, 6.3, (X, Y, Z) => (f && X > 20.1 && (rivets(Y, Z - 6) || rivets(Y, Z - 4.2)) ? 'rivet' : 'soot')),
    box(20.2, 21, -0.3, 0.3, 4.7, 5.5, 'iron'), ...pipe([[21, 0, 5.1], [21.2, 0, 4.2], [20.8, 0, 2.8]], 0.22, 'bright'),
  ];
}

/** The cab: a wedge in front, an oval window in it, a plain window in the side, an arched roof with a ventilator. */
function cab(S) {
  const x0 = -20, x1 = -14.6, nose = Y => x1 + 2.6 * (1 - Math.abs(Y) / 5), top = Y => 18.6 - (Y / 5.2) ** 2 * 2.3, f = S > 2;
  const win = (X, Z) => X > -19.2 && X < -15.7 && Z > 12.3 && Z < 15.2, edge = (X, Z) => X < -18.95 || X > -15.95 || Z < 12.55 || Z > 14.95;
  return [
    ...both(s => [
      box(x0, x1, ...side(s, S > 1 ? 4.7 : 4.4, 5), 7, 16.6, (X, Y, Z) => (win(X, Z) ? (edge(X, Z) ? 'brass' : X > -17.5 ? (X < -17.25 ? 'brass' : 'glass') : null) : Z > 16.3 ? 'bavD' : Z < 12 ? lined(S, X, Z, x0 + 0.4, x1 - 0.4, 7.4, 11.8) : Z > 15.5 || X < x0 + 0.4 || X > x1 - 0.4 ? 'bav' : 'bav')),
      ...pipe([[x0 + 0.1, s * 5.2, 7.4], [x0 + 0.1, s * 5.2, 14.6]], 0.16, 'bright'), ...(f ? [box(-17.8, -16.8, ...side(s, 5, 5.15), 9.2, 10.2, (X, Y, Z) => (every(Z, 0.5) ? 'brass' : 'coal'))] : []), ...(S > 1 ? bust(-18.3, s * 4.2, 11.4, s, s > 0 ? { cap: 'overall' } : {}) : []),
      box(-19.9, -18.5, ...side(s, 4.7, 5.6), 2.9, 3.2, 'soot'), box(-19.9, -18.5, ...side(s, 4.7, 5.6), 5, 5.3, 'soot'), box(-19.9, -19.6, ...side(s, 4.7, 5), 2.9, 7, 'soot'), box(-18.8, -18.5, ...side(s, 4.7, 5), 2.9, 7, 'soot'),
    ]),
    P([x1 - 0.4, -5, FP - 1.6, x1 + 2.7, 5, 18.6], (X, Y, Z) => X < nose(Y) && X > nose(Y) - 0.5 && Z < top(Y), (X, Y, Z) => { const e = Math.hypot((Math.abs(Y) - 3.55) * 1.15, Math.max(0, Math.abs(Z - 14.6) - 0.6)); return e < 0.95 ? 'glass' : e < 1.25 ? 'white' : 'bav'; }, (X, Y) => [1, Math.sign(Y) * 0.55, 0]),
    P([x0 - 1, -5.4, 15.5, x1 + 2.9, 5.4, 19], (X, Y, Z) => Z < top(Y) + 0.35 && Z > top(Y) - 0.1 && X < nose(Y) + 0.3, (X, Y) => (Math.abs(Y) > 5.1 || X > nose(Y) ? 'bavD' : f && (rivets(Y, X + 17.4) || rivets(Y, X + 14.8)) ? 'rivet' : 'black'), (X, Y) => [0, Y * 0.9, 5]),
    box(-19, -15.4, -1.8, 1.8, 18.7, 19.4, 'soot'), box(-19.2, -15.2, -2, 2, 19.3, 19.6, (X, Y) => (f && (X < -18.95 || X > -15.45 || Math.abs(Y) > 1.75 || Math.abs(X + 17.25) < 0.13) ? 'rivet' : 'black')),
    box(x0, x1, -4.7, 4.7, 7, 8.6, 'wood'), box(-15.4, x1, -2.8, 2.8, 8.4, 15.4, (X, Y, Z) => (Math.abs(Y) < 0.9 && Z > 9.6 && Z < 11.2 ? 'fire' : Math.hypot(Y - 1.3, Z - 13.6) < 0.6 || Math.hypot(Y + 1.1, Z - 13.9) < 0.5 ? 'white' : Math.abs(Z - 12.3) < 0.15 ? 'brass' : 'soot')),
  ];
}

function frames(S) {
  const f = S > 2, o = S36;
  return [
    box(-20, 20, -2.5, 2.5, 3, 7.4, 'coal'), P([-15.4, -4.6, 4.6, -7.8, 4.6, 9], (X, Y, Z) => Math.abs(Y) < 4.6 - Math.max(0, 7.4 - Z) * 0.9 && X > -15.4 + (9 - Z) * 0.3, (X, Y, Z) => (Math.abs(Y) > 3.4 ? 'bavD' : 'coal')),
    box(12.4, 16.6, -3.05, 3.05, 1.7, 2.6, 'coal'),
    ...both(s => [
      ...[...o.drivers].flatMap(x => [P([x - 4.8, side(s, 3.1, 3.9)[0], 2.6, x - 3.9, side(s, 3.1, 3.9)[1], 5.6], (X, Y, Z) => { const d = Math.hypot(X - x, Z - o.R); return d > 4.15 && d < 4.75; }, 'rivet')]),
      ...pipe([[-14, s * 2.9, 2], [6, s * 2.9, 2]], 0.2, 'soot'), cylX(s * 4.1, 5.4, 1.1, -19.6, -17, 'soot'), ...(f ? [-18.9, -17.7].map(x => cylX(s * 4.1, 5.4, 1.2, x - 0.12, x + 0.12, 'rivet')) : []),
      ...[[-6.4, 7.6], [1.9, 7.4], [10, 7.4]].map(([x, z]) => P([x - 0.6, side(s, 3, 5.2)[0], z, x + 0.6, side(s, 3, 5.2)[1], FP - 0.2], (X, Y, Z) => Math.abs(X - x) < 0.25 + (Z - z) * 0.25 && s * Y > 5 - (Z - z) * 1.3, 'soot')),
      ...(f ? [[10.2, 1.4]].flatMap(([x, z]) => [box(x - 2.4, x + 0.2, ...side(s, 5.4, 6.2), z + 0.9, z + 1.15, 'soot'), box(x - 0.2, x + 0.1, ...side(s, 5.4, 5.7), z + 0.9, 4.6, 'soot')]) : []),                                         // the step before the wheels
    ]),
  ];
}
export const s36 = (S = 4) => [...frames(S), ...boiler(S), ...front(S), ...cab(S), ...(S > 1 ? fixedGear(S36) : [])];

export function s36Tender(S = 4) {
  const F = 11, H = 12.6, TOP = 16.4, f = S > 2, name = letters('K.BAY.STS.B.'), W = textWidth('K.BAY.STS.B.');
  return [
    box(-F, F, -2.4, 2.4, 2.9, 5.6, 'coal'), box(-F - 0.4, F + 0.4, -4.9, 4.9, 5.5, 6, 'soot'),
    box(-F, F - 0.4, -5, 5, 6, H, (X, Y, Z) => {
      if (Z > H - 0.25) return Math.abs(Y) > 4.75 ? 'rivet' : 'soot'; if (X < 0.3 - F) return lined(S, Y, Z, -4.6, 4.6, 6.4, H - 0.5); if (X > F - 0.7) return 'soot';
      const u = Y > 0 ? X + W / 2 : W / 2 - X; if (f && name(u, Z - 9.2)) return 'white'; if (S === 2 && Math.abs(X) < W / 2 && Z > 9.4 && Z < 10 && every(X, 1, 0.5)) return 'white';
      return X > F - 1.6 ? 'soot' : lined(S, X, Z, 0.5 - F, F - 2.1, 6.4, H - 0.5);
    }),
    // the bunker: high plain plates with stays
    ...both(s => [box(-5.6, F - 0.8, ...side(s, 3.7, 4), H, TOP, (X, Y, Z) => (f && (rivets(X, Z - TOP + 0.3) || rivets(X, Z - H - 0.4)) ? 'rivet' : 'soot')), ...[-4.6, -1, 2.6, 6.2, 9.4].map(x => P([x - 0.18, side(s, 3.9, 4.8)[0], H, x + 0.18, side(s, 3.9, 4.8)[1], TOP], (X, Y, Z) => s * Y < 4 + (TOP - Z) * 0.22, 'rivet')),
      cylX(s * 3.6, 5.1, 0.9, -F - 0.9, -F - 0.5, 'soot'), cylX(s * 3.6, 5.1, 0.6, -F - 1.7, -F - 0.8, 'soot'), cylX(s * 3.6, 5.1, 1.35, -F - 2, -F - 1.6, 'bright'), cylX(s * 3.6, 8, 0.85, -F - 0.7, -F, 'soot'), cylX(s * 3.6, 8, 0.65, -F - 0.9, -F - 0.6, 'lamp'),
      ...(S > 1 ? pipe([[F - 0.5, s * 5.2, 6.4], [F - 0.5, s * 5.2, H + 0.4]], 0.15, 'bright') : []), box(F - 1.9, F - 0.4, ...side(s, 4.9, 5.5), 2.9, 3.2, 'soot'), box(F - 0.7, F - 0.4, ...side(s, 4.9, 5.2), 2.9, 5.6, 'soot'),
      ...[-5, 5.2].flatMap(c => [P([c - 4.1, side(s, 4, 4.35)[0], 2.4, c + 4.1, side(s, 4, 4.35)[1], 4.6], (X, Y, Z) => { const u = Math.abs(X - c); return u < 1.2 ? Z > 2.4 : u < 3.4 ? Z > 3.4 : Z > 2.9; }, 'soot'),
        ...[c - 2.4, c + 2.4].flatMap(x => [box(x - 0.7, x + 0.7, ...side(s, 4.1, 4.8), 1.5, 3, 'soot'), box(x - 0.42, x + 0.42, ...side(s, 4.7, 4.95), 1.75, 2.65, 'bright'), rod(x - 1.5, 3.4, x, 3.8, ...side(s, 4.3, 4.75), 0.24, 'rivet'), rod(x + 1.5, 3.4, x, 3.8, ...side(s, 4.3, 4.75), 0.24, 'rivet')])]),
    ]),
    box(-6, -5.6, -4, 4, H, TOP, 'soot'), box(F - 1.1, F - 0.8, -4, 4, H, TOP - 1.4, 'soot'), ...coalHeap(-5.5, F - 1.1, 3.6, H, TOP + 1.1, 7),
    box(-10, -7, -1.7, 1.7, H, H + 0.7, 'soot'), cylZ(-8.5, 0, 0.9, H + 0.6, H + 1.1, 'rivet'), box(-F - 0.6, -F, -5, 5, 3.8, 6.2, 'soot'), box(-F - 1.2, -F - 0.6, -0.3, 0.3, 4.7, 5.5, 'iron'), ...pipe([[-F - 1.2, 0, 5], [-F - 1.3, 0, 4.1], [-F - 1, 0, 2.9]], 0.22, 'bright'), box(F, F + 0.8, -0.5, 0.5, 3.6, 4.6, 'iron'),
  ];
}

/** The small sprites: the same with their wheels at a phase of the driving wheels' turn. */
export const s36Small = (phase = 0) => [...s36(1), ...motion({ ...S36, small: S36.small.map(([x, r]) => [x, r]), phase, yr: 4.25, paint: 'soot', spoke: 'bav' })];
export const s36TenderSmall = (phase = 0) => [...s36Tender(1), ...both(s => S36_TENDER.small.map(([x, r]) => spoked(x, s * 3.5, r, phase * Math.PI * 2 * smallTurn(S36.R, r, 10), { spokes: 10, colour: 'bav', half: 0.5 })))];
