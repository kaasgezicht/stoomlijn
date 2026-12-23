// What the Victorian engines of V8a have in common (PLAN §73): underframe and running plate, buffer beam with lamp, steps,
// brakes, boiler fittings, a cab with an opening in its side, and the six-wheeled tender. o: { paint, edge, line } the livery.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { rod } from './motion.js';
import { both, side, every, rivets, letters, textWidth, pipe, panel, turned, pegs, hook, coalHeap } from './plates.js';

/** The painted side of a livery: a panel with its line and darker edge; at 1x only the edge. */
export const lining = ({ paint, edge, line }) => (S, u, v, u0, u1, v0, v1, r = 0.7) => (S > 1 ? panel(u, v, u0, u1, v0, v1, paint, edge, line, S > 2 ? 0.25 : 0.3, r) : u < u0 || u > u1 || v < v0 || v > v1 ? edge : paint);

/** The small sprites are shaded more heavily (render/voxel.js): their paint a step brighter. */
const BRIGHT = { lake: 'red', lakeD: 'lake', brun: 'green', brunD: 'brun', cal: 'blue', calD: 'cal', claret: 'colR', grime: 'black', chocV: 'choc', chocD: 'choc', wgreyD: 'wgrey', plankD: 'plank', oxideD: 'oxide', oxide: 'oxideL', steelgD: 'steelg', mahogD: 'mahog', castI: 'iron' }, up = m => BRIGHT[m] || m;
export const brighter = prims => prims.map(p => ({ ...p, m: typeof p.m === 'function' ? (X, Y, Z) => up(p.m(X, Y, Z)) : up(p.m) }));

/** Frames between the wheels, the running plate with its top at FP from x0 to x1, and the lined valance under its edge. */
export const chassis = (S, x0, x1, FP, { val, line }, half = 5.1) => [
  box(x0, x1, -2.5, 2.5, 2.9, FP - 0.3, 'coal'), box(x0, x1, -half, half, FP - 0.35, FP, (X, Y, Z) => (S > 2 && Z > FP - 0.2 && rivets(X, Math.abs(Y) - half + 0.4) ? 'rivet' : 'soot')),
  ...both(s => [box(x0, x1, ...side(s, half - 0.3, half), FP - 1.05, FP - 0.3, (X, Y, Z) => (S > 1 && Math.abs(Z - FP + 0.8) < (S > 2 ? 0.13 : 0.2) ? line : val))]),
];

/** A lamp on its iron at (x, y), standing on z, shining along dir. */
export const lampOn = (S, x, y, z, dir, m = 'soot') => {
  const X = (a, b) => [Math.min(x + dir * a, x + dir * b), Math.max(x + dir * a, x + dir * b)];
  return [box(...X(-0.55, 0.5), y - 0.6, y + 0.6, z + 0.2, z + 1.7, m), cylZ(x, y, 0.42, z + 1.6, z + 2.1, m), cylX(y, z + 1, S > 1 ? 0.5 : 0.7, ...X(0.4, 0.75), 'lamp'), ...(S > 2 ? [box(...X(0.4, 0.55), y - 0.72, y + 0.72, z + 0.3, z + 1.7, 'rivet'), ...pipe([[x, y - 0.4, z + 2], [x, y, z + 2.6], [x, y + 0.4, z + 2]], 0.13, 'bright')] : []), box(...X(-0.2, 0.2), y - 0.2, y + 0.2, z - 0.2, z + 0.3, 'iron')];
};

/** A buffer beam whose face is at x, looking along dir: lined, with buffers of length len, hook, hose, guard irons. */
export const beam = (S, x, dir, FP, { paint = 'verm', house = paint, len = 2, zb = 5, bottom = 3.8, line = 'line', r = 1.05 } = {}) => {
  const X = (a, b) => [Math.min(x + dir * a, x + dir * b), Math.max(x + dir * a, x + dir * b)];
  return [
    box(...X(-0.7, 0), -5.1, 5.1, bottom, FP, (Xx, Y, Z) => (dir * (Xx - x) < -0.3 || S < 2 ? paint : S > 2 && (rivets(Y, Z - FP + 0.6, 1.25) || rivets(Y, Z - bottom - 0.6, 1.25)) ? (paint === 'verm' ? 'red' : 'rivet') : panel(Y, Z, -4.85, 4.85, bottom + 0.2, FP - 0.25, paint, line === paint ? paint : 'coal', S > 2 ? line : paint, 0.2, 0.3))),
    ...pegs(x, dir, zb, 3.5, len, house, 'bright', r), ...hook(x, dir, zb - 0.1, S),
    ...both(s => [rod(x - dir * 0.6, bottom, x - dir * 1, 0.7, ...side(s, 3, 3.4), 0.28, 'soot')]),
  ];
};

/** Two footsteps under the running plate from x0 to x1, brake hangers and blocks behind the wheels at xs (radius R), their pull rod. */
export const steps = (x0, x1, FP) => both(s => [...[2.5, 4.5].map(z => box(x0, x1, ...side(s, 4.6, 5.7), z, z + 0.25, 'soot')), ...[x0, x1 - 0.25].map(x => box(x, x + 0.25, ...side(s, 4.6, 4.9), 2.5, FP - 0.3, 'soot'))]);
export const brakes = (xs, R, FP, m = 'soot') => both(s => [
  ...xs.flatMap(x => [P([x - R - 0.95, side(s, 3.1, 3.9)[0], R - 1.4, x - R * 0.7, side(s, 3.1, 3.9)[1], R + 1.2], (X, Y, Z) => { const d = Math.hypot(X - x, Z - R); return d > R + 0.12 && d < R + 0.7; }, 'rivet'), rod(x - R - 0.5, R + 0.8, x - R - 0.3, FP - 0.4, ...side(s, 3.3, 3.7), 0.24, m)]),
  ...pipe([[Math.min(...xs) - R, s * 3, 1.7], [Math.max(...xs) - 1, s * 3, 1.7]], 0.18, m),
]);

/** Coupled wheels' springs seen under the plate, and sand pipes before a wheel. */
export const sandPipe = (x, R, FP) => both(s => pipe([[x + R * 0.75, s * 3.6, FP], [x + R * 0.95, s * 3.6, 2.2], [x + R * 0.72, s * 3.6, 0.8]], 0.15, 'copper'));

/** Handrail on knobs along the boiler at angle a from the top, and round over the smokebox door at x1. */
export const handrail = (S, bz, r, x0, x1, knobs, m = 'bright', a = 52) => (S < 2 ? [] : [
  ...both(s => [...pipe([[x0, s * r * Math.sin(a / 57.3), bz + r * Math.cos(a / 57.3)], [x1, s * r * Math.sin(a / 57.3), bz + r * Math.cos(a / 57.3)]], 0.14, m), ...knobs.map(x => box(x - 0.13, x + 0.13, ...side(s, (r - 0.7) * Math.sin(a / 57.3), r * Math.sin(a / 57.3) + 0.1), bz + (r - 0.7) * Math.cos(a / 57.3), bz + r * Math.cos(a / 57.3) + 0.15, m))]),
  ...pipe([-a, -a / 2, 0, a / 2, a].map(t => [x1, r * Math.sin(t / 57.3), bz + r * Math.cos(t / 57.3)]), 0.14, m)]);

/** A dark number plate edged in brass on a side at y, its middle at (x, z); size: of its digits. */
export const numberPlate = (S, text, x, s, y, z, size = 1.5, ground = 'coal') => {
  const ink = letters(text), w = textWidth(text) * size, h = 1.25 * size, e = S > 2 ? 0.25 : 0.4;
  return [box(x - w / 2 - 2 * e, x + w / 2 + 2 * e, ...side(s, y - 0.2, y + 0.2), z - h / 2 - 2 * e, z + h / 2 + 2 * e, (X, Y, Z) => { const u = s * (X - x) + w / 2, v = Z - z + h / 2; if (S < 2) return Math.abs(v - h / 2) < h * 0.4 && u > 0 && u < w ? 'brass' : ground; if (S === 2) return v > 0 && v < h && u > 0 && u < w && !every(u, size, size * 0.25) ? 'brass' : ground; return ink(u / size, v / size) || u < -e || u > w + e || v < -e || v > h + e ? 'brass' : ground; })];
};
/** The ring a smokebox door closes on. */
export const doorRing = (S, x, bz, r) => (S > 1 ? [cylX(0, bz, r + 0.25, x - 0.1, x + 0.15, 'rivet')] : []);

/** What the crew look at: the fire, gauges, water glasses, a regulator. It fills x0..x1, `half` wide, z0..z1. */
export const backhead = (x0, x1, half, z0, z1) => box(x0, x1, -half, half, z0, z1, (X, Y, Z) => (Math.abs(Y) < 0.9 && Z > z0 + 0.9 && Z < z0 + 2.3 ? 'fire' : Math.hypot(Y - 1.3, Z - z1 + 1.1) < 0.55 || Math.hypot(Y + 1.2, Z - z1 + 1) < 0.45 ? 'white' : Math.abs(Z - z1 + 2.1) < 0.15 || Math.abs(Y + 2.1) < 0.15 ? 'brass' : 'soot'));

/** A cab roof arched over y, its crown at top, falling by `drop` at `half`; ribs of rivets, a rain strip, a sliding vent. */
export const arched = (S, x0, x1, half, top, drop, { m = 'black', edge = 'soot', vent = null } = {}) => {
  const z = Y => top - (Y / half) ** 2 * drop;
  return [P([x0, -half, top - drop - 1, x1, half, top], (X, Y, Z) => Z < z(Y) && Z > z(Y) - (S > 1 ? 0.45 : 1), (X, Y) => (Math.abs(Y) > half - 0.25 || X < x0 + 0.25 || X > x1 - 0.25 ? edge : S > 2 && [0.33, 0.67].some(t => rivets(Y, X - x0 - (x1 - x0) * t)) ? 'rivet' : S > 1 && Math.abs(Math.abs(Y) - half * 0.72) < 0.13 ? 'rivet' : m), (X, Y) => [0, Y * drop * 2 / half / half * 5, 5]),
    ...(vent === null ? [] : [box(vent - 1.2, vent + 1.2, -1.4, 1.4, top - 0.2, top + 0.35, (X, Y) => (S > 1 && (Math.abs(X - vent) > 0.95 || Math.abs(Y) > 1.15) ? 'rivet' : m))])];
};

/** An outside cylinder with its valves out of sight: barrel, covers with bolts, tail rod, slide bars and their bracket. */
export const cylinder = (S, o, FP, m, trim = 'bright') => both(s => {
  const [c0, c1] = o.cyl, { yc, cz, rcyl: r } = o, y = s * yc, mid = o.drivers[0] + o.L, Y = o.yw + 0.45;
  return [cylX(y, cz, r, c0, c1, (X) => (S > 1 && (Math.abs(X - c0 - 0.75) < 0.13 || Math.abs(X - c1 + 0.75) < 0.13) ? o.line || m : m)), P([c0 + 0.2, side(s, 3, yc + r)[0], cz, c1 - 0.2, side(s, 3, yc + r)[1], FP], (X, Yy, Z) => s * Yy < yc + r - Math.max(0, Z - cz - 1.4) ** 2 * 0.55, (X) => (S > 1 && (Math.abs(X - c0 - 0.75) < 0.13 || Math.abs(X - c1 + 0.75) < 0.13) ? o.line || m : m), (X, Yy, Z) => [0, s, 0.1 + Math.max(0, Z - cz - 1) * 0.5]),
    ...[[c1 - 0.35, c1 + 0.1], [c0 - 0.1, c0 + 0.35]].map(q => cylX(y, cz, r + 0.18, ...q, 'iron')), cylX(y, cz, r * 0.62, c1, c1 + 0.4, trim), cylX(y, cz, 0.45, c0 - 0.4, c0, 'brass'),
    ...(S > 2 ? [30, 90, 150, 210, 270, 330].map(a => cylX(y + (r - 0.2) * Math.cos(a / 57.3), cz + (r - 0.2) * Math.sin(a / 57.3), 0.18, c1, c1 + 0.3, trim)) : []), ...[c0 + 0.6, c1 - 0.6].map(x => box(x - 0.12, x + 0.12, y - 0.12, y + 0.12, cz - r - 0.7, cz - r, 'brass')),
    ...[-1.2, 0.95].map(d => box(mid - o.rc - 1.4, c0, ...side(s, Y + 0.5, Y + 1.05), cz + d, cz + d + 0.25, 'iron')), box(mid - o.rc - 1.7, mid - o.rc - 1.3, ...side(s, 2.4, Y + 1.1), cz - 1.4, FP - 0.3, 'soot')];
});

/**
 * A six-wheeled tender, +x facing its engine. o: the livery and { FP, H (top of its sides), half, axles, r, val, text, ink, size
 * (of the letters), outside (frames outside the wheels, with springs above the plate's edge) }.
 */
export function britTender(S, o) {
  const { FP, H, half: F, axles, text, ink = 'line', size = 2, paint, edge, line, val } = o, face = lining(o), sign = letters(text), W = textWidth(text) * size, mid = (FP + H) / 2 - 0.3, blocks = [...text].map((c, i) => [c, textWidth(text.slice(0, i + 1)) * size]).filter(q => q[0] !== ' ').map(q => q[1] - 0.4 * size);
  return [
    ...chassis(S, -F, F, FP, { val, line }, 5), box(-F - 0.3, -F, -5, 5, FP - 0.35, FP, 'soot'),
    box(-F + 0.2, F - 0.4, -4.6, 4.6, FP, H, (X, Y, Z) => {
      if (Z > H - 0.25) return S > 2 && rivets(X, Math.abs(Y) - 3.9) ? 'rivet' : 'soot';
      if (X < 0.45 - F) return face(S, Y, Z, -4.2, 4.2, FP + 0.5, H - 0.5); if (X > F - 0.65) return edge;
      const u = Y > 0 ? X + W / 2 : W / 2 - X; if ((S > 2 || (S === 2 && size >= 2)) && sign(u / size, (Z - mid) / size + 0.62)) return ink; if (S === 2 && size < 2 && Math.abs(Z - mid) < 0.3 * size && blocks.some(b => Math.abs(u - b) < 0.27 * size)) return ink;
      return face(S, X, Z, 0.7 - F, F - 0.9, FP + 0.5, H - 0.5);
    }),
    ...both(s => [
      P([0.2 - F, side(s, 4.3, 5.1)[0], H - 0.1, F - 0.4, side(s, 4.3, 5.1)[1], H + 1.1], (X, Y, Z) => Math.abs(s * Y - 4.45 - (Z - H) ** 2 * 0.42) < 0.22, (X, Y, Z) => (Z > H + 0.85 && S > 1 ? 'soot' : edge)),                                    // the flared top
      ...(S > 1 ? [F - 0.5, 0.3 - F].flatMap(x => pipe([[x, s * 4.9, FP + 0.6], [x, s * 4.9, H - 0.2]], 0.15, 'bright')) : []),
      // frames outside the wheels with a horn guide at each axle, springs with their hangers
      P([-F, side(s, 4.25, 4.55)[0], 1.9, F, side(s, 4.25, 4.55)[1], FP - 0.9], (X, Y, Z) => { const d = Math.min(...axles.map(c => Math.abs(X - c))), q = (axles[1] - axles[0]) / 2, k = Math.min(...[axles[0] + q, axles[1] + q].map(c => Math.hypot((X - c) * 0.6, Z - 3.6))); return Z > (d < 1.1 ? 1.9 : 2.9) && k > 0.9; }, (X, Y, Z) => (S > 2 && rivets(X, Z - FP + 1.3, 0.75) ? 'rivet' : val)),
      ...axles.flatMap(c => [box(c - 0.8, c + 0.8, ...side(s, 4.45, 4.95), 1.9, 3.3, 'soot'), box(c - 0.45, c + 0.45, ...side(s, 4.85, 5.1), 2.1, 3, 'brass'), box(c - 0.14, c + 0.14, ...side(s, 4.6, 4.9), 3.2, 4.4, 'iron'),
        ...(S > 1 ? [0, 1, 2].map(i => box(c - 2.1 + i * 0.55, c + 2.1 - i * 0.55, ...side(s, 4.55, 4.95), 4.75 - i * 0.28, 4.98 - i * 0.28, S > 2 ? 'rivet' : 'soot')) : [])]),
      ...steps(F - 1.9, F - 0.5, FP).slice(s > 0 ? 0 : 4, s > 0 ? 4 : 8), ...steps(0.5 - F, 1.9 - F, FP).slice(s > 0 ? 0 : 4, s > 0 ? 4 : 8),
    ]),
    P([0.1 - F, -4.9, H - 0.1, 1.1 - F, 4.9, H + 1.1], (X, Y, Z) => Math.abs(X + F - 0.35 + (Z - H) ** 2 * 0.3) < 0.22, edge), box(-F + 3.4, -F + 3.7, -4.3, 4.3, H, H + 1.5, edge),                                       // its back, the plate that keeps the coal off the filler
    ...beam(S, -F - 0.4, -1, FP, { len: 1.8, paint: o.beam || 'verm' }), ...lampOn(S, -F - 0.1, 0, FP, -1), box(F, F + 0.9, -0.5, 0.5, 4, 4.8, 'iron'),
    ...coalHeap(3.8 - F, F - 1, 4, H - 0.4, H + 2.3, o.seed || 3), cylZ(-F + 1.9, 0, 0.95, H - 0.1, H + 0.6, 'soot'), cylZ(-F + 1.9, 0, 1.1, H + 0.5, H + 0.8, 'rivet'), box(F - 1.3, F - 0.5, -4.5, 4.5, H - 0.2, H + 0.7, edge),
    ...both(s => [cylZ(F - 0.9, s * 2.8, 0.2, H + 0.6, H + 1.7, 'iron'), box(F - 1, F - 0.8, s * 2.8 - 0.5, s * 2.8 + 0.5, H + 1.6, H + 1.8, 'brass')]),                                       // brake and water handles
  ];
}
