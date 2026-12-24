// The running gear of a steam engine for the closest zoom (PLAN §69), at any wheel angle, not just 8 of them: wheels,
// coupling and connecting rods, crossheads, piston rods and the whole Walschaerts gear, worked out as the real linkage.
//   liveGear(o, dist)   what moves, as parts for render/live.js, dist: how far the engine has rolled (world units)
//   fixedGear(o)        what stands still: slide bars, cylinders, valve chests, brackets (for the engine's body)
//   linkage(o, a)       where every pin is with the driven wheel turned by a (tested)
// Outside cylinders, the right side (-y) a quarter turn after the left. Units as in kit.js; the wheels stand on z = 0.
// Valves with inside admission: the return crank trails the pin by 90 degrees, the radius rod holds the lever above the valve.
import { P, box, cylX } from '../../render/voxel.js';

const TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU);

/** Where two circles meet: round (x0, z0) with r0 and round (x1, z1) with r1; the lower point. */
function meet(x0, z0, r0, x1, z1, r1) {
  const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz), a = (d * d + r0 * r0 - r1 * r1) / (2 * d), h = Math.sqrt(Math.max(0, r0 * r0 - a * a)), mx = x0 + a * dx / d, mz = z0 + a * dz / d;
  const p = [mx + h * dz / d, mz - h * dx / d], q = [mx - h * dz / d, mz + h * dx / d]; return p[1] < q[1] ? p : q;
}

/** The gear's fixed measures from an engine's `o`: everything that doesn't depend on the wheel's angle. */
export function measures(o) {
  const x = o.drivers[0], { R, rc, L, cz } = o, e = o.ecc || 0.9;                      // e: the return crank's end, from the axle
  const link = { x: o.link[0], z: o.link[1], half: 1.15, tail: 1.9 };                   // the expansion link: its pivot, half its slot, its tail below
  const rodE = Math.hypot(link.x - x, link.z - link.tail - R);                         // eccentric rod: the link stands upright in the middle
  const vz = cz + o.rcyl + 0.65, vx = o.cyl[0] - 1.9, up = 0.55, drop = o.drop || 4.5;             // valve spindle; the lever's arms above and below it
  const die = -0.62, dz = link.z + die, bar = Math.hypot(vx - link.x, vz + up - dz);     // the die block below the pivot: full gear forward
  const arm = o.arm || 2.1, mid = x + Math.sqrt(L * L - (R - cz) ** 2), union = vx - mid;          // the crosshead's arm down, the union link
  return { x, R, rc, L, cz, e, link, rodE, vz, vx, up, drop, die, bar, arm, union };
}

/** Every pin of one side with the driven wheel turned by a (radians, forward). */
export function linkage(o, a) {
  const m = measures(o), { x, R, rc, L, cz, e, link } = m;
  const pin = [x + rc * Math.cos(-a), R + rc * Math.sin(-a)], ecc = [x + e * Math.cos(-a + Math.PI / 2), R + e * Math.sin(-a + Math.PI / 2)];
  const cross = [pin[0] + Math.sqrt(L * L - (pin[1] - cz) ** 2), cz];
  const tail = meet(ecc[0], ecc[1], m.rodE, link.x, link.z, link.tail), tilt = Math.atan2(tail[0] - link.x, link.z - tail[1]);     // + : its foot forward
  const at = u => [link.x - u * Math.sin(tilt), link.z + u * Math.cos(tilt)], die = at(m.die);
  const foot0 = [cross[0], cz - m.arm];
  let lean = 0, valve = m.vx, top, foot;                                                // the lever: its top held by the radius rod, its foot by the union link
  for (let i = 0; i < 12; i++) {
    top = [0, m.vz + m.up * Math.cos(lean)]; top[0] = die[0] + Math.sqrt(m.bar ** 2 - (top[1] - die[1]) ** 2); valve = top[0] + m.up * Math.sin(lean);
    const fz = m.vz - m.drop * Math.cos(lean), fx = foot0[0] + Math.sqrt(Math.max(0, m.union ** 2 - (fz - foot0[1]) ** 2)); foot = [fx, fz];
    lean = Math.asin(Math.max(-0.9, Math.min(0.9, (fx - valve) / m.drop)));
  }
  return { m, pin, ecc, cross, tail, tilt, link0: at(-link.half), link1: at(link.half), die, top, valve: [valve, m.vz], foot, arm: foot0, lean };
}

/** The same without outside valve gear: only the crank pin and the crosshead. */
function driven(o, a) { const x = o.drivers[0], pin = [x + o.rc * Math.cos(-a), o.R + o.rc * Math.sin(-a)]; return { m: o, pin, cross: o.cyl && [pin[0] + Math.sqrt(o.L * o.L - (pin[1] - o.cz) ** 2), o.cz] }; }

// ---- parts ----
// A live part: { b: bounds, f(x, z) -> material or null, n(x, z) -> the way its edge faces, across y0..y1 }; `out` its outer side.
const part = (x0, z0, x1, z1, y0, y1, f, n) => ({ x0, z0, x1, z1, y0: Math.min(y0, y1), y1: Math.max(y0, y1), f, n });

/** A bar between two pins: h half as high in the middle, a boss (radius r) round each pin with its bush; flute: a groove along it. */
function bar(p, q, y0, y1, { h = 0.3, r = 0.55, r1 = r, m = 'steel', flute = null, bush = 'iron' } = {}) {
  const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, R = Math.max(r, r1, h);
  const near = (x, z) => { const s = (x - p[0]) * ux + (z - p[1]) * uz; return [s, (z - p[1]) * ux - (x - p[0]) * uz]; };
  return part(Math.min(p[0], q[0]) - R, Math.min(p[1], q[1]) - R, Math.max(p[0], q[0]) + R, Math.max(p[1], q[1]) + R, y0, y1, (x, z) => {
    const X = x - p[0], Z = z - p[1], t = Z * ux - X * uz; if (t > R || t < -R) return null;             // (asked for every pixel: no arrays, no roots)
    const s = X * ux + Z * uz, a = s * s + t * t, b = (s - l) * (s - l) + t * t;
    if (a < r * r) return a < r * r * 0.18 ? bush : m; if (b < r1 * r1) return b < r1 * r1 * 0.18 ? bush : m;
    if (s < 0 || s > l || Math.abs(t) > h) return null;
    return flute && Math.abs(t) < h * 0.42 && s > r * 1.5 && s < l - r1 * 1.5 ? flute : m;
  }, (x, z) => { const [s, t] = near(x, z), a = Math.hypot(s, t), b = Math.hypot(s - l, t); return a < r + 0.1 && Math.abs(t) > h ? [x - p[0], z - p[1]] : b < r1 + 0.1 && Math.abs(t) > h ? [x - q[0], z - q[1]] : [-uz * Math.sign(t), ux * Math.sign(t)]; });
}
const block = (x0, x1, z0, z1, y0, y1, m) => part(x0, z0, x1, z1, y0, y1, () => m, (x, z) => (z > z1 - 0.15 ? [0, 1] : z < z0 + 0.15 ? [0, -1] : [x > (x0 + x1) / 2 ? 1 : -1, 0]));
const pinOf = (p, r, y0, y1, m = 'steel') => part(p[0] - r, p[1] - r, p[0] + r, p[1] + r, y0, y1, (x, z) => (Math.hypot(x - p[0], z - p[1]) < r ? m : null), (x, z) => [x - p[0], z - p[1]]);

/** A spoked wheel turned by a, two parts: tyre, painted rim, boss, crank boss and counterweight; and inside them the thinner, tapering spokes. */
function wheel(x0, r, a, y0, y1, { spokes = 13, rc = 0, weight = 0, paint = 'verm', disc = false }) {
  const step = TAU / spokes;
  const mid = (y0 + y1) / 2, thin = 0.17, ca = Math.cos(a), sa = Math.sin(a), edge = (x, z) => { const d = Math.hypot(x - x0, z - r), k = d > r - 0.6 ? 1 : -1; return [(x - x0) * k, (z - r) * k]; };
  return [part(x0 - r, 0, x0 + r, 2 * r, y0, y1, (x, z) => {
    const dx = x - x0, dz = z - r, d = Math.sqrt(dx * dx + dz * dz); if (d > r) return null;
    if (d > r - 0.34) return 'rodC'; if (d > r - 0.5) return 'coal'; if (d > r - 0.95) return paint;
    if (d < 0.42) return 'iron'; if (d < Math.max(0.6, r * 0.21)) return paint;
    const along = dx * ca - dz * sa, over = dz * ca + dx * sa;                             // towards the crank, and across that
    if (rc && (along - rc) * (along - rc) + over * over < 0.85 * 0.85) return paint;
    if (rc && Math.abs(over) < 0.6 && along > 0 && d < rc) return paint;
    if (weight) { const back = -along; if (back > r * (1 - weight)) return back < r * (1 - weight) + 0.22 ? 'coal' : paint; }
    return null;
  }, edge), disc ? part(x0 - r + 0.9, 0.9, x0 + r - 0.9, 2 * r - 0.9, mid - 0.3, mid + 0.3, (x, z) => {                // a wooden disc of eight pieces, bolted to its tyre
    const dx = x - x0, dz = z - r, d = Math.sqrt(dx * dx + dz * dz); if (d > r - 0.9) return null;
    const th = wrap(Math.atan2(dz, dx) + a), q = Math.abs(th - Math.round(th / step) * step) * d; return q < 0.14 ? 'coal' : 'mahog';
  }, edge) : part(x0 - r + 0.9, 0.9, x0 + r - 0.9, 2 * r - 0.9, mid - thin, mid + thin, (x, z) => {
    const dx = x - x0, dz = z - r, d = Math.sqrt(dx * dx + dz * dz); if (d > r - 0.9) return null;
    const th = wrap(Math.atan2(dz, dx) + a); return Math.abs(th - Math.round(th / step) * step) * d < 0.3 - 0.1 * d / r ? paint : null;
  }, edge)];
}

/** The light on two opposite ends of a wheel's rim, turning with it: at 1x all that shows of its turning (PLAN §87). */
const shine = (x0, r, a, y0, y1) => part(x0 - r, 0, x0 + r, 2 * r, Math.min(y0, y1), Math.max(y0, y1), (x, z) => {
  const dx = x - x0, dz = z - r, d = Math.hypot(dx, dz), th = Math.atan2(dz, dx) + a; return d < r && d > r - 1.3 && Math.abs(Math.cos(th)) > 0.8 ? 'steel' : null;
}, (x, z) => [x - x0, z - r]);

/**
 * What moves, for `dist` world units rolled. o: { drivers: [x...] (the driven one first), R, rc (crank), L (connecting rod),
 * cyl: [x0, x1], cz, rcyl, yc (cylinder), link: [x, z], yw, small: [[x, r, spokes]...], spokes, paint, flute (the groove in its rods) }.
 * glint: with a light on its small wheels, for the smallest size.
 * No link: its valve gear is out of sight between the frames; no cyl: its cylinders too. A tender: only small, yw, paint.
 */
export function liveGear(o, dist, glint = false) {
  const out = [], half = 0.45, { paint = 'verm', flute = 'verm' } = o;
  for (const s of [1, -1]) {
    const yw = s * o.yw, y = (a, b) => [s * a, s * b];
    for (const [x, r, n = 9] of o.small || []) out.push(...wheel(x, r, dist / r + x, yw - half, yw + half, { spokes: n, paint, disc: o.disc }), ...(glint ? [shine(x, r, dist / r, s * (o.yw + half), s * (o.yw + half + 0.1))] : []));
    if (!o.drivers) continue;
    const a = wrap(dist / o.R + (s > 0 ? 0 : Math.PI / 2)), Y = o.yw + half, k = o.link ? linkage(o, a) : driven(o, a), { m } = k;
    o.drivers.forEach((x, i) => out.push(...wheel(x, o.R, a, yw - half, yw + half, { spokes: o.spokes || 15, rc: o.rc, weight: i ? 0.3 : 0.42, paint })));
    const pins = o.drivers.map(x => [x + k.pin[0] - o.drivers[0], k.pin[1]]).sort((p, q) => p[0] - q[0]);
    for (const p of pins) out.push(pinOf(p, 0.34, ...y(Y - 0.2, Y + 0.75), 'steel'));
    for (let i = 1; i < pins.length; i++) out.push(bar(pins[i - 1], pins[i], ...y(Y + 0.08, Y + 0.5), { h: 0.4, r: 0.75, m: 'rodC', flute, bush: 'brass' }));      // coupling rods
    if (!o.cyl) continue;
    out.push(bar(k.pin, k.cross, ...y(Y + 0.58, Y + 1), { h: 0.42, r: 0.85, r1: 0.55, m: 'rodS', flute, bush: 'brass' }));       // connecting rod
    out.push(bar(k.cross, [o.cyl[0] + 0.4, m.cz], ...y(Y + 0.7, Y + 1), { h: 0.2, r: 0.2 }));                            // piston rod
    out.push(block(k.cross[0] - 1, k.cross[0] + 0.9, m.cz - 0.95, m.cz + 0.95, ...y(Y + 0.42, Y + 1.12), 'rodC'), pinOf(k.cross, 0.42, ...y(Y + 1, Y + 1.25), 'iron'));   // crosshead
    if (!o.link) continue;
    out.push(bar([k.cross[0], m.cz - 0.6], k.arm, ...y(Y + 1.1, Y + 1.35), { h: 0.22, r: 0.3, m: 'rodV' }));                          // its arm
    out.push(bar(k.pin, k.ecc, ...y(Y + 1.02, Y + 1.32), { h: 0.34, r: 0.55, r1: 0.42, m: 'rodV' }));                                // return crank
    out.push(bar(k.ecc, k.tail, ...y(Y + 1.34, Y + 1.6), { h: 0.22, r: 0.42, r1: 0.36, bush: 'brass', m: 'rodV' }));                  // eccentric rod
    out.push(bar(k.tail, [m.link.x, m.link.z], ...y(Y + 1.1, Y + 1.34), { h: 0.24, r: 0.3, m: 'rodV' }), bar(k.link0, k.link1, ...y(Y + 1.05, Y + 1.4), { h: 0.42, r: 0.42, flute: 'coal', m: 'castI', bush: 'castI' }));     // expansion link and its tail
    out.push(pinOf([m.link.x, m.link.z], 0.36, ...y(Y + 1.38, Y + 1.6), 'brass'));
    out.push(bar(k.die, k.top, ...y(Y + 1.42, Y + 1.64), { h: 0.22, r: 0.34, r1: 0.3, m: 'rodV' }));                                 // radius rod
    out.push(bar(k.top, k.foot, ...y(Y + 1.66, Y + 1.9), { h: 0.2, r: 0.3, m: 'rodV' }));                                          // combination lever
    out.push(bar(k.arm, k.foot, ...y(Y + 1.4, Y + 1.62), { h: 0.18, r: 0.28, m: 'rodV' }));                                        // union link
    out.push(bar(k.valve, [o.cyl[0] + 0.3, m.vz], ...y(Y + 1.3, Y + 1.6), { h: 0.16, r: 0.28, r1: 0.16, m: 'rodV' }));                 // valve spindle
  }
  return out;
}

/** What stands still of it, both sides, as voxel parts. */
export function fixedGear(o) {
  const out = [], m = measures(o), Y = o.yw + 0.45, [c0, c1] = o.cyl, { cz, rcyl: r } = o, cp = o.cylinder || 'soot', mid = m.x + o.L, top = o.top || 8.6;               // top: the underside of the running plate
  for (const s of [1, -1]) {
    const y = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)], yc = s * o.yc, vz = m.vz + 0.1;
    for (const dz of [-1.2, 0.95]) out.push(box(mid - o.rc - 1.4, c0, ...y(Y + 0.5, Y + 1.05), cz + dz, cz + dz + 0.25, 'iron'));          // slide bars, and what holds them behind
    out.push(box(mid - o.rc - 1.7, mid - o.rc - 1.3, ...y(2.4, Y + 1.1), cz - 1.4, top, 'soot'));
    out.push(cylX(yc, cz, r, c0, c1, cp), cylX(yc, cz, r + 0.2, c0, c0 + 0.45, 'ash'), cylX(yc, cz, r + 0.2, c1 - 0.45, c1, 'ash'), cylX(yc, cz, r * 0.62, c1, c1 + 0.35, 'soot'), cylX(yc, cz, 0.4, c1 + 0.3, c1 + 0.7, 'steel'), cylX(yc, cz, 0.5, c0 - 0.4, c0, 'brass'));
    out.push(cylX(yc, vz, 1, c0 - 0.2, c1 + 0.2, cp), cylX(yc, vz, 1.12, c0 - 0.2, c0 + 0.15, 'ash'), cylX(yc, vz, 1.12, c1 - 0.15, c1 + 0.2, 'ash'), box(c0 + 0.2, c1 - 0.2, ...y(o.yc - 1.2, o.yc + 0.95), cz + r * 0.4, vz + 0.2, cp));       // the piston valve above it
    for (const x of [c0 + 0.6, c1 - 0.6]) out.push(cylX(yc, cz - r - 0.15, 0.22, x - 0.2, x + 0.2, 'brass'), box(x - 0.1, x + 0.1, ...y(o.yc - 0.1, o.yc + 0.1), cz - r - 0.7, cz - r, 'brass'));       // drain cocks
    out.push(P([m.link.x - 0.9, y(3, Y + 1.05)[0], m.link.z - 0.5, m.link.x + 0.9, y(3, Y + 1.05)[1], top], (X, Yy, Z) => Math.abs(X - m.link.x) < 0.45 + (Z - m.link.z) * 0.25, 'soot'));                 // the link's bracket
  }
  return out;
}
