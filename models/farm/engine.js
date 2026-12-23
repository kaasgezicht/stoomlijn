// The farm's traction engine (PLAN §79), after the general purpose engines of Fowler, Burrell and Aveling & Porter: a horizontal
// boiler that is the frame as well, the cylinder on top of it near the chimney, the crank over the firebox with a flywheel beside
// it, tall hind wheels with slanting cleats, a tender for coal and water that carries the driver. x forward, the middle between the axles.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { both, side, pipe, turned, boxDoor, bust, coalHeap, rivets, panel } from '../locos/plates.js';
import { brighter } from '../locos/british.js';
import { roadWheel, pulley, crank, hoop, asPrims } from './wheels.js';

export const HIND = { x: -4.4, r: 4 }, FRONT = { x: 5.6, r: 2.5 }, SHAFT = { x: -3.4, z: 10.3 }, CHIMNEY = [7, 16.4];
const BZ = 7.2, R = 2.15;
export const engineGear = d => [
  ...roadWheel(HIND.x, HIND.r, d / HIND.r, 3.5, 5.6, { cleats: 18, n: 12, rim: 0.65, boss: 0.95 }), ...roadWheel(FRONT.x, FRONT.r, d / FRONT.r, 2.7, 4.1, { n: 8, rim: 0.5, boss: 0.65 }),
  ...pulley(SHAFT.x, SHAFT.z, 2.9, d * 1.6, 2.75, 3.5, { n: 5, paint: 'gnr', rim: 0.6 }), ...crank(SHAFT.x, SHAFT.z, 0.85, d * 1.6, 1.4, SHAFT.z - 0.1, -0.5, -0.05), ...pulley(SHAFT.x, SHAFT.z, 1.5, -d * 1.6, -3.3, -2.7, { n: 4, paint: 'castI', rim: 0.45 }),
];

export function engine(S = 4) {
  const f = S > 1, ff = S > 2, green = (u, v, a, b, c, d) => (f ? panel(u, v, a, b, c, d, 'gnr', 'gnrD', 'line', ff ? 0.25 : 0.35, 0.6) : 'gnr'), out = [];
  out.push(...hoop(HIND.x, HIND.r, 3.5, 5.6), ...hoop(FRONT.x, FRONT.r, 2.7, 4.1));
  // boiler: lagged barrel with brass bands, firebox, smokebox on its perch
  out.push(cylX(0, BZ, R, -2.2, 5.4, X => (f && [-1.9, 1.6, 5.1].some(b => Math.abs(X - b) < (ff ? 0.18 : 0.28)) ? 'brass' : 'gnr')), P([-5.4, -2.2, 3.4, -2, 2.2, BZ + R + 0.15], (X, Y, Z) => Z < BZ || Y * Y + (Z - BZ) ** 2 < (R + 0.15) ** 2, (X, Y, Z) => (ff && (rivets(X, Z - 4) || rivets(Z, X + 5.1)) ? 'line' : Z > BZ + 0.3 ? 'gnr' : green(X, Z, -5.2, -2.2, 3.7, BZ))),
    cylX(0, BZ, R + 0.12, 5.4, 8.2, (X, Y, Z) => (ff && (rivets(Y * 2, X - 5.7) || rivets(Y * 2, X - 7.9)) ? 'rivet' : 'soot')), cylX(0, BZ, R + 0.3, 8, 8.25, 'soot'), ...boxDoor(8.2, BZ, R - 0.35, S, 'soot', 'soot'));
  if (f) out.push(cylX(0, BZ + 0.1, 0.45, 8.6, 9.2, 'bright'));
  // the chimney, straight with a copper-capped top
  out.push(turned(CHIMNEY[0], 0, [[BZ + 1.7, 1.35], [BZ + 2.5, 0.92], [14.5, 0.78], [15, 0.82]], 'soot'));
  out.push(turned(CHIMNEY[0], 0, [[14.6, 0.85], [15.1, 1], [15.8, 1.4], [16.4, 1.25]], 'copper', 15.9));
  // cylinder block with its steam jacket, safety valve and regulator; the slide bars and the shaft in its horns
  out.push(box(1.4, 4.4, -1.35, 1.35, BZ + 1.6, 11.3, (X, Y, Z) => (f && (Math.abs(X - 1.6) < 0.2 || Math.abs(X - 4.2) < 0.2) ? 'castI' : f && Math.abs(Z - 9.3) < 0.13 ? 'line' : 'gnr')), cylX(-0.3, 10.2, 0.95, 1.2, 4.6, 'castI'), turned(3, 0, [[11.2, 0.8], [11.8, 0.55], [12.6, 0.5], [12.9, 0.7]], 'brass'));
  if (f) out.push(...pipe([[2, 0.5, 12.2], [3.6, 0.9, 11.6]], 0.16, 'bright'), box(-1.6, 1.4, -0.75, -0.6, 9.6, 9.9, 'bright'), box(-1.6, 1.4, 0.05, 0.2, 9.6, 9.9, 'bright'), cylX(1.4, 9, 0.35, -1.5, 4, 'copper'));
  for (const s of [1, -1]) out.push(P([-5.2, side(s, 2, 2.35)[0], BZ, -1.8, side(s, 2, 2.35)[1], 11.2], (X, Y, Z) => Math.abs(X + 3.5) < 1.7 - (Z - BZ) * 0.17, (X, Y, Z) => (ff && (Math.abs(X + 3.5) > 1.45 - (Z - BZ) * 0.17) ? 'line' : 'gnrD')));
  out.push(cylY(SHAFT.x, SHAFT.z, 0.35, -3.3, 3.6, 'bright')); if (f) for (const y of [-1.6, 1.6]) out.push(cylY(SHAFT.x, SHAFT.z, 0.75, y - 0.25, y + 0.25, y > 0 ? 'brass' : 'castI'));
  // governor: a small spindle with two balls
  if (f) out.push(cylZ(0.4, 0.9, 0.16, 9.3, 12, 'bright'), sph(0.4, 0.35, 11.5, 0.36, 'brass'), sph(0.4, 1.45, 11.5, 0.36, 'brass'));
  // the tank under the barrel, the perch and the steering chains
  out.push(box(-1.6, 3.2, -1.9, 1.9, 3.2, 5.3, (X, Y, Z) => green(X, Z, -1.4, 3, 3.4, 5.1)), box(FRONT.x - 0.9, FRONT.x + 0.9, -0.9, 0.9, 3.1, BZ - 1.6, 'gnrD'), box(FRONT.x - 0.4, FRONT.x + 0.4, -2.8, 2.8, 2.1, 2.9, 'verm'), cylY(HIND.x, HIND.r, 0.5, -3.6, 3.6, 'castI'));
  if (f) out.push(...both(s => pipe([[-1.4, s * 1.6, 3], [FRONT.x - 0.4, s * 2.4, 2.6]], 0.15, 'rivet')));
  // the tender: a platform with side sheets, coal behind, water under it; the tool box
  out.push(box(-10.4, -5.4, -2.5, 2.5, 2.9, 4, 'gnrD'), box(-10.4, -7.8, -2.6, 2.6, 4, 7, (X, Y, Z) => ( X > -10.15 && X < -8 && Math.abs(Y) < 2.35 && Z > 5 ? null : Math.abs(Y) > 2.4 ? green(X, Z, -10.2, -8, 4.2, 6.7) : green(Y, Z, -2.4, 2.4, 4.2, 6.7))), ...[].concat(coalHeap(-10.1, -8, 2.3, 5, 7.3, 3)));
  out.push(...both(s => [P([-7.8, side(s, 2.35, 2.6)[0], 4, -5.2, side(s, 2.35, 2.6)[1], 7], (X, Y, Z) => Z < 7 - Math.max(0, X + 6.8) ** 2 * 0.7, (X, Y, Z) => (f && Z > 6.7 - Math.max(0, X + 6.8) ** 2 * 0.7 ? 'brass' : 'gnr'))]));
  // the splashers over the hind wheels
  out.push(...both(s => [P([HIND.x - 4.7, side(s, 2.6, 5.5)[0], 5, HIND.x + 3.4, side(s, 2.6, 5.5)[1], 9], (X, Y, Z) => { const d = Math.hypot(X - HIND.x, Z - HIND.r); return d > 4.35 && d < 4.65 && Z > 6.4 && X < HIND.x + 2.4; }, 'gnr', (X, Y, Z) => [X - HIND.x, 0, Z - HIND.r])]));
  // the driver at his wheel, an oil lamp on the smokebox, the drawbar
  out.push(...bust(-6.5, -0.9, 6.2, -1, { cap: 'soot', coat: 'overall' }), box(-7.1, -5.9, -1.9, 0, 4, 6.3, 'choc'));
  if (f) out.push(...pipe([[-5.4, -1.6, 7.4], [-4.9, -1.6, 9]], 0.18, 'castI'), P([-5.6, -2.6, 8.4, -4.4, -0.6, 10.2], (X, Y, Z) => { const d = Math.hypot(Y + 1.6, Z - 9.3 - (X + 5) * 0.5); return Math.abs(X + 5 + (Z - 9.3) * 0.4) < 0.22 && d < 0.95 && (d > 0.68 || Math.abs(Y + 1.6) < 0.14 || Math.abs(Z - 9.3) < 0.14); }, 'castI'));
  out.push(box(-11.2, -10.4, -0.4, 0.4, 3, 3.6, 'castI'));
  return out;
}
export const engineSmall = (ph = 0) => brighter([...engine(1), ...asPrims(engineGear(ph * 2 * Math.PI * HIND.r / 12))]);
