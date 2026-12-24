// The DR class 01, number 01 118, in full detail (PLAN §70), after photographs of the real one. Only what stands still: the
// wheels, rods and valve gear are gear.js, drawn live. S: pixels a world unit; what would be thinner than a pixel is left out.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { fixedGear } from './gear.js';
import { rod, cylY } from './motion.js';
import { both, side, every, rivets, letters, textWidth, pipe, around, dome, bust } from './plates.js';

/** Its running gear (gear.js); the driven axle first. */
export const GEAR = { drivers: [-1.6, 7.4, -10.6], R: 4.4, rc: 1.9, L: 11, cyl: [13.3, 17.6], cz: 5, rcyl: 1.75, yc: 5.4, link: [3.1, 7.3], yw: 3.6, small: [[12.9, 1.8, 9], [18, 1.8, 9], [-17.3, 2.3, 11]] };
const BZ = 13.3, NUM = '01 118', ink = letters(NUM), NW = textWidth(NUM), CAB0 = -19.8, CAB1 = -13.5;
const at = (Y, Z) => Math.hypot(Y, Z - BZ);
/** A number plate's face: u from its left end, v from its foot; a thin yellow edge, the number in yellow. */
const plate = (S, u, v) => { const w = NW + 0.75, h = 2; if (S < 4) return v > 0.5 && v < 1.5 && u > 0.5 && u < w - 0.5 && !every(u, 1, 0.5) ? 'sigyellow' : 'soot'; return ink(u - 0.375, v - 0.375) ? 'sigyellow' : u < 0.12 || v < 0.12 || u > w - 0.12 || v > h - 0.12 ? 'rivet' : 'coal'; };

function smokebox(S) {
  const f = S > 2, door = 18.6, w = (NW + 0.75) / 2;
  const dish = d => door + 0.75 * (1 - (d / 4.05) ** 2);
  return [
    cylX(0, BZ, 4.55, 12.4, 18.4, (X, Y, Z) => (f && (rivets(Math.atan2(Y, Z - BZ) * 4.55, X - 12.9, 0.8) || rivets(Math.atan2(Y, Z - BZ) * 4.55, X - 17.8, 0.8)) ? 'rivet' : 'soot')),
    cylX(0, BZ, 4.72, 18, 18.6, 'rivet'),
    P([door, -4.05, BZ - 4.05, door + 0.8, 4.05, BZ + 4.05], (X, Y, Z) => { const d = at(Y, Z); return d <= 4.05 && X <= dish(d); }, 'soot', (X, Y, Z) => { const d = at(Y, Z); return d > 3.85 ? [0.6, Y / 4, (Z - BZ) / 4] : [1, Y * 0.1, (Z - BZ) * 0.1]; }),       // the dished door
    ...(f ? Array.from({ length: 12 }, (_, i) => { const a = (i + 0.5) * Math.PI / 6, y = 4.1 * Math.cos(a), z = BZ + 4.1 * Math.sin(a); return box(door, door + 0.45, y - 0.22, y + 0.22, z - 0.22, z + 0.22, 'rivet'); }) : []),      // clamps
    ...(f ? [BZ + 2.2, BZ - 2.1].map(z => box(door, dish(3) + 0.18, 1.2, 4.3, z - 0.15, z + 0.15, 'rivet')).concat(cylZ(door + 0.25, 4.35, 0.2, BZ - 2.7, BZ + 2.8, 'rivet')) : []),       // hinges
    P([dish(0) - 0.1, -1.3, BZ - 1, dish(0) + 0.35, 1.3, BZ + 1.6], (X, Y, Z) => { const d = Math.hypot(Y, Z - BZ - 0.3); return d <= 1.3 && (d > 1.02 || d < 0.35 || Math.abs(Y) < 0.13 || Math.abs(Z - BZ - 0.3) < 0.13); }, 'band'),       // handwheel
    box(door, 19.45, -w, w, 10, 12, (X, Y, Z) => (X > 19.2 ? plate(S, w - Y, Z - 10) : 'coal')),
    cylX(0, 16, 0.95, door, 19.6, 'soot'), cylX(0, 16, 0.7, 19.5, 19.8, 'lamp'), cylX(0, 16, 1.05, 19.4, 19.6, 'rivet'), ...(f ? [box(18.8, 19.5, -0.2, 0.2, 16.9, 17.3, 'rivet')] : []),        // the upper lamp
    P([16.6, -3.4, 7, 19.5, 3.4, 9.6], (X, Y, Z) => X <= 17.9 + (9.6 - Z) * 0.62 && at(Y, Z) > 3, 'soot'), box(18.6, 20, -3.6, 3.6, 7, 7.35, 'rivet'),       // saddle and apron, a step
  ];
}

function beam(S) {
  const f = S > 2;
  return [
    box(19.5, 20.3, -5.2, 5.2, 3.6, 6.8, (X, Y, Z) => (f && X > 20.1 && (rivets(Y + 0.5, Z - 6.5) || rivets(Y + 0.5, Z - 3.9)) ? 'spoke' : f && X > 20.1 && Z > 5.2 && Z < 5.45 && Y > -2.4 && Y < -1.3 && every(Y, 0.5) ? 'white' : 'verm')), box(19.2, 20.3, -5.3, 5.3, 6.7, 7, 'soot'),
    ...both(s => [
      cylX(s * 3.5, 5.1, 0.95, 20.3, 20.6, 'verm'), cylX(s * 3.5, 5.1, 0.62, 20.5, 21.5, 'verm'), cylX(s * 3.5, 5.1, 1.42, 21.5, 21.9, 'soot'), cylX(s * 3.5, 5.1, 0.35, 21.85, 22, 'rivet'),       // buffers
      box(19.2, 20, ...side(s, 3.2, 4), 7, 7.5, 'soot'), cylX(s * 3.6, 8.3, 1, 19.2, 20.1, 'soot'), cylX(s * 3.6, 8.3, 1.08, 19.95, 20.15, 'rivet'), cylX(s * 3.6, 8.3, S > 2 ? 0.72 : 0.9, 20, 20.65, 'lamp'),     // lamps
      ...(f ? pipe([[19.3, s * 4.9, 7], [19.3, s * 4.9, 9.4], [19.3, s * 4.5, 9.9], [19.3, s * 3, 9.9], [19.3, s * 2.6, 9.4], [19.3, s * 2.6, 7]], 0.13, 'steel') : []),       // the grab iron round each lamp
      ...pipe([[20.4, s * 1.5, 4.6], [20.9, s * 1.5, 4.2], [20.9, s * 1.5, 2.8], [20.5, s * 1.25, 2.2]], f ? 0.2 : 0.3, 'coal'), ...(f ? [box(20.3, 20.7, ...side(s, 1.3, 1.7), 4.5, 4.9, 'verm')] : []),        // brake hoses with red cocks
      rod(19.6, 3.8, 19, 0.7, ...side(s, 3.1, 3.5), 0.3, 'verm'), ...(f ? [box(19.5, 20.3, ...side(s, 4.3, 5.2), 2.4, 2.65, 'verm'), box(19.8, 20, ...side(s, 5, 5.2), 2.4, 3.8, 'verm')] : []),        // guard irons, shunter's steps
    ]),
    box(20.3, 21, -0.3, 0.3, 4.6, 5.5, 'iron'), ...pipe([[21, 0, 5.1], [21.2, 0, 4.4], [20.9, 0, 3], [20.6, 0, 2.7]], 0.22, 'iron'),       // hook and screw coupling
  ];
}

/** The deflectors: three plates each with their seams, a grey sheen on the upper part, stays to the smokebox. */
const deflectors = S => both(s => {
  const [y0, y1] = side(s, 5.2, 5.55), low = X => (X > 17.6 ? 9.3 - (X - 17.6) * 1.45 : 9.3);
  return [
    P([11.6, y0, 6.4, 19.7, y1, 17.5], (X, Y, Z) => { if (Z < low(X)) return false; const cx = X > 18.4 ? X - 18.4 : X < 12.6 ? 12.6 - X : 0, r = X > 18 ? 1.3 : 1, cz = Math.max(0, Z - (17.5 - r)); return cx * cx + cz * cz <= r * r; },
      (X, Y, Z) => { const seam = Math.abs(X - 14.2) < 0.13 || Math.abs(X - 16.7) < 0.13; if (seam) return 'coal'; if (S > 2 && (rivets(Z, X - 13.8) || rivets(Z, X - 14.6) || rivets(Z, X - 16.3) || rivets(Z, X - 17.1) || rivets(X, Z - 9.7) || rivets(X, Z - 17.1))) return Z > 14.2 ? 'ash' : 'rivet'; return Z > 14.2 ? 'band' : 'soot'; }),
    ...[12.8, 17.6].flatMap(x => pipe([[x, s * 5.2, 15.4], [x, s * 3.8, 15.4]], 0.16, 'rivet')), ...(S > 2 ? pipe([[12.2, s * 5.75, 10.6], [17.4, s * 5.75, 10.6]], 0.12, 'band') : []),
  ];
});

function boiler(S) {
  const f = S > 2, bands = [-7.9, -4.6, -0.6, 3.4, 7.4, 11.4], thin = f ? 0.16 : 0.25, cock = (x, y, z) => cylZ(x, y, 0.28, z, z + 0.9, 'brass');
  return [
    cylX(0, BZ, 4.4, -8.4, 12.6, 'soot'), ...bands.map(x => cylX(0, BZ, 4.5, x - 0.16, x + 0.16, 'rivet')),
    box(-13.8, -8, -4.4, 4.4, 9.2, BZ + 0.4, 'soot'), cylX(0, BZ + 0.1, 4.5, -13.8, -8, (X, Y, Z) => (f && Z > BZ + 1 && rivets(Math.atan2(Y, Z - BZ) * 4.5, X + 8.4) ? 'rivet' : 'soot')),                // firebox
    cylZ(15.3, 0, 2.1, 17.1, 17.9, 'soot'), cylZ(15.3, 0, 1.7, 17.8, 20.3, 'soot'), cylZ(15.3, 0, 1.95, 20.2, 20.75, 'rivet'), cylZ(15.3, 0, 1.4, 20.3, 20.85, 'coal'),            // chimney
    dome(9.5, 0.9, 1.45, 17, 17.9, 18.6, 'soot'), dome(3.3, 0.2, 1.75, 17, 18.1, 19, 'soot'), dome(-3.1, 1.2, 1.4, 17, 17.8, 18.4, 'soot'),                              // sand and feed, steam, sand
    ...(f ? [box(8.7, 10.3, -0.5, 0.5, 18.5, 18.8, 'rivet'), box(-4, -2.2, -0.5, 0.5, 18.3, 18.6, 'rivet'), ...[0, 60, 120, 180, 240, 300].map(a => cylZ(3.3 + 1.1 * Math.cos(a / 57.3), 0.95 * Math.sin(a / 57.3), 0.16, 18.6, 19.1, 'rivet'))] : []),       // lids, bolts
    cylY(6.3, 18.1, 0.55, -1.5, 1.5, 'iron'), cylZ(6.3, 0, 0.4, 17.4, 18.9, 'brass'),                                                                // feed valves
    ...[-0.85, 0.85].flatMap(y => [cylZ(-9.4, y, 0.5, 17.5, 18.2, 'iron'), cylZ(-9.4, y, 0.38, 18.1, 19.1, 'brass')]), cock(-12, 1.7, 17.4), cylZ(-12, 1.7, 0.42, 18.2, 18.9, 'brass'),       // safety valves, whistle
    cylX(2.7, 17.2, 0.62, 12.7, 14, 'iron'), cylX(2.7, 17.2, 0.75, 13.2, 13.5, 'rivet'),                                                              // turbo generator
    ...both(s => [
      ...pipe([[-13.5, s * 4.55, BZ + 1.6], [12.2, s * 4.55, BZ + 1.6]], 0.17, 'band'), ...(f ? [-11, -5, 1, 6.8, 11].map(x => box(x - 0.15, x + 0.15, ...side(s, 4.2, 4.7), BZ + 1.4, BZ + 1.8, 'rivet')) : []),          // handrail on its posts
      ...pipe([[6.3, s * 1.4, 18.1], ...around(5.8, BZ, 4.62, s * 24, s * 60, 5), [1.8, s * 4.75, BZ - 0.6], [1.6, s * 4.9, 9.4]], thin, 'rivet'), ...pipe([...around(7, BZ, 4.6, s * 22, s * 62, 5), [11.6, s * 4.8, 10.6]], thin, 'rivet'),       // feed pipes
      ...(f ? [[9, 7], [10.2, 10.6], [-3.6, -2], [-2.4, -5.6]].flatMap(([x, to]) => pipe([...around(x, BZ, 4.53, s * 20, s * 100, 9), [to, s * 4.5, 9.4]], 0.12, 'rivet')) : []),                             // sand pipes
      ...pipe([[-13.4, s * 4.95, 11.2], [3, s * 4.95, 11]], 0.2, 'ash'), P([2.2, side(s, 4.2, 5.2)[0], 9.4, 4, side(s, 4.2, 5.2)[1], 11.5], (X, Y, Z) => Math.abs(X - 3.1) < 0.3 + (11.5 - Z) * 0.28, 'soot'),       // reversing rod on its stand
      ...(f ? [-12.6, -11.5, -10.4, -9.3].map(x => P([x - 0.3, side(s, 2.8, 3.7)[0], 16.2, x + 0.5, side(s, 2.8, 3.7)[1], 17.1], (X, Y, Z) => Math.abs(X - x - 0.1 - (Z - 16.6) * 0.5) < 0.25 && at(Y, Z) < 4.62, 'rivet')) : []),      // washout plugs
      ...(f ? [box(-7.2, -5.8, ...side(s, 4.3, 5.1), 9.4, 10.3, 'rivet'), cylZ(-6.5, s * 4.75, 0.3, 10.2, 10.8, 'brass')] : []),                             // lubricator
    ]),
  ];
}

function cab(S) {
  const f = S > 2, [w0, w1, z0, z1] = [-18.9, -14.5, 12.4, 15.9], px = (CAB0 + CAB1) / 2 - (NW + 0.75) / 2;
  const wall = s => (X, Y, Z) => {
    if (X > w0 && X < w1 && Z > z0 && Z < z1) {
      const e = 0.25, edge = X < w0 + e || X > w1 - e || Z < z0 + e || Z > z1 - e; if (edge) return 'rivet';
      return X > -16.7 ? (X < -16.45 ? 'rivet' : 'glass') : null;                                                // the back half stands open
    }
    if (s * Y > 4.85) {
      if (Z > 9.6 && Z < 11.6 && X > px && X < px + NW + 0.75) return plate(S, s > 0 ? X - px : px + NW + 0.75 - X, Z - 9.6);
      if (f && (rivets(X, Z - 12.05, 0.75) || rivets(Z, X - CAB1 + 0.2, 0.75) || rivets(X, Z - 16.6, 0.75))) return 'rivet';
      if (f && Z > 8.95 && Z < 9.2 && X > -18.4 && X < -15 && !every(X, 0.75)) return 'ash';                         // small lettering
    }
    return 'soot';
  };
  const arch = (half, r, up) => (X, Y, Z) => Math.abs(Y) <= half && Y * Y + (Z - up) ** 2 <= r * r, roofN = (X, Y, Z) => [0, Y, Z - 9.4];
  return [
    ...both(s => [box(CAB0, CAB1, ...side(s, 4.65, 5), 8.6, 17, wall(s))]), box(CAB0, CAB1, -5, 5, 8.6, 9.1, 'soot'),
    P([CAB1 - 0.4, -5, 8.6, CAB1, 5, 18.6], arch(5, 9.3, 9.4), (X, Y, Z) => (Math.abs(Math.abs(Y) - 3.7) < 0.85 && Z > 14.2 && Z < 16.7 ? (Math.abs(Math.abs(Y) - 3.7) > 0.65 || Z < 14.45 || Z > 16.45 ? 'rivet' : 'glass') : 'soot')),      // front, its two windows
    box(-15.2, CAB1, -2.8, 2.8, 9, 15.6, (X, Y, Z) => (X < -15 && Math.abs(Y) < 0.9 && Z > 10 && Z < 11.6 ? 'fire' : X < -15 && [[-1.9, 13.6, 0.5], [-0.6, 14.2, 0.62], [0.9, 14.1, 0.5], [2, 13.1, 0.4]].some(([y, z, r]) => Math.hypot(Y - y, Z - z) < r) ? (Z % 0.75 < 0.25 ? 'soot' : 'white') : X < -15 && (rivets(Y, Z - 12.4, 0.75) || (Math.abs(Y + 2.2) < 0.13 && Z > 10 && Z < 13) || (Math.abs(Z - 12.1) < 0.13 && Y > 0)) ? 'brass' : 'black')),      // boiler front with the fire
    P([-20.7, -5.6, 16.5, -12.8, 5.6, 19.4], (X, Y, Z) => arch(5.6, 9.95, 9.4)(X, Y, Z) && !arch(5.6, 9.45, 9.4)(X, Y, Z), (X, Y) => (f && Math.abs(Y) < 5.4 && (rivets(Y, X + 13.3) || rivets(Y, X + 16.7) || rivets(Y, X + 20.2)) ? 'rivet' : Math.abs(X + 16.7) < 0.13 ? 'coal' : 'black'), roofN),       // roof
    ...both(s => [P([-20.7, side(s, 5.3, 5.75)[0], 16.9, -12.8, side(s, 5.3, 5.75)[1], 17.4], null, 'rivet')]),                               // gutter
    box(-18.9, -15.6, -1.7, 1.7, 18.9, 19.7, (X, Y, Z) => (f && every(X, 0.75, 0.25) && Z < 19.5 ? 'coal' : 'black')), box(-19.1, -15.4, -1.95, 1.95, 19.6, 19.9, (X, Y) => (f && (X < -18.85 || X > -15.65 || Math.abs(Y) > 1.7 || Math.abs(X + 17.25) < 0.13) ? 'rivet' : 'black')),                  // ventilator
    ...bust(-17.6, -4.2, 11.7, -1), ...bust(-17.7, 4.2, 11.6, 1, { cap: 'overall' }),                                              // driver leaning out on the right, fireman
    ...both(s => [
      ...pipe([[-19.95, s * 5.05, 9], [-19.95, s * 5.05, 15.4]], 0.16, 'band'), P([w0 - 0.2, side(s, 5, 5.5)[0], z1 + 0.05, w1 + 0.2, side(s, 5, 5.5)[1], z1 + 0.4], null, 'soot'), box(w0 - 0.1, w1 + 0.1, ...side(s, 4.9, 5.35), z0 - 0.2, z0 + 0.05, 'choc'),     // grab iron, rain strip, arm rest
      box(-19.7, -18.2, ...side(s, 4.9, 5.7), 3, 3.3, 'verm'), box(-19.7, -18.2, ...side(s, 4.9, 5.7), 5.6, 5.9, 'verm'), box(-19.8, -19.5, ...side(s, 4.9, 5.3), 3, 8.6, 'verm'), box(-18.4, -18.1, ...side(s, 4.9, 5.3), 3, 8.6, 'verm'),    // steps
    ]),
  ];
}

function frames(S) {
  const f = S > 2, [a, b, c] = [...GEAR.drivers].sort((p, q) => q - p);
  return [
    box(-19.8, 19.4, -2.6, 2.6, 2.9, 7.6, (X, Y, Z) => ((X > 18 && Z < 6.6) || (X < -15 && Z < 5 && Math.abs(Y) > 2.3) ? 'verm' : 'coal')), box(11.6, 19.2, -2, 2, 1.4, 3.4, 'coal'), box(12.4, 18.6, -3.05, 3.05, 1.6, 2.5, 'verm'),              // frames, leading bogie
    P([-19.4, -4, 5.2, -12.8, 4, 8.6], (X, Y, Z) => Z > 6.8 || Math.abs(Y) < 4 - (6.8 - Z) * 0.9, 'coal'),                                             // ashpan
    ...both(s => [
      box(CAB0, 17.7, ...side(s, 2.4, 5.15), 9, 9.4, (X, Y, Z) => (f && Z > 9.2 && every(X + (every(Y, 1, 0.5) ? 1 : 0), 2) && every(Y, 0.5) ? 'rivet' : 'black')), box(CAB0, 17.7, ...side(s, 5, 5.35), 8.5, 9.4, 'verm'),                                // running plate and its red edge
      rod(17.7, 8.9, 19.6, 6.9, ...side(s, 5, 5.35), 0.42, 'verm'), rod(17.7, 9.1, 19.6, 7.2, ...side(s, 2.4, 5.1), 0.3, 'soot'),
      ...[[-13.4, 5.8], [-6, 7.4], [1, 7.2], [10.9, 7.4]].map(([x, z]) => P([x - 0.7, side(s, 3, 5.1)[0], z, x + 0.7, side(s, 3, 5.1)[1], 9], (X, Y, Z) => Math.abs(X - x) < 0.25 + (Z - z) * 0.3 && s * Y > 5 - (Z - z) * 1.2, 'verm')),             // brackets
      cylX(s * 4.4, 6.3, 1.45, -17.8, -13.9, 'verm'), P([-18.2, s * 4.4 - 1.25, 5.05, -13.5, s * 4.4 + 1.25, 7.55], (X, Y, Z) => Math.hypot(Y - s * 4.4, Z - 6.3) < 1.25, 'verm'), ...[-16.9, -14.8].map(x => cylX(s * 4.4, 6.3, 1.54, x - 0.14, x + 0.14, 'coal')),           // air tank with its straps
      ...[a, b, c].flatMap(x => [P([x - 5.15, side(s, 3.1, 4)[0], 2.9, x - 4.3, side(s, 3.1, 4)[1], 6], (X, Y, Z) => { const d = Math.hypot(X - x, Z - GEAR.R); return d > 4.5 && d < 5.1; }, 'rivet'), ...pipe([[x - 4.8, s * 3.5, 4.4], [x - 4.6, s * 3.5, 8.4]], 0.2, 'verm')]),       // brake blocks and hangers
      ...pipe([[-15.5, s * 2.9, 2.1], [4, s * 2.9, 2.1]], 0.2, 'verm'),                                                                               // brake rigging
      ...(f ? [[-9.8, -6.2], [-0.8, 2.8], [8.2, 11.2]].flatMap(([p]) => pipe([[p + 4.4, s * 3.6, 8.6], [p + 3.7, s * 3.6, 2.4], [p + 3.3, s * 3.6, 0.9]], 0.13, 'rivet')) : []),                 // sand to the rails
      box(-18.2, -16.4, ...side(s, 2.6, 3), 1.6, 5, 'verm'),
    ]),
  ];
}

export const dr01 = (S = 4) => [...frames(S), ...boiler(S), ...smokebox(S), ...beam(S), ...cab(S), ...deflectors(S), ...fixedGear(GEAR),
  ...both(s => [box(14.7, 16.3, ...side(s, 6.6, 7.35), 5.4, 6.5, (X, Y, Z) => (s * Y < 7.1 ? 'soot' : S > 2 && (X < 14.95 || X > 16.05 || Z < 5.65 || Z > 6.25) ? 'brass' : 'verm'))])];            // maker's plate
