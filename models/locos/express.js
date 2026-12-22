// The 4-6-2 express after the DB class 01 (PLAN §55, animated): six tall red coupled wheels, a leading bogie under the
// cylinders and a trailing wheel under the cab; a long black boiler with a pumpless flat top, smoke deflectors, a
// raised running plate; behind it the long eight-wheeled tender. phase: 0..1 of a driving-wheel turn (8 are baked).
// About 2.65 tiles over buffers.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { buffers, bands } from '../kit.js';
import { motion, rod } from './motion.js';
import { tender } from './tender.js';

const R = 4.4, AXLES = [-1.6, 7.4, -10.6];           // the driven one first

export function expressLoco(phase = 0) {
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.5 && X > -18.9 && X < -14.6 && Z > 12.2 && Z < 16.2) return Math.abs(X + 16.8) < 0.3 ? 'black' : 'glass';    // two side windows
    if (X > -13.6 && (Math.abs(Y) - 3.6) ** 2 + (Z - 15.6) ** 2 < 1) return 'glass';
    if (Math.abs(Y) > 4.5 && X > -18.4 && X < -15 && Z > 9.9 && Z < 11.1) return 'white';                            // number plate
    return 'black';
  };
  const pr = [
    box(-19.8, 19.4, -2.6, 2.6, 2.6, 7.4, 'red'), box(12, 19.6, -2, 2, 1.4, 3.4, 'black'),         // bar frames, leading bogie
    box(-19.8, 12, -4.7, 4.7, 9, 9.5, 'black'), box(-19.8, 12, -4.8, 4.8, 8.5, 9, 'red'),           // running plate over the wheels
    box(12, 19.4, -4.7, 4.7, 7.2, 7.7, 'black'), box(12, 19.4, -4.8, 4.8, 6.8, 7.2, 'red'),         // and its lower front
    ...[1, -1].map(s => rod(12, 9.2, 14, 7.5, s * 4.7 - 0.2, s * 4.7 + 0.2, 0.4, 'black')),
    box(19.2, 20.3, -5, 5, 2.6, 7, 'red'), ...buffers(20.3, 1, 0.9, 0.5, 0.6, 1.1),
    box(20.3, 21.2, -0.35, 0.35, 3.9, 4.5, 'iron'), box(-20.7, -19.8, -0.5, 0.5, 3.6, 4.6, 'iron'),
    cylX(0, 13, 4.6, -8, 13, bands([-4, 1.5, 7, 12.6], 'black', 'steel', 0.2)),                      // boiler
    box(-13.6, -8, -4.5, 4.5, 9.4, 14.6, 'black'), cylX(0, 13.1, 4.7, -13.6, -8, 'black'),         // firebox
    cylX(0, 13, 4.8, 13, 18.4, 'black'), cylX(0, 13, 4.2, 18.4, 19, 'iron'), cylX(0, 13, 0.8, 19, 19.4, 'steel'),   // smokebox, door
    cylZ(15.8, 0, 1.6, 17, 20, 'black'), cylZ(15.8, 0, 1.95, 19.5, 20.2, 'black'),                   // short chimney
    ...[[8.4, 1.5], [2.8, 1.9], [-3.4, 1.5]].flatMap(([x, r]) => [cylZ(x, 0, r, 17, 18.2, 'black'), sph(x, 0, 18.1, r + 0.1, 'black')]),    // sand, steam, sand
    cylZ(-10.4, -0.9, 0.45, 17.4, 19, 'brass'), cylZ(-10.4, 0.9, 0.45, 17.4, 19, 'brass'),            // safety valves
    cylZ(-12.6, 1.7, 0.4, 17.4, 19, 'brass'), cylZ(-12.6, 1.7, 0.65, 18.6, 19.6, 'brass'),            // whistle
    cylX(4.9, 14.6, 0.26, -7.6, 13, 'steel'), cylX(-4.9, 14.6, 0.26, -7.6, 13, 'steel'),              // handrails
    // smoke deflectors: plates that stand off the smokebox
    ...[1, -1].flatMap(s => [box(13.2, 19, Math.min(s * 5.1, s * 5.6), Math.max(s * 5.1, s * 5.6), 11.4, 17.6, X => (X < 13.8 || X > 18.5 ? 'iron' : 'black')), box(15, 15.6, Math.min(s * 4, s * 5.2), Math.max(s * 4, s * 5.2), 14.8, 15.2, 'iron'), box(17.4, 18, Math.min(s * 3.8, s * 5.2), Math.max(s * 3.8, s * 5.2), 12.4, 12.8, 'iron')]),
    cylZ(1.6, 5.1, 1, 9.4, 13, 'iron'), cylX(-5.3, 10.9, 1.1, -2, 6, 'iron'), cylX(-5.3, 10.9, 1.25, -1, -0.5, 'steel'), cylX(-5.3, 10.9, 1.25, 4.5, 5, 'steel'),    // air pump, tank
    box(-19.8, -13.6, -5, 5, 8.8, 17, cab),
    P([-20.6, -5.6, 16.4, -12.8, 5.6, 19.2], (X, Y, Z) => Y * Y + (Z - 9.6) ** 2 <= 9.5 * 9.5, 'black'),
    ...[3.6, -4.6].map(y => box(19.3, 20.2, y, y + 1.1, 7.7, 9.3, 'white')), box(17.6, 18.8, -0.7, 0.7, 17.4, 18.9, 'white'),   // three lamps
    rod(-13.6, 10.4, -5, 11.2, 4.7, 5.3, 0.35, 'copper'), rod(-13.6, 10.4, -5, 11.2, -5.3, -4.7, 0.35, 'copper'),
    box(-19.6, -18.2, 5, 5.7, 3, 3.4, 'iron'), box(-19.6, -18.2, -5.7, -5, 3, 3.4, 'iron'),
    box(-19.6, -15.4, -4.4, 4.4, 2, 3, 'black'),                                                     // trailing truck
  ];
  for (const s of [1, -1]) for (const x of AXLES) pr.push(rod(x - 4.4, 3, x - 4.6, 7, s * 3.1 - 0.3, s * 3.1 + 0.3, 0.4, 'black'));
  pr.push(...motion({ phase, drivers: AXLES, R, rc: 1.9, L: 11, cyl: [13.4, 18.2], cz: 5, yw: 3.6, yr: 4.25, yc: 5.6, rcyl: 1.7, paint: 'red', spokes: 16, small: [[13.7, 1.8], [18, 1.8], [-17.3, 2.3]] }));
  return pr;
}
export const expressTender = phase => tender(phase, { R, paint: 'black', line: 'black', half: 13.4, axles: [-10, -5, 5, 10], r: 2.3, up: 1.6 });
