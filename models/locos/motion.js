// The moving parts of a steam engine, for one wheel turn `phase` (0..1): spoked wheels with
// counterweights, crankpins, coupling rods, the connecting rod, piston rod and crosshead on its
// slide bars, and Walschaerts valve gear (return crank, eccentric rod, expansion link, radius rod,
// combination lever, union link). Outside cylinders; the two sides are a quarter turn apart.
// Units as in kit.js: x along the engine (+x front), y across, z up; the wheels stand on z = 0.
import { P, box, cylX } from '../../render/voxel.js';

const TAU = Math.PI * 2;

/** A cylinder across the engine (along y), centre (x, z). */
export const cylY = (x, z, r, y0, y1, m) => P([x - r, y0, z - r, x + r, y1, z + r], (X, Y, Z) => (X - x) ** 2 + (Z - z) ** 2 <= r * r, m);

/** A bar between two points in the x-z plane, r thick, across y0..y1. */
export function rod(x0, z0, x1, z1, y0, y1, r, m) {
  const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1;
  return P([Math.min(x0, x1) - r, y0, Math.min(z0, z1) - r, Math.max(x0, x1) + r, y1, Math.max(z0, z1) + r], (X, Y, Z) => {
    const t = Math.max(0, Math.min(1, ((X - x0) * dx + (Z - z0) * dz) / l2));
    return (X - x0 - t * dx) ** 2 + (Z - z0 - t * dz) ** 2 <= r * r;
  }, m);
}

/**
 * A spoked wheel at (x, y) of radius r, turned by angle a (radians, forward rolling). spokes: count;
 * cw: the counterweight's centre angle (radians, before turning) or null; tyre and rim in iron, spokes in `paint`.
 */
export function spoked(x, y, r, a, { spokes = 12, cw = null, paint = 'red', half = 0.6, fine = false } = {}) {
  return P([x - r, y - half, 0, x + r, y + half, 2 * r], (X, Y, Z) => (X - x) ** 2 + (Z - r) ** 2 <= r * r, (X, Y, Z) => {
    const dx = X - x, dz = Z - r, d = Math.hypot(dx, dz), th = Math.atan2(dz, dx) + a;
    if (fine) {                                                   // double density: a thin tyre, a painted rim, spokes on a dark ground (else the far wheels show between them)
      if (d > r - 0.4) return 'steel'; if (d > r - 0.8) return paint; if (d < 0.4) return 'ash'; if (d < r * 0.24) return paint;
      if (cw !== null && Math.abs(((th - cw) % TAU + TAU + Math.PI) % TAU - Math.PI) < 0.62 && d > r * 0.5) return paint;
      return Math.abs(((th * spokes / TAU) % 1 + 1) % 1 - 0.5) * TAU / spokes * d < 0.3 ? paint : 'black';
    }
    if (d > r - 0.6) return 'steel';                              // tyre
    if (d > r - 1.05) return 'black';                             // rim
    if (d < 0.75) return 'brass';                                 // axle end
    if (d < 1.2) return 'spoke';                                  // boss
    if (cw !== null) { const g = Math.abs(((th - cw) % TAU + TAU + Math.PI) % TAU - Math.PI); if (g < 0.75 && d > r * 0.45) return 'black'; }
    return Math.abs(((th * spokes / TAU) % 1 + 1) % 1 - 0.5) < 0.22 ? 'spoke' : null;
  });
}

/**
 * How much faster a small wheel (radius r, `spokes` spokes) turns than a driver of radius R, rounded
 * so its spokes are back in place after one driver turn but do move between the 8 baked phases.
 */
export function smallTurn(R, r, spokes) {
  let n = Math.round(R / r * spokes);                              // spoke steps per driver turn
  if (n % 8 === 0) n += 2;                                         // else every phase looks the same
  return n / spokes;
}

/**
 * Both sides' motion. o: { drivers: [x...] (coupled axles, the first driven by the connecting rod, the others in any order),
 * R (driver radius), rc (crank throw), cyl: [x0, x1] (cylinder, front of the engine), cz (cylinder
 * centre height), L (connecting rod length), yw (wheel centre plane), yr (rod plane), paint, small:
 * [[x, r], ...] other wheels (turned to match), yc, rcyl (cylinder centre across, radius), cylinder (its colour, else paint), phase, fine (double density: thinner rods) }.
 */
export function motion(o) {
  const out = [], fine = !!o.fine, thin = fine ? 0.62 : 1, a0 = o.phase * TAU, { R, rc, L, cz } = o;
  for (const side of [1, -1]) {
    const a = a0 + (side > 0 ? 0 : Math.PI / 2), yw = side * o.yw, yr = side * o.yr, y1 = Math.min(yr, yr + side * 0.9), y2 = Math.max(yr, yr + side * 0.9);
    const pinAt = x => [x + rc * Math.cos(-a), R + rc * Math.sin(-a)];
    for (const x of o.drivers) out.push(spoked(x, yw, R, a, { spokes: o.spokes || 14, cw: Math.PI, paint: o.paint, fine }));
    // smaller wheels turn faster
    for (const [x, r] of o.small || []) out.push(spoked(x, yw, r, a * smallTurn(R, r, fine ? 6 : 10), { spokes: fine ? 6 : 10, paint: o.paint, half: 0.5, fine }));
    // coupling rod through the crankpins (they all move together)
    const pins = o.drivers.map(pinAt);
    for (const [px, pz] of pins) out.push(cylY(px, pz, fine ? 0.65 : 0.55, Math.min(yw, yr), Math.max(yw, yr) + 0.4 * side, fine ? 'steel' : 'brass'));
    const ends = [...pins].sort((p, q) => p[0] - q[0]), [p0, p1] = [ends[0], ends[ends.length - 1]];
    out.push(rod(p0[0], p0[1], p1[0], p1[1], y1, y2, 0.6 * thin, fine ? 'band' : 'steel'));
    // crosshead on the slide bars, connecting rod to the main crankpin, piston rod into the cylinder
    const [mx, mz] = pins[0], hx = mx + Math.sqrt(L * L - (mz - cz) ** 2), [c0, c1] = o.cyl;
    const yo1 = Math.min(yr + side * 0.9, yr + side * 1.9), yo2 = Math.max(yr + side * 0.9, yr + side * 1.9);
    out.push(rod(mx, mz, hx, cz, yo1, yo2, 0.65 * thin, 'steel'));                                    // connecting rod
    out.push(box(hx - 0.9, hx + 0.9, yo1, yo2, cz - 0.8, cz + 0.8, fine ? 'steel' : 'brass'));                // crosshead
    out.push(rod(hx, cz, c0 + 0.5, cz, yo1 + 0.2, yo2 - 0.2, 0.3, 'iron'));                 // piston rod
    const sb0 = o.drivers[0] + L - rc - 1.2;                                                // fixed, whatever the phase
    for (const dz of [-1.15, 1.15]) out.push(box(sb0, c0, yo1, yo2, cz + dz - 0.2, cz + dz + 0.2, 'iron'));   // slide bars
    const yc = side * o.yc, rcy = o.rcyl, cp = o.cylinder || o.paint;
    out.push(cylX(yc, cz, rcy, c0, c1, cp), cylX(yc, cz, rcy + 0.2, c0, c0 + 0.5, 'iron'), cylX(yc, cz, rcy + 0.2, c1 - 0.5, c1, 'iron'), cylX(yc, cz, 0.6, c1, c1 + 0.4, fine ? 'iron' : 'brass'));
    out.push(box(c0 + 0.3, c1 - 0.3, yc - 1.1, yc + 1.1, cz + rcy - 0.3, cz + rcy + 1.3, cp), box(c0 + 0.1, c1 - 0.1, yc - 1.2, yc + 1.2, cz + rcy + 1.3, cz + rcy + 1.6, 'black'));   // valve chest
    // Walschaerts: return crank 90 degrees ahead of the pin, eccentric rod to the foot of the
    // expansion link; the link rocks, the radius rod carries its swing to the combination lever,
    // which the crosshead swings at its foot through the union link; the lever's top drives the valve.
    const ex = mx + 1.1 * Math.cos(-a + Math.PI / 2), ez = mz + 1.1 * Math.sin(-a + Math.PI / 2);
    const kx = mx + L * 0.55, kz = cz + 2.6, swing = Math.atan2(ez - mz, L * 0.55) * 0.9;
    const lx0 = kx + 1.3 * Math.sin(swing), lz0 = kz - 1.3 * Math.cos(swing), lx1 = kx - 1.3 * Math.sin(swing), lz1 = kz + 1.3 * Math.cos(swing);
    const yv1 = Math.min(yr - side * 0.1, yr + side * 0.9), yv2 = Math.max(yr - side * 0.1, yr + side * 0.9);
    out.push(rod(mx, mz, ex, ez, y1 - (side > 0 ? 0 : 0.3), y2 + (side > 0 ? 0.3 : 0), 0.45, 'red'));   // return crank
    out.push(rod(ex, ez, lx0, lz0, yv1, yv2, 0.35, 'iron'));                                  // eccentric rod
    out.push(rod(lx0, lz0, lx1, lz1, yv1, yv2, 0.55, 'black'));                               // expansion link
    const vx = c0 - 0.2, vz = cz + o.rcyl + 0.6, top = [vx, vz + 0.6], foot = [hx - 0.2, cz - 1.6];
    const bx = kx + 0.4 * Math.sin(swing), bz = kz + 0.6;
    out.push(rod(bx, bz, top[0] - 0.2, top[1] - 0.5, yv1, yv2, 0.35, 'iron'));               // radius rod
    out.push(rod(top[0], top[1], foot[0], foot[1], yo1, yo2, 0.35, 'iron'));                  // combination lever
    out.push(rod(foot[0], foot[1], hx, cz - 0.6, yo1, yo2, 0.3, 'iron'));                     // union link
    out.push(rod(vx, vz, c1 - 0.2, vz, yv1, yv2, 0.25, 'iron'));                              // valve spindle
  }
  return out;
}
