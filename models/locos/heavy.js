// The 2-8-0 heavy freight engine in black with red wheels (PLAN §54, animated): eight coupled wheels and a leading truck
// under a fat, high-set boiler with three domes and a square-shouldered firebox; Walschaerts valve gear on the second axle,
// an eight-wheeled tender. phase: 0..1 of a driving-wheel turn (8 are baked). About 2.4 tiles over buffers.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { buffers, bands } from '../kit.js';
import { motion, rod } from './motion.js';
import { tender } from './tender.js';

const R = 3, AXLES = [-0.6, 5.8, -7, -13.4];         // the driven one first

export function heavyLoco(phase = 0) {
  const lined = (X, Y, Z) => (Math.abs(Z - 8.4) < 0.25 || Math.abs(Z - 16) < 0.25 ? 'sigred' : 'black');
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.5 && X > -17.4 && X < -13.6 && Z > 11 && Z < 15.8) return Z > 12 ? 'glass' : 'black';        // side windows
    if (X > -12.4 && (Math.abs(Y) - 3.6) ** 2 + (Z - 15.2) ** 2 < 1) return 'glass';
    if (Math.abs(Y) > 4.5 && X > -16.6 && X < -14.2 && Z > 9 && Z < 10.2) return 'brass';                            // number plate
    return lined(X, Y, Z);
  };
  const pr = [
    box(-18, 17, -2.6, 2.6, 1.8, 6.2, 'red'), box(9, 16.6, -2, 2, 1.4, 3.4, 'black'),              // bar frames, leading truck
    box(-18.5, 17.2, -4.7, 4.7, 7.4, 7.9, 'black'), box(-18.5, 17.2, -4.8, 4.8, 7, 7.4, 'red'),     // high running plate, valance
    box(16.6, 17.8, -5, 5, 2.6, 7, 'red'), ...buffers(17.8, 1, 1.4, 0.5, 0.6, 1.1),
    box(17.8, 18.9, -0.35, 0.35, 3.9, 4.5, 'iron'), box(-19.4, -18.5, -0.5, 0.5, 3.6, 4.6, 'iron'),
    cylX(0, 12, 4.6, -7, 11.6, bands([-3, 1.6, 6.2, 10.8], 'black', 'brass', 0.25)),                 // boiler
    box(-12.4, -5.6, -4.6, 4.6, 7.9, 14.4, lined), cylX(0, 12.4, 4.6, -12.4, -5.6, 'black'),       // wide firebox, its shoulders
    ...[-11, -9, -7].flatMap(x => [2.2, -2.2].map(y => cylZ(x, y, 0.35, 15.8, 16.8, 'copper'))),    // washout plugs
    cylX(0, 12, 4.9, 11.6, 16, 'black'), cylX(0, 12, 4.1, 16, 16.6, 'iron'), cylX(0, 12, 0.8, 16.6, 17, 'brass'),   // smokebox, door
    box(16.2, 17.1, -0.3, 0.3, 10, 14, 'steel'), box(12, 16.4, -4.5, 4.5, 7.4, 8.4, 'black'),
    cylZ(13.8, 0, 1.7, 16, 19.4, 'black'), cylZ(13.8, 0, 2.1, 18.8, 19.8, 'black'), cylZ(13.8, 0, 2.05, 18.1, 18.4, 'brass'),   // short, wide chimney
    ...[[8.2, 1.6], [2.6, 2], [-2.6, 1.6]].flatMap(([x, r]) => [cylZ(x, 0, r, 16, 17.4, 'black'), sph(x, 0, 17.3, r + 0.1, 'black'), cylZ(x, 0, r + 0.15, 16.3, 16.7, 'brass')]),   // sand, steam, sand
    cylZ(-9.4, -0.8, 0.5, 16.8, 18.6, 'brass'), cylZ(-9.4, 0.8, 0.5, 16.8, 18.6, 'brass'), box(-10.4, -8.4, -1.6, 1.6, 16.6, 17.3, 'brass'),
    cylZ(-11.6, 1.6, 0.4, 16.8, 18.6, 'brass'), cylZ(-11.6, 1.6, 0.7, 18.2, 19.4, 'brass'),         // deep whistle
    cylX(5, 13.6, 0.28, -5.4, 15.6, 'steel'), cylX(-5, 13.6, 0.28, -5.4, 15.6, 'steel'),            // handrails
    // air pump on the left, feedwater tank on the right, sand pipes
    cylZ(4, 5.2, 1.1, 8, 12.2, 'iron'), cylZ(4, 5.2, 1.3, 9.8, 10.4, 'brass'), cylX(-5.4, 9.6, 1.2, 0, 8, 'iron'), cylX(-5.4, 9.6, 1.35, 1, 1.5, 'brass'), cylX(-5.4, 9.6, 1.35, 6.5, 7, 'brass'),
    ...[1, -1].flatMap(s => [rod(8.2, 16, 8.6, 7, s * 4.6 - 0.3, s * 4.6 + 0.3, 0.3, 'iron'), rod(12.6, 9.4, 13.6, 7.6, s * 4.2 - 0.5, s * 4.2 + 0.5, 0.7, 'black')]),
    box(-18.5, -12.4, -5, 5, 7.9, 17, cab),
    P([-19.2, -5.6, 16.4, -11.4, 5.6, 19], (X, Y, Z) => Y * Y + (Z - 9.4) ** 2 <= 9.4 * 9.4, 'black'),
    box(16.8, 17.7, -0.9, 0.9, 7.9, 9.7, 'white'), box(16.9, 17.8, -0.5, 0.5, 8.4, 9.2, 'lamp'), ...[3.4, -4.6].map(y => box(16.8, 17.7, y, y + 1.2, 7.9, 9.5, 'white')),
    rod(-12.4, 8.6, -3, 10, 4.7, 5.3, 0.35, 'copper'), rod(-12.4, 8.6, -3, 10, -5.3, -4.7, 0.35, 'copper'),
    box(-18.4, -17, 5, 5.7, 2.6, 3, 'iron'), box(-18.4, -17, -5.7, -5, 2.6, 3, 'iron'),
  ];
  for (const s of [1, -1]) for (const x of AXLES) pr.push(rod(x - 2.8, 2, x - 3.2, 5, s * 3.1 - 0.3, s * 3.1 + 0.3, 0.4, 'black'));
  pr.push(...motion({ phase, drivers: AXLES, R, rc: 1.6, L: 9, cyl: [11, 15.6], cz: 4.9, yw: 3.6, yr: 4.25, yc: 5.7, rcyl: 1.8, paint: 'red', spokes: 12, small: [[12.4, 1.9]] }));
  return pr;
}
export const heavyTender = phase => tender(phase, { R, paint: 'black', line: 'sigred', half: 13, axles: [-9.6, -4, 4, 9.6], r: 2.3, up: 1.4 });
