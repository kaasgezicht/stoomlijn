// The 0-6-0 goods engine in blue (PLAN §54, animated): six small coupled wheels carry all its weight, so it pulls hard at
// low speed. Outside cylinders, Walschaerts valve gear on the middle axle, a tall chimney, a round-topped firebox.
// phase: 0..1 of a driving-wheel turn (8 are baked). About 1.95 tiles over buffers.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { buffers, bands } from '../kit.js';
import { motion, rod } from './motion.js';
import { tender } from './tender.js';

const R = 3.3, AXLES = [-2, 5.2, -9.2];             // the driven one first

export function goodsLoco(phase = 0) {
  const paint = 'blue', lined = (X, Y, Z) => (Math.abs(Z - 7.6) < 0.25 || Math.abs(Z - 14.6) < 0.25 ? 'cream' : paint);
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.3 && X > -13.6 && X < -10.4 && Z > 9.6 && Z < 14.6) return Z > 12.8 ? 'glass' : 'black';   // side opening
    if (X > -8.6 && (Math.abs(Y) - 2.5) ** 2 + (Z - 13.8) ** 2 < 1.5) return 'glass';                               // spectacle plates
    if (X > -8.6 && (Math.abs(Y) - 2.5) ** 2 + (Z - 13.8) ** 2 < 2.4) return 'brass';
    if (Math.abs(Y) > 4.3 && X > -10 && X < -8.6 && Z > 8.4 && Z < 10.2) return 'brass';                            // number plate
    return lined(X, Y, Z);
  };
  const pr = [
    box(-14.6, 13.6, -2.6, 2.6, 1.8, 6, 'black'),                                                  // frames
    box(-15, 14, -4.6, 4.6, 6.7, 7.2, 'black'), box(-15, 14, -4.7, 4.7, 6.2, 6.7, paint),          // running plate, valance
    box(13.4, 14.6, -5, 5, 2.6, 6.7, 'red'), ...buffers(14.6, 1, 1.4, 0.5, 0.55, 1),               // buffer beam, buffers
    box(14.6, 15.7, -0.35, 0.35, 3.9, 4.5, 'iron'), box(-15.9, -15, -0.5, 0.5, 3.6, 4.6, 'iron'),   // hook, drawbar
    cylX(0, 10.8, 4, -8, 9.6, bands([-4.4, 0, 4.4, 8.6], paint, 'cream', 0.25)),                   // boiler
    cylX(0, 10.9, 4.4, -8.6, -3.6, paint), box(-8.6, -3.6, -4.4, 4.4, 7.2, 11, lined),              // round-topped firebox
    cylX(0, 10.8, 4.3, 9.6, 13, 'black'), cylX(0, 10.8, 3.5, 13, 13.5, 'black'), cylX(0, 10.8, 0.7, 13.5, 13.9, 'brass'),
    box(13.2, 14, -0.3, 0.3, 9, 12.6, 'iron'), box(9.8, 13.4, -4.4, 4.4, 6.7, 7.7, 'black'),        // smokebox door, saddle
    cylZ(11.4, 0, 1.3, 14.4, 20, 'black'), cylZ(11.4, 0, 1.8, 19.4, 20.4, 'black'), cylZ(11.4, 0, 1.7, 14.4, 15, 'black'),   // tall chimney, plain lip
    cylZ(2.2, 0, 1.8, 14.2, 15.8, paint), sph(2.2, 0, 15.7, 1.9, paint), cylZ(2.2, 0, 1.95, 14.4, 14.9, 'brass'),            // painted dome on a brass ring
    cylZ(6.4, 0, 1.3, 14.4, 16, 'black'), sph(6.4, 0, 16, 1.35, 'black'),                          // sand dome on the boiler
    cylZ(-6, -0.7, 0.45, 14.8, 17, 'brass'), cylZ(-6, 0.7, 0.45, 14.8, 17, 'brass'), box(-6.8, -5.2, -1.4, 1.4, 14.8, 15.4, 'brass'),   // safety valves
    cylZ(-7.8, 1.3, 0.35, 15, 17.2, 'brass'), cylZ(-7.8, 1.3, 0.6, 16.8, 18, 'brass'),              // whistle
    cylX(4.4, 12.4, 0.28, -7.6, 12.6, 'steel'), cylX(-4.4, 12.4, 0.28, -7.6, 12.6, 'steel'),        // handrails
    rod(10.4, 9, 11.2, 7.2, 3.6, 4.6, 0.6, 'black'), rod(10.4, 9, 11.2, 7.2, -4.6, -3.6, 0.6, 'black'),   // steam pipes
    box(-15, -8.6, -4.8, 4.8, 7.2, 15.8, cab),
    P([-15.8, -5.3, 15.2, -7.8, 5.3, 17.6], (X, Y, Z) => Y * Y + (Z - 9.2) ** 2 <= 8.3 * 8.3, 'black'),
    box(13.6, 14.4, -0.8, 0.8, 7.2, 8.8, 'white'), box(13.6, 14.4, -4.6, -3.4, 7.2, 8.8, 'white'), box(13.7, 14.5, -0.5, 0.5, 7.6, 8.4, 'lamp'),
    rod(-8.6, 7.6, -1.6, 8.8, 4.4, 5, 0.3, 'copper'), rod(-8.6, 7.6, -1.6, 8.8, -5, -4.4, 0.3, 'copper'),   // injector pipes
    box(-14.8, -13.4, 4.9, 5.6, 2.6, 3, 'iron'), box(-14.8, -13.4, -5.6, -4.9, 2.6, 3, 'iron'),
  ];
  for (const s of [1, -1]) for (const x of AXLES) pr.push(rod(x - 3.1, 2.2, x - 3.6, 5.4, s * 3.1 - 0.3, s * 3.1 + 0.3, 0.45, 'black'));   // brake shoes
  pr.push(...motion({ phase, drivers: AXLES, R, rc: 1.7, L: 8.2, cyl: [9, 13], cz: 4.5, yw: 3.6, yr: 4.25, yc: 5.6, rcyl: 1.6, paint: 'blue', spokes: 14 }));
  return pr;
}
export const goodsTender = phase => tender(phase, { R, paint: 'blue', line: 'cream', wheels: 'blue' });
