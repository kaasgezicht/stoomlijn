// The Brighton "Terrier" (PLAN §71): William Stroudley's little tank engine of 1872, after photographs of Boxhill, Waddon and
// Stepney. Six wheels of 4 ft under a short boiler between square side tanks, a tall chimney with a copper cap, a copper pipe
// from smokebox to tank, a round dome, a cab with brass-rimmed round windows; golden ochre with an olive edge, claret frames.
// Its cylinders are inside: only the coupling rods move. S: pixels a world unit (1: the small sprites, with its wheels).
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { rod, cylY, spoked } from './motion.js';
import { both, side, every, rivets, letters, textWidth, pipe, panel, turned, flaredBox, boxDoor, pegs, hook, bust } from './plates.js';

const R = 2.7, BZ = 8.7, FP = 5.4, NAME = 'BOXHILL', ink = letters(NAME), NW = textWidth(NAME);
export const TERRIER = { drivers: [0.6, 7.2, -6], R, rc: 1, yw: 3.5, spokes: 10, paint: 'ochre', flute: 'claret' };
const TANK = [-4.6, 3.4, 10.9], CAB = [-10.6, -4.6], ROOF = 14.1;

/** The ochre of a side with its olive edge and white line. */
const lined = (S, u, v, u0, u1, v0, v1) => (S < 2 ? (u < u0 || u > u1 || v < v0 || v > v1 ? 'olive' : 'ochre') : panel(u, v, u0, u1, v0, v1, 'ochre', 'olive', 'line', S > 2 ? 0.25 : 0.3));

function tanks(S) {
  const [x0, x1, top] = TANK, mid = (x0 + x1) / 2;
  return both(s => [
    P([x0, side(s, 2.3, 4.9)[0], FP, x1, side(s, 2.3, 4.9)[1], top], (X, Y, Z) => { const a = Math.abs(Y) - 4.4, b = Z - top + 0.5; return !(a > 0 && b > 0 && a * a + b * b > 0.25); }, (X, Y, Z) => {
      if (Z > top - 0.3 && Math.abs(Y) < 4.6) return S > 2 && (rivets(X, Math.abs(Y) - 4.2) || rivets(X, Math.abs(Y) - 2.8)) ? 'rivet' : 'soot';
      if (X > x1 - 0.3) return lined(S, Math.abs(Y), Z, 2.6, 4.55, FP + 0.6, top - 0.6);
      const u = s > 0 ? X - mid + NW / 2 : mid + NW / 2 - X;
      if (S > 2 && ink(u, Z - 7.7)) return 'line'; if (S === 2 && Z > 7.9 && Z < 8.6 && Math.abs(X - mid) < NW / 2 && every(X, 1, 0.5)) return 'line';
      return lined(S, X, Z, x0 + 0.5, x1 - 0.5, FP + 0.6, top - 0.6);
    }),
    cylZ(1.6, s * 3.7, 0.7, top, top + 0.5, 'soot'), cylZ(1.6, s * 3.7, 0.55, top + 0.4, top + 0.7, 'brass'),                       // fillers
    // the copper pipe that leads steam back into the tank
    ...pipe([[9.6, s * 2.4, 10.4], [9, s * 3.1, 10.6], [6.4, s * 3.5, 10.3], [x1, s * 3.8, 9.9]], S > 1 ? 0.36 : 0.5, 'copper'), cylX(s * 3.8, 9.9, 0.7, x1, x1 + 0.3, 'brass'),
    ...(S > 1 ? [cylY(9.3, 10.5, 0.45, ...side(s, 2.7, 3.3), 'brass'), ...pipe([[8.8, s * 2.2, 11.1], [-4.6, s * 2.1, 11.6]], 0.15, 'bright')] : []),                // its valve, the handrail
    ...(S > 2 ? [box(4.9, 5.5, ...side(s, 2.5, 3.3), 7.4, 8.4, 'brass'), cylZ(5.2, s * 3.1, 0.35, 8.3, 9, 'brass'), ...pipe([[5.2, s * 3.1, 7.4], [5, s * 3.2, 6], [4.4, s * 3.1, 5.4]], 0.14, 'copper')] : []),          // clack valve and its pipe
  ]);
}

function boiler(S) {
  const bands = [3.8, 6.6];
  return [
    cylX(0, BZ, 2.55, -5, 7.4, X => (bands.some(b => Math.abs(X - b) < (S > 2 ? 0.28 : 0.4)) ? (S > 2 && bands.some(b => Math.abs(Math.abs(X - b) - 0.2) < 0.1) ? 'line' : 'olive') : 'ochre')),
    flaredBox(7.3, 10.7, BZ, 2.7, FP, 3.9, (X, Y, Z) => (S > 2 && Z > 7.6 && (rivets(Y + Z, X - 7.6, 0.75) || rivets(Y + Z, X - 10.4, 0.75)) ? 'rivet' : 'soot')), cylX(0, BZ, 2.8, 10.4, 10.8, 'soot'),
    ...boxDoor(10.7, BZ, 2.3, S), ...(S > 1 ? pipe([...[-55, -35, -15, 15, 35, 55].map(a => [10.95, 2.95 * Math.sin(a / 57.3), BZ + 2.95 * Math.cos(a / 57.3)])], 0.14, 'bright') : []),
    // chimney: a skirt on the smokebox, a tapering barrel, the copper cap
    turned(9.1, 0, [[11, 1.75], [11.5, 1.25], [12, 1.05], [16, 0.9]], 'soot'), turned(9.1, 0, [[15.5, 1], [16.1, 1.05], [16.7, 1.5], [17, 1.6], [17.2, 1.45]], 'copper', 16.6), cylZ(9.1, 0, 0.9, 16.3, 16.7, 'coal'),
    // dome with the safety valves on it
    turned(-0.6, 0, [[10.6, 1.6], [11.2, 1.5], [12.6, 1.5], [13.1, 1.38], [13.5, 1.12], [13.8, 0.75], [13.95, 0.3]], 'ochre'), ...both(s => [cylZ(-0.6, s * 0.4, 0.26, 13.6, 14.4, 'brass')]), ...(S > 2 ? [box(-1.7, -0.5, -0.12, 0.12, 14.3, 14.5, 'steel')] : []),
    turned(-3.4, 0, [[10.8, 0.8], [12.2, 0.6], [12.7, 0.3]], 'soot'), ...(S > 1 ? [cylZ(-3.9, 1, 0.24, 11, 13.2, 'brass')] : []),                              // a vent, the whistle
  ];
}

function cab(S) {
  const [x0, x1] = CAB, front = x1, open = (X, Z) => X > -9.3 && X < -6 && Z > 9.6 && Z < 13.3 && Math.hypot(Math.max(0, Math.abs(X + 7.65) - 0.85), Math.max(0, Math.abs(Z - 11.45) - 1.05)) < 0.8;
  const eye = (Y, Z) => Math.hypot(Math.abs(Y) - 2.8, Z - 12.3), roof = Y => ROOF - (Y / 5.2) ** 2 * 0.9;
  return [
    ...both(s => [box(x0, x1, ...side(s, S > 1 ? 4.6 : 4.2, 4.9), FP, 13.6, (X, Y, Z) => {
      if (open(X, Z)) return null; if (S > 1 && open(X - 0.25, Z) + open(X + 0.25, Z) + open(X, Z - 0.25) + open(X, Z + 0.25)) return 'brass';
      return Z > 13.2 ? 'olive' : Z < 9.4 ? lined(S, X, Z, x0 + 0.5, x1 - 0.4, FP + 0.6, 9.2) : lined(S, X, Z, x0 + 0.5, x1 - 0.4, 9.2, 13.2) === 'ochre' ? 'ochre' : 'olive';
    })]),
    ...[front, x0 + 0.3].map((x, i) => P([x - 0.3, -4.9, i ? 9 : FP, x, 4.9, 14], (X, Y, Z) => Z < roof(Y) - 0.2, (X, Y, Z) => { const e = eye(Y, Z); return e < 1.05 ? 'glass' : e < 1.42 ? 'brass' : 'ochre'; })),            // round windows, before and behind
    P([x0 - 0.5, -5.2, 13, x1 + 0.5, 5.2, ROOF], (X, Y, Z) => Z < roof(Y) && Z > roof(Y) - 0.45, (X, Y) => (S > 1 && (Math.abs(Y) > 4.95 || X < x0 - 0.25 || X > x1 + 0.25) ? 'olive' : S > 2 && (rivets(Y, X - x1 + 0.4) || rivets(Y, X - x0 - 0.4)) ? 'bright' : S > 2 && Math.abs(X - (x0 + x1) / 2) < 0.13 ? 'roof' : 'lead2'), (X, Y) => [0, Y, 6]),           // Stroudley's roofs were white
    box(x0, x1, -4.6, 4.6, FP, 8.2, 'wood'), box(-5.6, -4.8, -2.2, 2.2, 8, 12, (X, Y, Z) => (Math.abs(Y) < 0.7 && Z > 8.6 && Z < 9.8 ? 'fire' : Math.hypot(Y - 1.2, Z - 11.2) < 0.5 ? 'white' : Math.abs(Z - 10.4) < 0.15 ? 'brass' : 'soot')),
    ...(S > 1 ? [...bust(-7.5, -4, 8.3, -1), ...bust(-8, 4, 8.2, 1, { cap: 'overall' })] : []),
    // the bunker with its coal
    P([-12.7, -4.9, FP, x0, 4.9, 9.4], null, (X, Y, Z) => (Z > 9.2 ? 'olive' : X < -12.45 ? lined(S, Y, Z, -4.4, 4.4, FP + 0.6, 8.9) : lined(S, X, Z, -12.3, x0 - 0.3, FP + 0.6, 8.9))),
    P([-12.3, -4.4, 9.2, x0 - 0.3, 4.4, 10.6], (X, Y, Z) => Z < 9.5 + 0.9 * Math.cos(Y * 0.32) + 0.35 * Math.sin(X * 3 + Y * 2.3), 'coal'),
  ];
}

function frames(S) {
  const f = S > 1, edge = (X, Y, Z) => (f && Math.abs(Y) > 4.9 && Math.abs(Z - 4.87) < (S > 2 ? 0.13 : 0.2) ? 'line' : 'claret');
  return [
    box(-12.4, 12.6, -2.6, 2.6, 2.6, FP, 'coal'), box(-12.8, 12.8, -5.1, 5.1, FP - 0.35, FP, 'soot'), ...both(s => [box(-12.8, 12.8, ...side(s, 4.8, 5.1), 4.6, FP - 0.3, edge)]),
    ...[[12.7, 13.2, 1], [-13.2, -12.7, -1]].flatMap(([a, b, d]) => [
      box(a, b, -5.1, 5.1, 3.6, FP, (X, Y, Z) => (S > 2 && X * d > 13.05 ? panel(Y, Z, -4.9, 4.9, 3.75, 5.25, 'red', 'claret', 'line', 0.2, 0.4) : 'red')),
      ...pegs(d > 0 ? b : a, d, 4.6, 3.5, 1.6, 'red'), ...hook(d > 0 ? b : a, d, 4.5, S),
      ...both(s => [rod(d * 12.4, 3.8, d * 12.1, 0.7, ...side(s, 3, 3.4), 0.28, 'red'), ...(f ? [turned(d * 12.4, s * 3.6, [[FP, 0.3], [FP + 0.9, 0.2]], 'steel')] : [])]),          // guard irons, lamp irons
    ]),
    cylZ(12.1, 0, 0.45, FP, FP + 0.7, 'soot'), cylX(0, FP + 1.3, 0.6, 11.8, 12.5, 'soot'), cylX(0, FP + 1.3, 0.48, 12.4, 12.75, 'lamp'),                         // its lamp
    ...both(s => [
      // the front splasher and the sandbox before it: an arch with a brass plate
      P([4.5, side(s, 3, 4.9)[0], FP, 9.2, side(s, 3, 4.9)[1], 7.8], (X, Y, Z) => Math.hypot(X - 7.2, Z - 4.7) < 2.75, (X, Y, Z) => { const d = Math.hypot(X - 7.2, Z - 4.7); return s * Y < 4.6 ? 'soot' : d > 2.4 || Z < FP + 0.25 ? 'olive' : S > 2 && d > 2.15 ? 'line' : S > 2 && Math.hypot(X - 7.2, Z - 6) < 0.4 ? 'brass' : 'ochre'; }),
      box(8.7, 11.4, ...side(s, 2.9, 4.9), FP, 7.7, (X, Y, Z) => (s * Y > 4.6 ? lined(S, X, Z, 9, 11.15, FP + 0.25, 7.45) : 'soot')), cylZ(10, s * 3.9, 0.5, 7.7, 8, 'soot'),
      ...[-6, 0.6, 7.2].map(x => rod(x - 3, 1.7, x - 3.05, 4.6, ...side(s, 3.2, 3.7), 0.26, 'claret')), ...(S > 2 ? [-6, 0.6, 7.2].map(x => box(x - 3.15, x - 2.65, ...side(s, 3.1, 3.9), 1.5, 3.4, 'wood')) : []),           // wooden brake blocks
      ...pipe([[-9.6, s * 3.4, 1.4], [5, s * 3.4, 1.4]], 0.16, 'claret'),
      box(-9.4, -7.6, ...side(s, 4.7, 5.6), 2.5, 2.8, 'soot'), box(-9.4, -9.1, ...side(s, 4.7, 5), 2.5, 4.6, 'soot'), box(-7.9, -7.6, ...side(s, 4.7, 5), 2.5, 4.6, 'soot'),          // step
      ...(f ? pipe([[-4.9, s * 5.1, 6.2], [-4.9, s * 5.1, 9.6]], 0.14, 'brass').concat(pipe([[-10.3, s * 5.1, 6.2], [-10.3, s * 5.1, 12]], 0.14, 'brass')) : []),
    ]),
  ];
}

export const terrier = (S = 4) => [...frames(S), ...boiler(S), ...tanks(S), ...cab(S)];
/** The small sprite: the same engine with its wheels at a phase of their turn. */
export const terrierSmall = (phase = 0) => [...terrier(1), ...both(s => {
  const a = phase * Math.PI * 2 + (s > 0 ? 0 : Math.PI / 2), o = TERRIER, z = R + o.rc * Math.sin(-a), dx = o.rc * Math.cos(-a);
  return [...o.drivers.map(x => spoked(x, s * o.yw, R, a, { spokes: 10, cw: Math.PI, colour: 'ochre', half: 0.5 })), rod(-6 + dx, z, 7.2 + dx, z, ...side(s, 4.1, 4.7), 0.4, 'steel')];
})];
