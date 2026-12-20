// Mixed-traffic 4-4-0 tender engine in Midland red (D2, animated): outside cylinders over the
// bogie, Walschaerts valve gear, two big coupled drivers under brass-beaded splashers. phase: 0..1
// of a driving-wheel turn (8 are baked). About 2.1 tiles over buffers; its tender is tender.js.
// Origin: centre of the frame at rail height; +x is the smokebox end.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { buffers, bands } from '../kit.js';
import { motion, rod } from './motion.js';

const R = 4.2;                                     // driver radius (drivers at x -11 and -1.4)

export function mixedLoco(phase = 0) {
  const lined = (X, Y, Z) => (Math.abs(Z - 7.5) < 0.25 || Math.abs(Z - 15.6) < 0.25 ? 'brass' : 'red');
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.3 && X > -15.2 && X < -11.2 && Z > 10.2 && Z < 15.2) return Z > 13.2 ? 'glass' : 'black';   // cab side opening
    if (X > -9.6 && (Math.abs(Y) - 2.4) ** 2 + (Z - 14.4) ** 2 < 1.6) return 'glass';                               // spectacle plates
    if (X > -9.6 && (Math.abs(Y) - 2.4) ** 2 + (Z - 14.4) ** 2 < 2.5) return 'brass';
    if (Math.abs(Y) > 4.3 && X > -10.8 && X < -9.6 && Z > 8.4 && Z < 10.4) return 'brass';                          // number plate
    return lined(X, Y, Z);
  };
  // splasher over a driver: red, beaded in brass on its outer edge
  const splasher = (x, s) => P([x - 5, s > 0 ? 3.1 : -4.5, 7.2, x + 5, s > 0 ? 4.5 : -3.1, 9.8],
    (X, Y, Z) => (X - x) ** 2 + (Z - R) ** 2 <= 5.2 * 5.2,
    (X, Y, Z) => ((X - x) ** 2 + (Z - R) ** 2 > 4.7 * 4.7 || Math.abs(Y) > 4.25 && (X - x) ** 2 + (Z - R) ** 2 > 4.3 * 4.3 ? 'brass' : 'red'));
  const pr = [
    box(-16, 15.4, -2.6, 2.6, 1.8, 6, 'black'),                                                  // main frames
    box(5.6, 15, -2.4, 2.4, 1.4, 3.6, 'black'), cylZ(10.6, 0, 1.4, 1, 1.8, 'iron'),               // bogie frame, pivot
    box(-16.5, 15.6, -4.6, 4.6, 6.6, 7.2, 'black'), box(-16.5, 15.6, -4.7, 4.7, 6.1, 6.6, 'red'),  // running plate, valance
    box(15.4, 16.5, -5, 5, 2.6, 6.6, 'red'), ...buffers(16.5, 1, 1.4, 0.5, 0.55, 1),               // buffer beam, buffers
    box(16.5, 17.6, -0.35, 0.35, 3.9, 4.5, 'iron'), box(-17.4, -16.5, -0.5, 0.5, 3.6, 4.6, 'iron'),   // coupling hook, drawbar
    // boiler with brass bands, firebox, smokebox with door, handle and dart
    cylX(0, 10.8, 4.1, -9, 11, bands([-5.2, -0.6, 4, 8.4], 'red', 'brass', 0.3)),
    box(-9.6, -3.8, -4.2, 4.2, 7.2, 12.2, lined),                                               // firebox sides
    cylX(0, 10.8, 4.4, 11, 14.8, 'black'), cylX(0, 10.8, 3.5, 14.8, 15.3, 'black'),
    cylX(0, 10.8, 0.7, 15.3, 15.7, 'brass'), box(15, 15.8, -0.3, 0.3, 9, 12.6, 'iron'),
    box(11, 15.2, -4.4, 4.4, 6.6, 7.6, 'black'),                                                 // smokebox saddle
    cylZ(12.8, 0, 1.4, 14.5, 19.6, 'black'), cylZ(12.8, 0, 2, 19, 20.6, 'copper'), cylZ(12.8, 0, 1.2, 20, 20.7, 'black'),   // chimney
    cylZ(3, 0, 1.9, 14.4, 15.6, 'red'), sph(3, 0, 15.5, 2.2, 'brass'),                            // dome
    cylZ(-6.6, -0.7, 0.45, 14.6, 17, 'brass'), cylZ(-6.6, 0.7, 0.45, 14.6, 17, 'brass'), box(-7.4, -5.8, -1.4, 1.4, 14.4, 15.2, 'brass'),   // safety valves
    cylZ(-8.6, 1.3, 0.35, 15, 17.6, 'brass'), cylZ(-8.6, 1.3, 0.6, 17.2, 18.4, 'brass'),          // whistle
    cylX(4.5, 12.4, 0.28, -8.4, 14.2, 'brass'), cylX(-4.5, 12.4, 0.28, -8.4, 14.2, 'brass'),      // handrails
    // sandboxes ahead of the leading driver, steam pipes to the cylinders
    box(3.6, 5.4, 3.3, 4.5, 7.2, 9, 'red'), box(3.6, 5.4, -4.5, -3.3, 7.2, 9, 'red'),
    rod(11.6, 9, 12.4, 7.2, 3.6, 4.6, 0.6, 'black'), rod(11.6, 9, 12.4, 7.2, -4.6, -3.6, 0.6, 'black'),
    // cab with roof, splashers, lamps
    box(-16.5, -9.6, -4.9, 4.9, 7.2, 17, cab),
    P([-17.2, -5.4, 16.6, -8.8, 5.4, 18.6], (X, Y, Z) => Y * Y + (Z - 10) ** 2 <= 8.4 * 8.4, 'black'),
    splasher(-11, 1), splasher(-11, -1), splasher(-1.4, 1), splasher(-1.4, -1),
    box(15.6, 16.4, -0.8, 0.8, 7.2, 8.8, 'white'), box(15.6, 16.4, 3.4, 4.6, 7.2, 8.8, 'white'),
    box(15.7, 16.5, -0.5, 0.5, 7.6, 8.4, 'lamp'),
    // injector pipes, reversing rod from the cab, steps
    rod(-9.4, 7.4, -3, 8.6, 4.4, 5, 0.3, 'copper'), rod(-9.4, 7.4, -3, 8.6, -5, -4.4, 0.3, 'copper'),
    rod(-10, 8.4, 0.4, 7.6, 5.3, 5.8, 0.25, 'iron'),
    box(-16.4, -15, 4.9, 5.6, 2.6, 3, 'iron'), box(-16.4, -15, -5.6, -4.9, 2.6, 3, 'iron'),
  ];
  for (const s of [1, -1]) for (const x of [-11, -1.4]) pr.push(rod(x - 4, 2.4, x - 4.6, 5.8, s * 3.1 - 0.3, s * 3.1 + 0.3, 0.45, 'black'));   // brake shoes
  pr.push(...motion({ phase, drivers: [-1.4, -11], R, rc: 2.1, L: 7.6, cyl: [9.4, 14.2], cz: 4.4, yw: 3.6, yr: 4.25, yc: 5.6, rcyl: 1.6,
    paint: 'red', spokes: 16, small: [[8, 2.2], [13.2, 2.2]] }));
  return pr;
}
