// The DR class 01 (PLAN §55, §59, animated), after 01 118: a 4-6-2 with a long black boiler, a wide smokebox door with its
// handwheel and yellow number between big smoke deflectors with a grey upper band, a short wide chimney, low long domes, a red-edged
// running plate that slopes down at the front, tall red wheels, a red air tank under the cab, and a boxy tender on two red bogies.
// phase: 0..1 of a driving-wheel turn (8 are baked). fine: the double-density version, with what is too small for the other.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { motion, rod, spoked, smallTurn } from './motion.js';
import { fixedGear } from './gear.js';

const R = 4.4, AXLES = [-1.6, 7.4, -10.6], BZ = 13.3;           // the driven one first; the boiler's axis
/** Its running gear for gear.js: the closest zoom draws that for the exact position of the wheels (PLAN §69). */
export const GEAR = { drivers: AXLES, R, rc: 1.9, L: 11, cyl: [13.3, 17.6], cz: 5, rcyl: 1.75, yc: 5.4, link: [3.1, 7.3], yw: 3.6, small: [[12.9, 1.8, 9], [18, 1.8, 9], [-17.3, 2.3, 11]] };
export const TENDER_GEAR = { yw: 3.5, small: [-7.8, 7.6].flatMap(c => [c - 2.6, c + 2.6]).map(x => [x, 2.2, 10]) };
const both = f => [1, -1].flatMap(f), side = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
const every = (v, n, w = 0.25) => ((v % n) + n) % n < w;
/** A low dome, longer than wide, with a flat top and a small foot. */
const dome = (x, half, r, top, m = 'soot') => P([x - half - r, -r, BZ + 3, x + half + r, r, top], (X, Y, Z) => {
  const d = Math.hypot(Math.max(0, Math.abs(X - x) - half), Y); return d <= r - Math.max(0, Z - top + 0.6) * 0.9;
}, m);

function front(fine) {
  const door = 19;
  const plate = (X, Y, Z) => (fine && Math.abs(Z - 11.1) < 0.4 && !every(Y + 1.75, 0.75, 0.25) && Math.abs(Y) > 0.12 ? 'sigyellow' : fine ? 'soot' : 'sigyellow');
  return [
    cylX(0, BZ, 4.55, 12.4, 18.3, 'soot'), cylX(0, BZ, 4.7, 18.1, 18.6, 'ash'), cylX(0, BZ, 4.3, 18.6, door, (X, Y, Z) => (Math.hypot(Y, Z - BZ) > 3.9 ? 'ash' : 'soot')),      // smokebox, its ring, the door
    ...(fine ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i + 0.5) * Math.PI / 4, y = 4.15 * Math.cos(a), z = BZ + 4.15 * Math.sin(a); return box(door, door + 0.3, y - 0.25, y + 0.25, z - 0.25, z + 0.25, 'iron'); }) : []),       // its clamps
    P([door, -1.1, BZ - 1.1, door + 0.5, 1.1, BZ + 1.1], (X, Y, Z) => { const d = Math.hypot(Y, Z - BZ); return d <= 1.1 && (d > 0.75 || Math.abs(Y) < 0.18 || Math.abs(Z - BZ) < 0.18); }, 'steel'),                              // handwheel
    ...(fine ? [box(door, door + 0.25, 1.4, 3.4, BZ + 0.1, BZ + 0.4, 'iron'), box(door, door + 0.25, -3.4, -1.4, BZ + 0.1, BZ + 0.4, 'iron')] : []),
    box(door, door + 0.4, -1.75, 1.75, 10.5, 11.7, plate),                                               // 01 118
    cylX(0, 16.1, 0.85, door, door + 0.8, 'soot'), cylX(0, 16.1, 0.65, door + 0.5, door + 1, 'lamp'),         // the upper lamp
    P([17.6, -3.8, 7, 19.6, 3.8, 9.4], (X, Y, Z) => X - 17.6 <= (9.4 - Z) * 0.85, 'soot'),                    // apron under the door
    ...both(s => [cylX(s * 3.7, 8, 0.95, 19.5, 20.2, 'soot'), cylX(s * 3.7, 8, 0.7, 20, 20.5, 'lamp')]),       // lamps on the beam
    box(19.5, 20.4, -5.2, 5.2, 3.3, 6.9, 'verm'), box(19.3, 20.4, -5.2, 5.2, 6.7, 7, 'soot'),
    ...both(s => [cylX(s * 3.4, 5, 0.6, 20.4, 21.3, 'verm'), cylX(s * 3.4, 5, 1.3, 21.3, 21.8, 'soot')]),
    box(20.4, 21.4, -0.3, 0.3, 4.2, 5.1, 'iron'), ...(fine ? [box(20.4, 20.8, -1.4, -1.1, 2, 5, 'soot'), box(20.4, 20.8, 1.1, 1.4, 2, 5, 'soot')] : []),       // hook, brake hoses
    ...both(s => [rod(19.4, 4, 18.9, 1, ...side(s, 3, 3.5), 0.35, 'verm')]),                                  // guard irons
  ];
}

/** The deflectors: plates that stand off the smokebox, black with a grey band on top, their seams showing. */
const deflectors = fine => both(s => [
  P([11.8, side(s, 5.15, 5.6)[0], 7.2, 19.7, side(s, 5.15, 5.6)[1], 17.4], (X, Y, Z) => {
    if (Z < 9.3) return X > 17.7 + (9.3 - Z) * 0.55;                                                         // down to the beam along the sloping plate
    const cx = X > 18.7 ? X - 18.7 : X < 12.8 ? 12.8 - X : 0, cz = Z > 16.4 ? Z - 16.4 : 0; return cx * cx + cz * cz <= 1;       // round upper corners
  }, (X, Y, Z) => (Z > 9.3 && fine && (Math.abs(X - 14.2) < 0.13 || Math.abs(X - 16.6) < 0.13) ? 'coal' : Z > 14 ? 'band' : 'soot')),
  ...[13, 18].map(x => box(x, x + 0.4, ...side(s, 3.4, 5.2), 14.6, 15, 'iron')),
]);

function boiler(fine) {
  const seams = [-6.6, -2.2, 2.4, 7.2, 12.2];
  const m = X => (seams.some(b => Math.abs(X - b) < (fine ? 0.14 : 0.25)) ? 'ash' : 'soot');
  return [
    cylX(0, BZ, 4.4, -8.4, 12.6, m), box(-13.8, -8, -4.4, 4.4, 9.2, BZ + 0.4, 'soot'), cylX(0, BZ + 0.1, 4.5, -13.8, -8, m),          // boiler, firebox
    cylZ(15.4, 0, 1.75, 17, 20.6, 'soot'), cylZ(15.4, 0, 2.15, 17.3, 18, 'soot'), cylZ(15.4, 0, 2.05, 20.1, 20.8, 'ash'), cylZ(15.4, 0, 1.4, 20.2, 20.9, 'coal'),       // chimney
    dome(9.4, 0.7, 1.7, 19.1), cylZ(3.4, 0, 2.1, 17, 18.8, 'soot'), cylZ(3.4, 0, 1.7, 18.6, 19.4, 'soot'), dome(-2.4, 1.1, 1.5, 18.8),                             // sand, steam, sand
    box(5.8, 6.9, -1.2, 1.2, 17.2, 18.4, 'iron'),                                                          // feed valve
    ...[-0.9, 0.9].map(y => cylZ(-9.6, y, 0.45, 17.4, 19, 'brass')), cylZ(-12.2, 1.6, 0.4, 17, 19, 'brass'),       // safety valves, whistle
    ...both(s => [
      cylX(s * 4.5, BZ + 1.5, 0.25, -13.6, 12.4, 'steel'),                                                   // handrail
      rod(5.6, 17.2, 3.2, 10, ...side(s, 4.2, 4.7), 0.25, 'ash'), rod(6.2, 17.2, 10.6, 10.2, ...side(s, 4.2, 4.7), 0.25, 'ash'),       // pipes from the feed valve
      cylX(s * 4.9, 11, 0.32, -13.4, 3.2, 'steel'), box(2.4, 3.4, ...side(s, 4.4, 5.2), 9.6, 11.6, 'iron'),         // reversing rod and its stand
      ...(fine ? [-12.4, -11.2, -10, -8.8].map(x => box(x, x + 0.6, ...side(s, 2.9, 3.6), BZ + 3, BZ + 3.5, 'iron')) : []),      // washout plugs
      cylZ(-6, s * 4.7, 0.9, 9.4, 12.6, 'iron'),                                                           // pump
    ]),
  ];
}

function cab(fine) {
  const wall = (X, Y, Z) => {
    if (Math.abs(Y) > 4.7) {
      const w = X > -18.8 && X < -14.6 && Z > 12.3 && Z < 16.1;
      if (w) return X < -18.5 || X > -14.9 || Z < 12.6 || Z > 15.8 ? 'ash' : Math.abs(X + 16.7) < 0.2 ? 'soot' : 'glass';
      if (X > -18.2 && X < -15.4 && Z > 10 && Z < 11) return fine && (Z < 10.25 || Z > 10.75 || every(X, 0.75)) ? 'soot' : 'sigyellow';      // 01 118
      if (fine && (Z < 9.2 || X > -13.9)) return every(X + Z, 1) ? 'iron' : 'soot';                               // rivets
    }
    if (X > -13.8 && Math.abs(Math.abs(Y) - 3.7) < 0.8 && Z > 14.4 && Z < 16.6) return 'glass';
    return 'soot';
  };
  const arch = (half, r, up) => (X, Y, Z) => Math.abs(Y) <= half && Y * Y + (Z - up) ** 2 <= r * r;
  return [
    box(-19.8, -13.5, -5, 5, 8.6, 17, wall), P([-19.8, -5, 16.8, -13.5, 5, 18.8], arch(5, 9.4, 9.4), 'soot'),
    P([-20.6, -5.5, 16.6, -12.9, 5.5, 19.4], (X, Y, Z) => arch(5.5, 9.9, 9.4)(X, Y, Z) && !arch(5.5, 9.3, 9.4)(X, Y, Z), (X) => (X > -13.3 || X < -20.2 ? 'ash' : 'soot')),       // roof
    box(-18.6, -15.4, -1.7, 1.7, 18.8, 19.8, 'soot'), box(-18.8, -15.2, -1.9, 1.9, 19.6, 19.9, 'ash'),          // ventilator
    ...both(s => [box(-19.7, -18.3, ...side(s, 5, 5.6), 3.2, 3.6, 'verm'), box(-19.7, -18.3, ...side(s, 5, 5.6), 5.6, 6, 'verm'), box(-19.8, -19.4, ...side(s, 4.8, 5.3), 3.2, 8.6, 'verm')]),      // steps
  ];
}

/** still: only what stands still; its wheels and rods are drawn live. */
export function expressLoco(phase = 0, fine = false, still = false) {
  const pr = [
    box(-19.8, 19.4, -2.6, 2.6, 2.8, 7.6, X => (X > 18 || X < -15 ? 'verm' : 'soot')), box(12, 19, -2, 2, 1.4, 3.4, 'soot'),                      // frames, leading bogie
    box(-19.6, -13, -4, 4, 5.4, 8.6, 'soot'),                                                             // ashpan
    ...both(s => [
      box(-19.8, 17.7, ...side(s, 2.4, 5.1), 9, 9.4, 'soot'), box(-19.8, 17.7, ...side(s, 4.6, 5.3), 8.4, 9, 'verm'),           // running plate and its red edge,
      rod(17.7, 8.7, 19.6, 6.9, ...side(s, 4.6, 5.3), 0.35, 'verm'), rod(17.7, 9.1, 19.6, 7.3, ...side(s, 2.4, 5.1), 0.3, 'soot'),       // sloping down to the beam
      box(-13.8, -13.2, ...side(s, 4.6, 5.2), 6, 9, 'verm'), box(2.6, 5.4, ...side(s, 4.4, 5.2), 7.6, 8.6, 'verm'),                 // brackets
      cylX(s * 4.5, 6.4, 1.35, -18, -13.6, 'verm'), ...(fine ? [cylX(s * 4.5, 6.4, 1.45, -17.2, -16.9, 'ash'), cylX(s * 4.5, 6.4, 1.45, -14.7, -14.4, 'ash')] : []),        // air tank
      ...AXLES.map(x => rod(x - 4.5, 3, x - 4.6, 7, ...side(s, 2.9, 3.4), 0.35, 'verm')),                         // brake shoes
    ]),
    ...boiler(fine), ...front(fine), ...cab(fine), ...deflectors(fine),
    ...still ? fixedGear(GEAR) : motion({ phase, drivers: AXLES, R, rc: 1.9, L: 11, cyl: [13.3, 17.6], cz: 5, yw: 3.6, yr: 4.25, yc: 5.4, rcyl: 1.75, paint: 'verm', cylinder: 'soot', spokes: fine ? 10 : 16, fine, small: [[12.9, 1.8], [18, 1.8], [-17.3, 2.3]] }),
    ...both(s => [box(15, 16.2, ...side(s, 6.6, 7.3), 5.6, 6.5, (X, Y, Z) => (Math.abs(Y) < 7.25 ? 'verm' : null))]),            // maker's plate
  ];
  return pr;
}

/** Its tender: a riveted black box, a narrower coal bunker with ribs and a rail on top, two red bogies. */
export function expressTender(phase = 0, fine = false, still = false) {
  const H = 13.4, F = 13.4, top = 16.8, r = 2.2, a = phase * Math.PI * 2 * smallTurn(R, r, fine ? 6 : 10);
  const skin = (X, Y, Z) => (Math.abs(Z - H) < 0.35 || Z < 6.6 ? 'ash' : fine && (Math.abs(Z - 12.4) < 0.13 || Math.abs(Z - 7.4) < 0.13 || Math.abs(X + 4.4) < 0.13 || Math.abs(X - 4.6) < 0.13) && every(X + Z, 0.75) ? 'ash' : 'soot');
  const bunker = (X, Y, Z) => (Z > top - 0.4 || every(X + 9, 2.6, fine ? 0.35 : 0.5) ? 'ash' : 'soot');
  const pr = [
    box(-F, F, -2.4, 2.4, 2.8, 5.6, 'soot'), box(-F - 0.4, F + 0.4, -5, 5, 5.6, 6.2, 'verm'), box(-F, F - 0.4, -5.1, 5.1, 6.2, H, skin),
    box(-5.6, F - 0.6, -3.9, 3.9, H, top, bunker), P([-5.2, -3.5, H, F - 2, 3.5, top + 1.4], (X, Y, Z) => Z < top + 0.2 + 1.1 * Math.sin(X * 1.7) * Math.cos(Y * 1.3), 'coal'),
    box(-12, -8.6, -1.5, 1.5, H, H + 0.9, 'soot'), box(-12.2, -8.4, -1.7, 1.7, H + 0.7, H + 1, 'ash'),            // water filler
    ...both(s => [
      box(-4.8, F - 1.4, ...side(s, 4.6, 4.9), top - 0.9, top - 0.6, 'iron'), box(-4.8, F - 1.4, ...side(s, 4.6, 4.9), H + 0.8, H + 1.1, 'iron'),       // fire irons on their rack
      box(1, 1.9, ...side(s, 5, 5.35), 10.6, 11.8, 'white'), ...(fine ? [8, 9].map(x => box(x, x + 0.5, ...side(s, 5, 5.35), 7.6, 10, (X, Y, Z) => (every(Z, 0.75, 0.3) ? 'white' : 'soot'))) : []),
      cylX(s * 3.4, 5, 0.6, -F - 1.4, -F - 0.4, 'verm'), cylX(s * 3.4, 5, 1.3, -F - 1.9, -F - 1.4, 'soot'),
      cylX(s * 3.4, 8, 0.7, -F - 0.6, -F, 'lamp'),
    ]),
    box(-F - 0.5, -F, -5, 5, 3.6, 6.2, 'verm'), box(-F - 1.2, -F, -0.4, 0.4, 4.2, 5.2, 'iron'), box(F, F + 0.8, -0.5, 0.5, 3.6, 4.6, 'iron'),
  ];
  for (const s of [1, -1]) for (const c of [-7.8, 7.6]) {
    for (const x of [c - 2.6, c + 2.6]) pr.push(...(still ? [] : [spoked(x, s * 3.5, r, a, { spokes: fine ? 6 : 10, paint: 'verm', half: 0.5, fine })]), box(x - 0.8, x + 0.8, ...side(s, 4.1, 4.9), 1.7, 3.5, 'verm'), box(x - 0.35, x + 0.35, ...side(s, 4.8, 5.1), 2, 2.8, 'steel'));
    pr.push(box(c - 4, c + 4, ...side(s, 4.1, 4.6), 3.3, 4.3, 'verm'), rod(c - 1.6, 3, c, 2.3, ...side(s, 4.2, 4.8), 0.35, 'verm'), rod(c + 1.6, 3, c, 2.3, ...side(s, 4.2, 4.8), 0.35, 'verm'), box(c - 0.7, c + 0.7, ...side(s, 4.2, 4.9), 1.9, 4, (X, Y, Z) => (every(Z, 0.5) ? 'soot' : 'verm')));       // side frame, springs
  }
  return pr;
}
