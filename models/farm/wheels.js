// What turns on the farm machines (PLAN §79), as flat parts for render/live.js: broad iron wheels with slanting cleats, a flywheel, belts and the
// combine's reel. asPrims() turns the same parts into voxels for the small sprites, so there is one drawing for every zoom.
import { P } from '../../render/voxel.js';
import { side } from '../locos/plates.js';

const TAU = Math.PI * 2, wrap = (a, n) => { const s = TAU / n; return a - s * Math.round(a / s); };
export const part = (x0, z0, x1, z1, y0, y1, f, n) => ({ x0, z0, x1, z1, y0: Math.min(y0, y1), y1: Math.max(y0, y1), f, n });
const round = (x0, z0, r, y0, y1, f, inner = 0) => part(x0 - r, z0 - r, x0 + r, z0 + r, y0, y1, (x, z) => { const dx = x - x0, dz = z - z0, d = Math.sqrt(dx * dx + dz * dz); return d > r || d < inner ? null : f(d, Math.atan2(dz, dx)); }, (x, z) => { const d = Math.hypot(x - x0, z - z0), k = inner && d < (r + inner) / 2 ? -1 : 1; return [(x - x0) * k, (z - z0) * k]; });

/** A road wheel turned by a, on both sides of the machine: tread from y0 to y1, a rim r thick, two rows of flat spokes, a boss. */
export const roadWheel = (x, r, a, y0, y1, { n = 12, paint = 'verm', cleats = 0, boss = 0.8, rim = 0.5 } = {}) => [1, -1].flatMap(s => {
  const y = (p, q) => side(s, p, q), w = y1 - y0;
  return [
    round(x, r, r, ...y(y0, y1), (d, t) => (cleats && d > r - 0.28 && Math.abs(wrap(t + a, cleats)) * r > 0.42 ? null : d > r - 0.3 ? 'castI' : paint), r - rim),
    round(x, r, r - rim * 0.8, ...y(y1 - w * 0.36, y1 - w * 0.18), (d, t) => (d < boss ? (d < boss * 0.5 ? 'brass' : paint) : Math.abs(wrap(t + a, n)) * d < 0.3 ? paint : null)),
    round(x, r, r - rim * 0.8, ...y(y0 + w * 0.12, y0 + w * 0.28), (d, t) => (d < boss ? 'castI' : Math.abs(wrap(t + a + Math.PI / n, n)) * d < 0.28 ? paint : null)),
    round(x, r, boss * 0.62, ...y(y0, y1 + 0.35), () => 'castI'),
  ];
});
/** What the body of a machine has of such a wheel: a hoop hidden in its rim, so that it throws a shadow and stands on the ground. */
export const hoop = (x, r, y0, y1) => [1, -1].map(s => P([x - r, side(s, y0, y1)[0] + 0.3, 0, x + r, side(s, y0, y1)[1] - 0.3, 2 * r], (X, Y, Z) => { const d = Math.hypot(X - x, Z - r); return d < r - 0.34 && d > r - 0.6; }, 'castI'));
/** A flywheel or belt pulley round (x, z) turned by a, y0 to y1. */
export const pulley = (x, z, r, a, y0, y1, { n = 5, paint = 'soot', rim = 0.5, bright = true } = {}) => {
  const m = (y0 + y1) / 2, w = Math.abs(y1 - y0); return [round(x, z, r, y0, y1, d => (bright && d > r - 0.2 ? 'bright' : paint), r - rim), round(x, z, r - rim * 0.8, m - w * 0.22, m + w * 0.22, (d, t) => { const q = Math.abs(wrap(t + a, n)) * d; return d < 0.6 ? 'castI' : q < 0.32 - 0.05 * d / r ? paint : null; })];
};
/** The bats of a reel: six boards on arms, across the machine. */
export const reel = (x, z, r, a, y0, y1, { n = 6, paint = 'plankL' } = {}) => [
  round(x, z, r + 0.3, y0, y1, (d, t) => { const q = wrap(t + a, n) * d; return d > r - 0.75 && Math.abs(q) < 0.32 ? paint : d < 0.32 ? 'castI' : null; }),
  ...[y0, y0 + (y1 - y0) * 0.33, y0 + (y1 - y0) * 0.67, y1 - 0.35].map(y => round(x, z, r + 0.1, y, y + 0.35, (d, t) => (Math.abs(wrap(t + a, n)) * d < 0.25 || Math.abs(d - r * 0.55) < 0.16 ? 'verm' : null))),
];
/** A crank and its rod: pin at radius rc round (x, z), the other end at (x1, z1) along a slide. */
export const crank = (x, z, rc, a, x1, z1, y0, y1) => {
  const px = x + rc * Math.cos(-a), pz = z + rc * Math.sin(-a), dx = x1 - px, dz = z1 - pz, l = Math.hypot(dx, dz);
  return [part(Math.min(px, x1) - 0.5, Math.min(pz, z1) - 0.5, Math.max(px, x1) + 0.5, Math.max(pz, z1) + 0.5, y0, y1, (X, Z) => { const u = ((X - px) * dx + (Z - pz) * dz) / l, v = Math.abs((X - px) * -dz + (Z - pz) * dx) / l; return Math.hypot(X - px, Z - pz) < 0.5 ? 'brass' : u > 0 && u < l && v < 0.22 ? 'bright' : null; }, () => [0, 1]),
    round(x, z, rc + 0.45, y0 - (y1 - y0) * 0.9, y0, (d, t) => (Math.cos(t + a) > 0.2 || d < 0.5 ? 'castI' : null))];
};
/** A belt between two pulleys, crossing nothing: its two runs. */
export const belt = (x0, z0, r0, x1, z1, r1, y0, y1) => {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), R = Math.max(r0, r1) + 0.3;
  return [part(Math.min(x0, x1) - R, Math.min(z0, z1) - R, Math.max(x0, x1) + R, Math.max(z0, z1) + R, y0, y1, (X, Z) => { const u = ((X - x0) * dx + (Z - z0) * dz) / l, v = Math.abs((X - x0) * -dz + (Z - z0) * dx) / l, w = r0 + (r1 - r0) * u / l; return u > 0 && u < l && Math.abs(v - w) < 0.2 ? 'choc' : null; }, () => [0, 1])];
};
export const asPrims = parts => parts.map(p => P([p.x0, p.y0, p.z0, p.x1, p.y1, p.z1], (X, Y, Z) => !!p.f(X, Z), (X, Y, Z) => p.f(X, Z) || 'castI', (X, Y, Z) => { const [a, b] = p.n(X, Z); return Math.abs(Y - p.y0) < 0.5 ? [0, -1, 0] : Math.abs(Y - p.y1) < 0.5 ? [0, 1, 0] : [a, 0, b]; }));
