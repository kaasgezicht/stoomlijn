// The moving parts of the coal and iron stations (PLAN §3, §25), drawn per frame by render/bulk.js.
// Loading gallery, chute carriage, feeder and pit: x along the track, y across (0 = its middle, the
// camera at +y, the yard at -y), z from the track's height. Mine and factory parts stand on z = 0.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { bar } from '../wood/gantry.js';
import { GALLERY as G } from './layout.js';

/** One tile of the loading gallery: two trestles, the belt with coal or ore on it, a handrail. */
export function gallery(m) {
  const y = G.y, z = G.floor, out = [];
  for (const s of [-1, 1]) out.push(bar([0, y + s * 4, z - 1], [0, y + s * 5.4, 0], 0.8, 'timber'));
  out.push(bar([0, y - 5, 3], [0, y + 4.4, z - 6], 0.45, 'timber'), bar([0, y + 5, 3], [0, y - 4.4, z - 6], 0.45, 'timber'));
  out.push(box(-8, 8, y - 4.6, y + 4.6, z - 1.6, z, 'timber'), box(-8, 8, y - 4.8, y - 4.2, z - 3.4, z - 1.6, 'wood'), box(-8, 8, y + 4.2, y + 4.8, z - 3.4, z - 1.6, 'wood'));
  out.push(box(-8, 8, y - 2.4, y + 2.4, z, z + 1, 'black'), P([-8, y - 1.8, z + 1, 8, y + 1.8, z + 2.6], (X, Y, Z) => Z - z - 1 < 1.4 * (1 - ((Y - y) / 1.9) ** 2) + 0.5 * Math.sin(X * 2.1), m));
  out.push(box(-8, 8, y - 4.7, y - 4.4, z + 3.2, z + 3.6, 'iron'), box(-0.2, 0.2, y - 4.7, y - 4.3, z, z + 3.4, 'iron'));
  return out;
}

/** The chute carriage: a portal over the belt with a hopper, the arm out over the track, a winch hut. */
export function carriage() {
  const y = G.y, z = G.floor, out = [];
  for (const x of [-4, 4]) for (const s of [-1, 1]) out.push(box(x - 0.6, x + 0.6, y + s * 3.6 - 0.6, y + s * 3.6 + 0.6, z, z + 8, 'colR'), cylX(y + s * 3.6, z + 0.9, 0.9, x - 1.4, x + 1.4, 'iron'));
  out.push(box(-5, 5, y - 4.4, y + 4.4, z + 8, z + 9, 'colR'));
  out.push(box(-3, 3, y - 3.6, y + 0.6, z + 9, z + 14, (X, Y, Z) => (Z > z + 10.6 && Z < z + 13 ? 'glass' : 'timber')), box(-3.6, 3.6, y - 4.2, y + 1.2, z + 14, z + 14.8, 'roof'));
  for (const x of [-2.6, 2.6]) out.push(bar([x, y + 1, z + 5.4], [x, 1.6, z + 3.4], 0.6, 'colR'));                  // the arm, falling to the track
  out.push(P([-2.2, y + 1, z + 2, 2.2, 2, z + 6], (X, Y, Z) => { const d = Z - (z + 5.2 - (Y - y - 1) * 2 / (1 - y)); return d < 0 && d > -1.4; }, 'iron'));   // its trough
  out.push(bar([0, y + 1, z + 13], [0, 1, z + 5.4], 0.3, 'black'));                                                  // stay
  out.push(box(-2.8, 2.8, -2.6, 2.6, G.spoutTop, z + 5.4, 'colR'), box(-3.2, 3.2, -3, 3, z + 5, z + 5.6, 'iron'));   // the head over the track
  return out;
}

/** The telescopic spout under the head; ph 0 (up) .. 0.75 (down on the wagon). */
export function spout(ph = 0) {
  const zb = G.spoutUp + (G.spoutDown - G.spoutUp) * Math.min(1, ph / 0.75), n = 3, out = [];
  const tube = (z0, z1, r) => P([-r, -r, z0, r, r, z1], (X, Y) => Math.hypot(X, Y) > r - 0.8, (X, Y, Z) => (Z < z0 + 0.7 ? 'black' : 'steel'));
  for (let k = 0; k < n; k++) { const top = G.spoutTop - (G.spoutTop - zb) * k / n; out.push(tube(top - (G.spoutTop - zb) / n - 0.6, top, 2.4 - k * 0.4)); }
  return out;
}

/** The feeder from the bunker to the gallery's belt (along y), roofed. y = 0 at the gallery's middle. */
export const feeder = () => [box(-3, 3, -14, 1, G.floor + 1, G.floor + 5, (X, Y, Z) => (Math.floor((Y + 99) / 2) % 2 ? 'timber' : 'wood')), box(-3.8, 3.8, -14.4, 1.8, G.floor + 5, G.floor + 6, 'roof'),
  box(-0.8, 0.8, -8, -6.4, 0, G.floor + 1, 'timber')];

/** The unloading pit, one tile: gratings between and beside the rails, a stone edge. */
export function pit() {
  const grate = (y0, y1) => box(-8, 8, y0, y1, 0.2, 0.9, X => (((X + 16) % 2) < 1 ? 'iron' : 'black'));
  return [grate(-2.2, 2.2), grate(-6.4, -3.9), grate(3.9, 6.4), box(-8, 8, -7.6, -6.4, -0.6, 1.3, 'stone'), box(-8, 8, 6.4, 7.6, -0.6, 1.3, 'stone')];
}

/** The side doors of a hopper over the pit, hinged at the top, on the camera's side; ph 0 (just ajar) .. 0.75 (wide open). */
export function doors(ph = 0) {
  const a = 0.25 + ph * 1.1, dy = Math.sin(a), dz = Math.cos(a), y0 = 4.9, z0 = 7.4, len = 3.8;
  const flap = (x0, x1) => P([x0, y0 - 0.8, z0 - len - 1, x1, y0 + len + 1, z0 + 1], (X, Y, Z) => { const u = (Y - y0) * dy - (Z - z0) * dz, v = (Y - y0) * dz + (Z - z0) * dy; return u >= 0 && u <= len && Math.abs(v) < 0.6; },
    X => (Math.abs(X - x0) < 0.9 || Math.abs(X - x1) < 0.9 ? 'iron' : 'rust'));
  return [flap(-5, -0.5), flap(0.5, 5), cylX(y0, z0, 0.7, -5.4, 5.4, 'iron')];
}

/** A winding wheel in the x-z plane, centre at the origin; ph turns it one spoke (60 degrees). */
export function windingWheel(ph = 0) {
  const r = 5.6, ro = ph * Math.PI / 3;
  return [P([-r, -0.7, -r, r, 0.7, r], (X, Y, Z) => X * X + Z * Z <= r * r, (X, Y, Z) => {
    const d = Math.hypot(X, Z), a = Math.atan2(Z, X) + ro;
    return d > r - 1 ? 'iron' : d < 1.1 ? 'brass' : Math.abs((((a * 3 / Math.PI) % 1) + 1) % 1 - 0.5) < 0.13 ? 'colR' : null;
  }), box(-0.5, 0.5, -1.6, 1.6, -0.5, 0.5, 'black')];
}

/** The cage: an open iron frame with a roof. */
export function cage() {
  const out = [box(-3, 3, -2.6, 2.6, 0, 0.8, 'iron'), box(-3, 3, -2.6, 2.6, 7.4, 8.4, 'black')];
  for (const x of [-2.7, 2.7]) for (const y of [-2.3, 2.3]) out.push(box(x - 0.3, x + 0.3, y - 0.3, y + 0.3, 0, 8, 'iron'));
  return out;
}

/** A mine tub on its wheels, load 'coal', 'ore' or null. ph: 0 level, 1/4 on the incline, 1/2 and 3/4 tipping over its front (+x). */
export function tub(load, ph = 0) {
  const turn = [0, -incline, 0.55, 1.05][Math.floor(ph * 4 + 1e-6)], c = Math.cos(turn), s = Math.sin(turn), px = turn > 0 ? 3 : 0;
  // the shape in its own frame, turned about (px, 0): test each voxel there
  const inside = (X, Z) => [px + (X - px) * c - Z * s, (X - px) * s + Z * c];
  return [P([-8, -2.6, -8, 9, 2.6, 9], (X, Y, Z) => {
    const [x, z] = inside(X, Z);
    if (z > 0 && z < 1.7 && Math.abs(Y) > 1.2 && Math.abs(Y) < 2.1) return (Math.abs(x) - 2) ** 2 + (z - 0.85) ** 2 < 0.8;
    if (Math.abs(Y) > 2.5 || z < 1.6 || z > 6) return false;
    const w = 3.2 + (z - 1.6) * 0.25;
    return z <= 5 ? Math.abs(x) <= w : !!load && turn <= 0 && z - 5 < 1.1 * (1 - (x / w) ** 2) * (1 - (Y / 3) ** 2);
  }, (X, Y, Z) => {
    const [x, z] = inside(X, Z), w = 3.2 + (z - 1.6) * 0.25;
    if (z < 1.7) return 'iron';
    if (z > 5) return load;
    if (z > 2.4 && Math.abs(x) < w - 0.8 && Math.abs(Y) < 1.8) return load && turn < 0.8 ? load : z > 3.2 ? null : 'black';
    return Math.abs(z - 4.6) < 0.4 ? 'iron' : 'wood';
  })];
}
/** The iron mine's incline (radians), for the tubs that climb it. */
const incline = Math.atan2(34, 63);

/** The conveyor from the pit up to a stockpile (climbing towards -y), 22 units long; ph moves the lumps. */
export function conveyor(m, ph = 0) {
  const L = 21, z0 = 1, z1 = 19, zAt = y => z0 + (z1 - z0) * -y / L, out = [];
  const slab = (w, a, b, mat) => P([-w, -L, z0 + a, w, 0, z1 + b], (X, Y, Z) => { const d = Z - zAt(Y); return d >= a && d <= b; }, mat);
  out.push(slab(2.2, -1.4, 0, 'timber'), P([-1.7, -L, z0, 1.7, 0, z1 + 2], (X, Y, Z) => { const d = Z - zAt(Y); return d >= 0 && d < 0.6 + 1.3 * Math.max(0, Math.sin((Y / 5 - ph) * -2 * Math.PI)) * (1 - (X / 2) ** 2); }, (X, Y, Z) => (Z - zAt(Y) < 0.6 ? 'black' : m)));
  for (const x of [-2.4, 2.4]) out.push(bar([x, 0, z0 + 0.6], [x, -L, z1 + 0.6], 0.4, 'iron'), bar([x, -12, zAt(-12)], [x * 1.5, -12, 0], 0.5, 'timber'), bar([x, -L + 1, zAt(-L + 1)], [x * 1.6, -L + 1, 0], 0.5, 'timber'));
  out.push(cylX(-L, z1, 1.2, -2.6, 2.6, 'iron'));
  return out;
}

/** A stockpile; ph 0 (a scatter) .. 0.875 (full). */
export function pile(m, ph = 0) {
  const f = 0.15 + ph / 0.875 * 0.85, r = 3 + 7.5 * Math.sqrt(f), h = 1 + 13 * f;
  return [P([-r, -r, 0, r, r, h + 1], (X, Y, Z) => Z <= h * (1 - Math.hypot(X, Y) / r) + 0.7 * Math.sin(X * 1.3) * Math.sin(Y * 1.7 + 1), m)];
}

/** The skip car on the furnace's incline. */
export const skipCar = m => [box(-3, 3, -2.4, 2.4, 1, 5, (X, Y, Z) => (Z > 4 && Math.abs(X) < 2.2 && Math.abs(Y) < 1.6 ? m : 'colR')), cylX(-2, 1, 0.9, -2, 2, 'iron'), cylX(2, 1, 0.9, -2, 2, 'iron')];

/** Flames at the furnace throat; ph flickers. */
export const flame = (ph = 0) => [P([-3.4, -3.4, 0, 3.4, 3.4, 11], (X, Y, Z) => {
  const a = ph * 2 * Math.PI, dx = 0.9 * Math.sin(Z * 0.6 + a), dy = 0.7 * Math.cos(Z * 0.7 + a);
  return Math.hypot(X - dx * Z / 8, Y - dy * Z / 8) < 3.2 * (1 - Z / (9.4 + 1.4 * Math.sin(a + X)));
}, 'fire')];

/** Molten iron running from the taphole (at y = 0) along its channel to the casting shed (towards -x). */
export const tapping = (ph = 0) => [P([-15, -1, 0, 1, 1, 1.4], (X, Y, Z) => Math.abs(Y) < 0.7 + 0.3 * Math.sin(X * 1.7 + ph * 2 * Math.PI) && Z < 1.2, 'fire'), box(-15, 1, -1.8, -1.1, 0, 1.4, 'stone'), box(-15, 1, 1.1, 1.8, 0, 1.4, 'stone')];
