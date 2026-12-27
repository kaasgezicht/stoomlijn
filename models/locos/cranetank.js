// The repair engine (PLAN §118.5, step S2): a crane tank engine, after Andrew Barclay's "Glenfield No. 1" of 1902 (photograph on ribblesteam.org.uk),
// with the measures of the New South Wales No. 1082 (Powerhouse, object 139042: wheels of 3 ft 3 in, a jib of 6.63 m, 39 tons). Four wheels, long side
// tanks in pale green lined in cream, a low chimney and an open cab, so that the jib can turn over all of it on its toothed ring in the middle.
// Ours alone: the jib is in two parts, one sliding out of the other, so that it doesn't stand out before the buffers on the way (the real one did).
// The crane is not in the body: jib() in the plane of the jib, drawn live by render/jib.js. S: pixels a world unit.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { lining, chassis, lampOn, beam, steps, brakes, sandPipe, handrail, backhead, arched, numberPlate, doorRing, cylinder } from './british.js';
import { both, side, every, rivets, letters, textWidth, pipe, turned, flaredBox, boxDoor, bust, coalHeap } from './plates.js';

const FP = 5.5, BZ = 8.5, RB = 2.8, TOP = 10.5, LIV = { paint: 'glen', edge: 'glenD', line: 'line', val: 'glenD' }, face = lining(LIV);
export const CRANE = { drivers: [-4.8, 2.8], R: 2.35, rc: 1, L: 8.6, cyl: [6.4, 9.9], cz: 2.7, rcyl: 1.3, yc: 5.3, yw: 3.5, spokes: 9, paint: 'claret', flute: 'verm', line: 'line' };
export const END = 13.4;                                                  // its buffers, before and behind
const NAME = letters('P.WAY'), SIZE = 2, NW = textWidth('P.WAY') * SIZE;

const boiler = S => [
  cylX(0, BZ, RB, -6, 9.6, X => (S > 1 && [-2.6, 5.4].some(q => Math.abs(X - q) < 0.2) ? 'line' : 'glen')),
  flaredBox(9.2, 11.4, BZ, RB + 0.15, FP, 3.6, (X, Y, Z) => (S > 2 && Z > 7.6 && rivets(Y + Z, X - 9.5, 0.75) ? 'rivet' : 'soot')), ...doorRing(S, 11.35, BZ, 2.4), ...boxDoor(11.35, BZ, 2.35, S, 'soot', 'bright', -1),
  turned(9.8, 0, [[BZ + 2.4, 1.6], [BZ + 3, 1.15], [12.7, 0.95], [13, 1.25], [13.4, 1.3]], 'soot', 12.9), cylZ(9.8, 0, 0.8, 12.7, 13, 'coal'),              // low, so that the jib passes over it
  ...handrail(S, BZ, RB + 0.4, 5.2, 11.2, [10.6, 6]),
];

const tanks = S => both(s => { const x0 = -6.4, x1 = 8.8, mid = 1.2; return [
  P([x0, side(s, 2.2, 4.9)[0], FP, x1, side(s, 2.2, 4.9)[1], TOP], (X, Y, Z) => { const a = s * Y - 4.5, b = Z - TOP + 0.4; return !(a > 0 && b > 0 && a * a + b * b > 0.16); }, (X, Y, Z) => {
    if (Z > TOP - 0.3 && s * Y < 4.65) return S > 2 && rivets(X, s * Y - 2.5) ? 'rivet' : 'soot';
    if (X > x1 - 0.3) return face(S, s * Y, Z, 2.6, 4.6, FP + 0.5, TOP - 0.5, 0.4);
    const u = (s > 0 ? X - mid : mid - X) + NW / 2; if (S >= 2 && NAME(u / SIZE, (Z - 6.75) / SIZE)) return 'line';
    return face(S, X, Z, x0 + 0.4, x1 - 0.5, FP + 0.5, TOP - 0.5);
  }),
  // racks for the rails along the tanks: two new ones on the left, on the right room for what comes off the line
  ...[-5.2, 1.5, 8].flatMap(x => [box(x - 0.25, x + 0.25, ...side(s, 3.1, 4.9), TOP, TOP + 0.35, 'mahogD'), box(x - 0.2, x + 0.2, ...side(s, 4.65, 4.9), TOP, TOP + 1.7, 'castI')]),
  ...(s > 0 ? [3.2, 3.95] : [3.6]).flatMap(y => rail(-6, 9.8, s * (y + 0.3), TOP + 0.35, s > 0)),
]; });
/** A rail lying on its foot from x0 to x1 at y, z. */
const rail = (x0, x1, y, z, fresh) => [box(x0, x1, y - 0.3, y + 0.3, z, z + 0.25, fresh ? 'castI' : 'rust'), box(x0, x1, y - 0.13, y + 0.13, z + 0.2, z + 0.75, fresh ? 'castI' : 'rust'), box(x0, x1, y - 0.22, y + 0.22, z + 0.65, z + 1, fresh ? 'bright' : 'rust')];

function cab(S) {
  const x0 = -12, x1 = -6.4, f = S > 1, ROOF = 13.7, low = X => (X < -10.2 ? TOP : X < -7.4 ? 8.6 : 12.8), eye = (Y, Z) => Math.hypot(Math.abs(Y) - 2.7, Z - 11.5);
  return [
    ...both(s => [
      P([x0, side(s, f ? 4.6 : 4.2, 4.9)[0], FP, x1, side(s, f ? 4.6 : 4.2, 4.9)[1], 12.8], (X, Y, Z) => Z < low(X) + (X > -7.4 ? 0 : X > -8.2 ? (X + 8.2) ** 2 * 2.4 : 0), (X, Y, Z) => (Z > low(X) - 0.3 && X < -7.4 ? 'brass' : Z < 8.3 ? face(S, X, Z, x0 + 0.4, x1 - 0.3, FP + 0.5, 8.2, 0.5) : X > -7 && f ? 'glenD' : 'glen')),
      ...numberPlate(S, '1', -9.2, s, 4.85, 6.9, 1.5), cylZ(x0 + 0.4, s * 4.6, 0.2, TOP, 13, 'castI'), ...(f ? pipe([[x1 - 0.9, s * 5.15, FP + 0.6], [x1 - 0.9, s * 5.15, 10.6]], 0.15, 'bright') : []),
      ...(f ? bust(s > 0 ? -8.6 : -9.4, s * 3.1, 8.5, s, s > 0 ? { cap: 'overall' } : {}) : []),
    ]),
    P([x1 - 0.3, -4.9, FP, x1, 4.9, ROOF], (X, Y, Z) => Z < ROOF - 0.3 - (Y / 5.2) ** 2 * 0.8, (X, Y, Z) => { const e = eye(Y, Z); return e < 0.95 ? 'glass' : e < 1.3 ? 'brass' : 'glen'; }),
    ...arched(S, x0 - 0.5, x1 + 0.4, 5.2, ROOF, 0.9), box(x0, x1, -4.6, 4.6, FP, 6.6, 'wood'), backhead(-7.6, x1 - 0.3, 2.4, 6.6, 11),
    box(x0 - 0.1, x0 + 1.9, -4.9, 4.9, FP, TOP - 0.4, (X, Y, Z) => (X < x0 + 0.15 ? face(S, Y, Z, -4.4, 4.4, FP + 0.5, TOP - 0.9) : Z > TOP - 0.65 ? 'soot' : 'glen')), ...coalHeap(x0 + 0.1, x0 + 1.8, 4, TOP - 0.9, TOP + 1, 5),
  ];
}

/** The seat of the crane over the boiler, its toothed ring, and the little engine that turns it. */
const seat = S => [
  turned(0, 0, [[TOP - 1, 3], [TOP + 0.4, 2.7], [TOP + 1, 2.3], [12.6, 2.3]], 'soot'), P([-3.1, -3.1, 12.1, 3.1, 3.1, 12.9], (X, Y) => { const d = Math.hypot(X, Y); return d < (S > 2 && every(Math.atan2(Y, X) * 18 / Math.PI, 1, 0.5) ? 2.8 : 3.05); }, 'castI', (X, Y, Z) => (Z > 12.7 ? [0, 0, 1] : [X, Y, 0])), cylZ(0, 0, 2.2, 12.9, 13.3, 'rivet'),
  ...both(s => [cylX(s * 1.2, TOP + 1.2, 0.7, -5.9, -3.9, 'glenD'), cylX(s * 1.2, TOP + 1.2, 0.8, -4.1, -3.8, 'brass')]), box(-6, -2.4, -2, 2, TOP - 0.3, TOP + 0.6, 'soot'), cylZ(-3.4, 0, 0.55, TOP + 0.6, 12.8, 'verm'),
];

const frames = S => [
  ...chassis(S, -12.2, 12, FP, LIV), ...beam(S, 11.8, 1, FP, { len: 1.6, zb: 4.5, bottom: 3.3 }), ...beam(S, -11.8, -1, FP, { len: 1.6, zb: 4.5, bottom: 3.3 }),
  ...lampOn(S, 11.7, -3.7, FP, 1), ...lampOn(S, 11.7, 3.7, FP, 1), ...lampOn(S, -12.3, 0, TOP - 0.4, -1), ...steps(-10, -8.2, FP), ...brakes(CRANE.drivers, CRANE.R, FP), ...(S > 1 ? sandPipe(2.8, CRANE.R, FP) : []), ...cylinder(S, S < 2 ? { ...CRANE, line: 'glen' } : CRANE, FP, 'glen'),
];

export const craneTank = (S = 4) => [...frames(S), ...boiler(S), ...tanks(S), ...cab(S), ...seat(S)];

// ---- the crane ----
/** How the crane stands: turn (radians from the engine's front, to the left), out (0: in, 1: a tile past the buffers), down (the hook: 0 up, 1 on the rails), wound (turns of its wheel);
 *  back (units, or none): how far the hook has run in along the jib, to reach what lies on the engine itself. */
export const REST = Object.freeze({ turn: 0, out: 0, down: 0, wound: 0 });
/** Where rails lie on the engine, their middle and foot: what comes off the line on its right, new ones on its left. */
export const RACK = { old: [1.9, -3.9, TOP + 0.35], fresh: [1.9, 3.5, TOP + 0.35] };
const HANG = 0.8, IN = 12.6, REACH = END + 16 - HANG, SLOPE = 0.07, axis = x => 15.7 + SLOPE * x;
/** The head of the jib from the middle of the engine: how far off, how high; and where the hook hangs (its lowest point). */
export const head = ({ out }) => { const x = IN + (REACH - IN) * out; return { x, z: axis(x) + 0.2 }; };
export const hookAt = p => { const h = head(p), top = h.z - 3.8; return { x: h.x + HANG - (p.back || 0), z: top + (0.2 - top) * p.down }; };
/** The pose with the hook x from the middle, its lowest point at z. */
export function poseAt(turn, x, z, wound = 0) { const out = Math.max(0, Math.min(1, (x - HANG - IN) / (REACH - IN))), h = head({ out }), top = h.z - 3.8; return { turn, out, down: (z - top) / (0.2 - top), wound, back: h.x + HANG - x }; }

/** The crane in its own plane (x along the jib, z up, y across), as live parts for render/live.js. */
export function jib(pose = REST, S = 4) {
  const { x: hx, z: hz } = head(pose), hook = hookAt(pose), kx = hook.x - HANG, run = (pose.back || 0) > 0.05, fine = S > 2, some = S > 1, W0 = [1.6, 16.6], a = (pose.wound || 0) * 2 * Math.PI;
  const part = (x0, z0, x1, z1, y0, y1, f, n = () => [0, 1]) => ({ x0, z0, x1, z1, y0, y1, f, n });
  /** A plated beam round the axis from x0 to x1: h(x) half its height; its edges angle irons with rivets. */
  const beamOf = (x0, x1, y, h, m, edge, holes) => { const H = Math.max(h(x0), h(x1)); return part(x0, axis(x0) - H, x1, axis(x1) + H, -y, y, (x, z) => {
    const v = Math.abs(z - axis(x)), k = h(x); if (v > k) return null; if (!some) return m;
    if (k - v < 0.42 || x - x0 < 0.35 || x1 - x < 0.35) return fine && every(x, 1) && k - v > 0.12 && k - v < 0.38 ? 'castI' : edge; return holes && every(x, 4.4, fine ? 0.25 : 0.5) ? edge : m; }, (x, z) => (x - x0 < 0.12 ? [-1, 0] : x1 - x < 0.12 ? [1, 0] : [0, z > axis(x) ? 1 : -1])); };
  const disc = (x, z, r, y0, y1, f) => part(x - r, z - r, x + r, z + r, y0, y1, (X, Z) => { const d = Math.hypot(X - x, Z - z); return d > r ? null : f(d, Math.atan2(Z - z, X - x)); }, (X, Z) => { const d = Math.hypot(X - x, Z - z), k = d > r * 0.6 ? 1 : -1; return [(X - x) * k, (Z - z) * k]; });
  const wheel = (y0, y1) => disc(...W0, 2.5, y0, y1, (d, t) => { if (d > 2.25 && fine && every((t - a) * 24 / Math.PI, 2, 0.9)) return null; if (d > 1.85) return 'castI'; if (d < 0.55) return d < 0.25 ? 'brass' : 'verm'; const q = (t - a) / (Math.PI / 3); return Math.abs(q - Math.round(q)) * d * Math.PI / 3 < 0.24 ? 'verm' : null; });
  const rope = some ? (fine ? 0.13 : 0.25) : 0.4;
  return [
    part(-2.1, 13.2, 2.1, 14.4, -1.7, 1.7, () => 'soot', (x, z) => (z > 14.2 ? [0, 1] : [Math.sign(x), 0])),                                             // what it turns on
    part(-6.2, 13.7, -3, 17.3, -1.8, 1.8, (x, z) => { const e = Math.min(x + 6.2, -3 - x, z - 13.7, 17.3 - z); return x < -5 && z < 14.7 - (x + 6.2) * 0.8 ? null : some && e < 0.3 ? 'castI' : some && Math.abs(x + 4.6) < 0.9 && Math.abs(z - 15.6) < 0.8 ? 'verm' : 'soot'; }, (x, z) => (z > 17.1 ? [0, 1] : [Math.sign(x + 4.6), 0])),      // the weight behind it
    beamOf(-3.2, 12.1, 0.95, x => (x < 4 ? 2 : 2 - (x - 4) * 0.11), 'crane', 'craneL', true),
    beamOf(Math.max(hx - 18.4, -2.9), hx - 0.2, 0.55, () => 0.72, 'craneL', 'crane', false),
    wheel(1, 1.35), wheel(-1.35, -1), disc(-1.6, 17.9, 0.85, -1.5, 1.5, d => (d < 0.3 ? 'brass' : 'castI')),
    // the head: its pulley between two cheeks, the rope along the top and down to the block with its hook
    disc(hx, hz, 1.05, -0.7, 0.7, d => (d < 0.3 ? 'brass' : d < 0.8 ? 'verm' : 'castI')),
    part(-1.6, 17.6, hx, Math.max(18.9, hz + 1.4), -0.12, 0.12, (x, z) => (Math.abs(z - (18.6 + (hz + 1 - 18.6) * (x + 1.6) / (hx + 1.6))) < rope ? 'soot' : null)),
    // the work lamp under it: by night its light falls on the rail and the crew, whichever way the crane is turned
    part(hx - 3.2, axis(hx) - 2.9, hx - 1.6, axis(hx) - 0.9, -1.25, 1.25, (x, z) => (z > axis(hx) - 1.3 || (some && z < axis(hx) - 2.65) ? 'soot' : 'lamp'), (x, z) => (z > axis(hx) - 1.1 ? [0, 1] : [x > hx - 2.4 ? 1 : -1, 0])),
    ...(run ? [part(kx - 0.1, axis(kx) - 2.3, kx + 1.7, axis(kx) - 1.1, -1.15, 1.15, () => 'castI', (x, z) => [0, z > axis(kx) - 1.3 ? 1 : -1])] : []),      // what the hook runs in on
    part(kx + 0.55, hook.z + 2.8, kx + 1.05, run ? Math.max(hook.z + 2.8, axis(kx) - 1.6) : hz, -0.15, 0.15, (x, z) => (Math.abs(x - kx - 0.8) < rope ? 'soot' : null), () => [1, 0]),
    part(kx + 0.2, hook.z + 1.9, kx + 1.4, hook.z + 2.9, -0.45, 0.45, () => 'verm', (x, z) => (z > hook.z + 2.7 ? [0, 1] : [x > kx + 0.8 ? 1 : -1, 0])),
    part(kx - 0.3, hook.z, kx + 1.9, hook.z + 2, -0.2, 0.2, (x, z) => { const u = x - kx - 0.8, v = z - hook.z - 0.9, d = Math.hypot(u, v); return (Math.abs(d - 0.65) < (some ? 0.24 : 0.4) && !(u < 0 && v > 0)) || (Math.abs(u) < 0.24 && v > 0.5) ? 'rodC' : null; }, () => [1, 0]),
  ];
}

// ---- the rail it lifts ----
export const RAIL = { len: 15.8, h: 1.2 };
/** A rail lying along x round the middle, its foot at z = 0 there, k: how much it rises a unit; worn, or new and bright. */
export function loose(fresh, k = 0, S = 4) {
  const X = RAIL.len / 2, up = Math.abs(k) * X, foot = fresh ? 'castI' : 'rust', top = fresh ? 'bright' : 'rust', some = S > 1;
  const bar = (y, a, b, m) => ({ x0: -X, z0: a - up, x1: X, z1: b + up, y0: -y, y1: y, f: (x, z) => { const q = z - k * x; return q < a || q > b ? null : some && Math.abs(x) > X - 1.1 && Math.abs(Math.abs(x) - X + 0.55) < 0.2 && q > 0.3 && q < 0.7 ? 'soot' : m; }, n: (x, z) => (Math.abs(x) > X - 0.12 ? [Math.sign(x), 0] : [-k, z - k * x > (a + b) / 2 ? 1 : -1]) });
  return [bar(0.5, 0, 0.3, foot), bar(some ? 0.18 : 0.3, 0.25, 0.85, foot), bar(0.36, 0.75, RAIL.h, top)];
}
