// The 2-4-2 tank engine (PLAN §73), in the manner of the Great Western's little 2-4-2 tanks and the Lancashire & Yorkshire's:
// deep green lined in pale yellow, a tapered chimney with a copper cap, a polished brass dome and safety valve cover, side tanks,
// a cab with an open side and a bunker behind. Its outside cylinders drive the second pair of coupled wheels, with Walschaerts gear.
// S: pixels a world unit (1: the small sprites, with wheels). Origin: the middle of the frame at rail height, +x the front.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { fixedGear } from './gear.js';
import { motion } from './motion.js';
import { lining, chassis, lampOn, beam, steps, brakes, sandPipe, handrail, backhead, arched, numberPlate, doorRing, brighter } from './british.js';
import { both, side, rivets, letters, textWidth, pipe, turned, flaredBox, boxDoor, bust } from './plates.js';

const FP = 7.5, BZ = 10.9, RB = 3.45, LIV = { paint: 'brun', edge: 'brunD', line: 'line', val: 'claret' }, face = lining(LIV);
export const TANK = { drivers: [-4.5, 3.5], R: 3.6, rc: 1.8, L: 9.2, cyl: [8.7, 12.5], cz: 4.3, rcyl: 1.45, yc: 5.5, link: [0.6, 6.5], yw: 3.5, small: [[11, 2.1, 9], [-11.6, 2.1, 9]], spokes: 14, paint: 'brun', flute: 'brunD', cylinder: 'soot', top: FP - 0.3, arm: 1.7, drop: 3.9 };
const NAME = letters('G W R'), NW = textWidth('G W R') * 1.75;

function boiler(S) {
  const bands = [-0.6, 3.2, 7], skin = X => { const b = Math.min(...bands.map(q => Math.abs(X - q))); return S > 2 ? (b < 0.2 ? 'brunD' : b < 0.42 ? 'line' : 'brun') : b < (S > 1 ? 0.25 : 0.4) ? 'line' : 'brun'; };
  return [
    cylX(0, BZ, RB, -4, 10.2, skin),
    flaredBox(10, 13.4, BZ, RB + 0.15, FP, 4.4, (X, Y, Z) => (S > 2 && Z > 9 && (rivets(Y + Z, X - 10.3, 0.75) || rivets(Y + Z, X - 13.1, 0.75)) ? 'rivet' : 'soot')), cylX(0, BZ, RB + 0.3, 13.1, 13.6, 'soot'), ...doorRing(S, 13.5, BZ, 2.95), ...boxDoor(13.5, BZ, 2.95, S, 'soot', 'bright', -1.2),
    // chimney: a skirt, a tapering barrel, the copper cap
    turned(12, 0, [[BZ + 3, 2], [BZ + 3.75, 1.7], [BZ + 4.3, 1.25], [18, 1.08]], 'soot'), turned(12, 0, [[17.7, 1.15], [18.3, 1.25], [18.9, 1.72], [19.3, 1.85], [19.6, 1.6]], 'copper', 18.9), cylZ(12, 0, 1.05, 18.4, 18.9, 'coal'),
    // the polished dome, the brass cover over the safety valves, the whistle
    turned(4.2, 0, [[BZ + 3, 2.1], [BZ + 3.7, 1.75], [BZ + 4.1, 1.62], [16.4, 1.62], [17, 1.45], [17.4, 1.1], [17.65, 0.6]], 'brass'),
    turned(-1.6, 0, [[BZ + 3.1, 1.35], [BZ + 3.7, 1.05], [BZ + 4.6, 0.8], [16.3, 0.72], [16.7, 0.95]], 'brass', 16.2), ...(S > 1 ? both(s => [cylZ(-3, s * 0.8, 0.24, 14, s > 0 ? 17.2 : 16.6, 'brass'), cylZ(-3, s * 0.8, 0.36, s > 0 ? 16.4 : 15.9, s > 0 ? 17 : 16.4, 'brass')]) : []),
    ...handrail(S, BZ, RB + 0.45, -3, 13.9, [12.9, 9.4, 5.6]),
    ...both(s => [
      // sandboxes before the tanks, clack valves and feed pipes, a lubricator on the smokebox
      box(9.2, 10.6, ...side(s, 3.4, 4.7), FP, 9.2, (X, Y, Z) => (S > 1 && s * Y > 4.45 && (Z > 8.95 || X < 9.45 || X > 10.35) ? 'brunD' : 'brun')), cylZ(9.9, s * 4, 0.45, 9.2, 9.6, 'brass'),
      ...(S > 2 ? [box(8.9, 9.6, ...side(s, 3.1, 3.9), 10.4, 11.4, 'brass'), ...pipe([[9.3, s * 3.7, 10.5], [9.1, s * 3.9, 9.4], [8.9, s * 4.1, FP]], 0.16, 'copper')] : []),
    ]),
  ];
}

const tanks = S => both(s => { const x0 = -3, x1 = 8.6, top = 12.5, mid = (x0 + x1) / 2; return [
  P([x0, side(s, 2.4, 4.9)[0], FP, x1, side(s, 2.4, 4.9)[1], top], (X, Y, Z) => { const a = s * Y - 4.5, b = Z - top + 0.4; return !(a > 0 && b > 0 && a * a + b * b > 0.16); }, (X, Y, Z) => {
    if (Z > top - 0.3 && s * Y < 4.65) return S > 2 && (rivets(X, s * Y - 4.3) || rivets(X, s * Y - 3.4)) ? 'rivet' : 'soot';
    if (X > x1 - 0.3) return face(S, s * Y, Z, 3, 4.65, FP + 0.5, top - 0.5, 0.4);
    const u = (s > 0 ? X - mid : mid - X) + NW / 2; if (S > 2 && NAME(u / 1.75, (Z - 9.4) / 1.75)) return 'sigyellow'; if (S === 2 && Math.abs(Z - 10.4) < 0.5 && [-1, 0, 1].some(k => Math.abs(X - mid - k * NW * 0.37) < 0.5)) return 'sigyellow';
    return face(S, X, Z, x0 + 0.4, x1 - 0.5, FP + 0.5, top - 0.5);
  }),
  cylZ(6.6, s * 4, 0.65, top, top + 0.5, 'soot'), cylZ(6.6, s * 4, 0.75, top + 0.4, top + 0.65, 'rivet'), ...(S > 2 ? [box(6.1, 7.1, s * 4 - 0.1, s * 4 + 0.1, top + 0.6, top + 0.8, 'bright')] : []),                 // filler
  ...(S > 1 ? pipe([[8.2, s * 5.05, FP + 1], [8.2, s * 5.05, top - 0.6]], 0.13, 'bright') : []),
]; });

function cab(S) {
  const x0 = -12.6, x1 = -3, ROOF = 18.1, f = S > 1, eye = (Y, Z) => Math.hypot(Math.abs(Y) - 2.7, Z - 15.5);
  const open = (X, Z) => { const cx = -8.7, a = Math.max(0, Math.abs(X - cx) - 1.7), b = Math.max(0, Math.abs(Z - 13.6) - 1.3); return Math.hypot(a, b) < 0.9; };
  const rim = (X, Z) => open(X - 0.25, Z) || open(X + 0.25, Z) || open(X, Z - 0.25) || open(X, Z + 0.25);
  return [
    ...both(s => [
      box(x0, x1, ...side(s, f ? 4.6 : 4.3, 4.9), FP, 16.6, (X, Y, Z) => {
        if (open(X, Z)) return null; if (f && rim(X, Z)) return 'brass';
        return Z > 16.2 ? 'brunD' : Z < 11.2 ? face(S, X, Z, x0 + 0.4, x1 - 0.4, FP + 0.5, 11) : X > -6 || X < -11.5 ? face(S, X, Z, X > -6 ? -5.6 : x0 + 0.3, X > -6 ? x1 - 0.4 : -11.6, 11.4, 16, 0.4) : 'brun';
      }),
      ...numberPlate(S, '36', -7.8, s, 4.85, 9.3, 1.5),
      ...(f ? [...pipe([[x0 + 0.1, s * 5.15, FP + 0.6], [x0 + 0.1, s * 5.15, 15]], 0.15, 'bright'), ...bust(s > 0 ? -7.6 : -8.4, s * 4, 11, s, s > 0 ? { cap: 'overall' } : {})] : []),
    ]),
    ...[x1, x0 + 0.3].map((x, i) => P([x - 0.3, -4.9, i ? 11 : FP, x, 4.9, ROOF], (X, Y, Z) => Z < ROOF - 0.3 - (Y / 5.2) ** 2 * 1.7, (X, Y, Z) => { const e = eye(Y, Z); return e < 1 ? 'glass' : e < 1.35 ? 'brass' : f && Z > 16.9 - (Y / 5.2) ** 2 * 1.7 && Z < 17.2 - (Y / 5.2) ** 2 * 1.7 ? 'line' : 'brun'; })),          // round windows
    ...arched(S, x0 - 0.6, x1 + 0.6, 5.3, ROOF, 1.8, { vent: -8 }), box(x0, x1, -4.6, 4.6, FP, 9.4, 'wood'), backhead(-4.4, x1 - 0.3, 2.8, 9.3, 15),
    // the bunker, flared out at the top, and its coal
    box(-15.6, x0, -4.9, 4.9, FP, 12.6, (X, Y, Z) => (Z > 12.4 ? 'soot' : X < -15.3 ? face(S, Y, Z, -4.4, 4.4, FP + 0.5, 12.1) : face(S, X, Z, -15.2, x0 - 0.2, FP + 0.5, 12.1, 0.5))),
    ...both(s => [P([-15.6, side(s, 4.6, 5.3)[0], 12.5, x0, side(s, 4.6, 5.3)[1], 13.4], (X, Y, Z) => Math.abs(s * Y - 4.75 - (Z - 12.5) ** 2 * 0.45) < 0.2, 'brunD')]), P([-16.1, -5.1, 12.5, -15.2, 5.1, 13.4], (X, Y, Z) => Math.abs(X + 15.45 + (Z - 12.5) ** 2 * 0.45) < 0.2, 'brunD'),
    P([-15.3, -4.6, 12.4, x0 - 0.1, 4.6, 14.6], (X, Y, Z) => Z < 13.1 + 1 * Math.cos(Y * 0.33) + 0.4 * Math.sin(X * 2.6 + Y * 2.1) * Math.cos(Y * 1.7), 'coal'),
  ];
}

const frames = S => [
  ...chassis(S, -15.6, 14.4, FP, LIV), ...beam(S, 14.9, 1, FP, { len: 2.1 }), ...beam(S, -16, -1, FP, { len: 1.6 }), ...lampOn(S, 14.2, 0, FP, 1), ...lampOn(S, 14.2, -3.9, FP, 1), ...lampOn(S, -15.8, 0, 12.7, -1),
  ...steps(-12.4, -10.6, FP), ...brakes(TANK.drivers, 3.6, FP), ...(S > 1 ? sandPipe(3.5, 3.6, FP) : []),
  ...both(s => [
    // the frames of the wheels fore and aft, their springs; the reversing rod, the injector under the cab
    P([8.8, side(s, 2.5, 3)[0], 2, 13.4, side(s, 2.5, 3)[1], FP], (X, Y, Z) => Z > 2 + Math.abs(X - 11) * 0.7, 'claret'), P([-13.9, side(s, 3.9, 4.3)[0], 1.7, -9.3, side(s, 3.9, 4.3)[1], FP - 0.9], (X, Y, Z) => Math.abs(X + 11.6) < 0.9 || Z > 3.6 + Math.abs(X + 11.6) * 0.35, 'claret'), box(-12.1, -11.1, ...side(s, 4.2, 4.6), 1.7, 2.7, 'brass'),
    ...(S > 1 ? [cylX(s * 4.7, 5.3, 0.55, -9.6, -7.8, 'brass'), ...pipe([[-7.8, s * 4.7, 5.3], [-6, s * 4.7, 5.8], [-5, s * 4.7, FP - 0.4]], 0.18, 'copper'), ...pipe([[-9.6, s * 4.7, 5.3], [-10.2, s * 4.7, 6], [-10.2, s * 4.7, FP - 0.4]], 0.18, 'copper')] : []),
  ]),
  P([11.8, -3.5, FP, 14.4, 3.5, 9.2], (X, Y, Z) => Z < FP + 1.6 - 1.55 * Math.sqrt(Math.max(0, 1 - ((14.4 - X) / 2.6) ** 2)) + 0.25 && Math.abs(Y) > 3.1, 'soot'),                                                                       // hollow guard plates before the smokebox
];

export const tank242 = (S = 4) => [...frames(S), ...boiler(S), ...tanks(S), ...cab(S), ...(S > 1 ? fixedGear(TANK) : [])];
export const tank242Small = (phase = 0) => brighter([...tank242(1), ...motion({ ...TANK, small: TANK.small.map(([x, r]) => [x, r]), phase, yr: 4.15, paint: 'soot', spoke: 'brun' })]);
