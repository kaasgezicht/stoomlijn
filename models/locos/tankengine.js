// The small green tank engine in detail (D2, animated): a 2-4-2T with outside cylinders and
// Walschaerts valve gear. phase: 0..1 of a driving-wheel turn (8 are baked). About 1.85 tiles over
// buffers. Origin: centre of the frame at rail height; +x is the smokebox end.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { buffers, bands } from '../kit.js';
import { motion, rod } from './motion.js';

export function tankEngine(phase = 0) {
  const green = 'green', lined = (X, Y, Z) => (Math.abs(Z - 7.2) < 0.3 || Math.abs(Z - 12.4) < 0.3 ? 'brass' : green);
  const tank = (X, Y, Z) => {
    if (Math.abs(Z - 7.3) < 0.3 || Math.abs(Z - 12) < 0.3 || Math.abs(X + 1.4) < 0.3 || Math.abs(X - 8.6) < 0.3) return 'black';
    if (Math.abs(Z - 7.7) < 0.22 || Math.abs(Z - 11.6) < 0.22 || Math.abs(X + 1) < 0.22 || Math.abs(X - 8.2) < 0.22) return 'brass';
    return green;
  };
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.2 && X > -10.6 && X < -6.4 && Z > 10 && Z < 15.6) return Z > 13 ? 'glass' : 'black';   // cab opening, window above
    if (X > -3.4 && (Math.abs(Y) - 2.5) ** 2 + (Z - 14.2) ** 2 < 1.7) return 'glass';                         // spectacle plates
    if (X > -3.4 && (Math.abs(Y) - 2.5) ** 2 + (Z - 14.2) ** 2 < 2.6) return 'brass';
    if (Math.abs(Y) > 4.2 && X > -6 && X < -4 && Z > 8 && Z < 9.6) return 'brass';                            // number plate
    return lined(X, Y, Z);
  };
  const pr = [
    box(-15, 14.4, -2.6, 2.6, 1.8, 5.6, 'black'),                                               // frames
    box(-15.5, 15, -4.6, 4.6, 6.6, 7.2, 'black'), box(-15.5, 15, -4.7, 4.7, 7.2, 7.5, green),     // running plate + valance
    box(14.2, 15.2, -5, 5, 2.6, 6.4, 'red'), box(-16, -15, -5, 5, 2.6, 6.4, 'red'),               // buffer beams
    ...buffers(15.2, 1, 1.4, 0.5, 0.55, 1), ...buffers(-16, -1, 1.4, 0.5, 0.55, 1),
    box(15.2, 16.4, -0.35, 0.35, 3.9, 4.5, 'iron'), box(-17.2, -16, -0.35, 0.35, 3.9, 4.5, 'iron'),   // couplings
    // boiler, firebox, smokebox
    cylX(0, 10.6, 4, -4, 10, bands([-1.5, 2.5, 6.5], green, 'brass', 0.35)),
    cylX(0, 10.6, 4.3, 10, 13.4, 'black'), cylX(0, 10.6, 3.4, 13.4, 13.9, 'black'),
    cylX(0, 10.6, 0.7, 13.9, 14.3, 'brass'), box(13.6, 14.4, -0.3, 0.3, 8.8, 12.4, 'iron'),      // door handle, dart
    box(10.4, 14.2, -4.5, 4.5, 6.4, 7.4, 'black'),                                               // smokebox saddle
    cylZ(12, 0, 1.35, 14, 18.6, 'black'), cylZ(12, 0, 1.9, 18, 19.6, 'copper'), cylZ(12, 0, 1.1, 19, 19.7, 'black'),   // chimney, cap
    cylZ(4.2, 0, 1.9, 14, 15.4, green), sph(4.2, 0, 15.3, 2.1, 'brass'),                          // dome
    cylZ(-1.6, -0.6, 0.45, 14.2, 16.6, 'brass'), cylZ(-1.6, 0.6, 0.45, 14.2, 16.6, 'brass'), box(-2.4, -0.8, -1.3, 1.3, 14, 14.8, 'brass'),   // safety valves
    cylZ(-3.3, 1.2, 0.35, 15, 17.8, 'brass'), cylZ(-3.3, 1.2, 0.6, 17.4, 18.4, 'brass'),          // whistle
    // handrails along the boiler, on knobs
    cylX(4.4, 12.6, 0.28, -3.6, 12.8, 'brass'), cylX(-4.4, 12.6, 0.28, -3.6, 12.8, 'brass'),
    // side tanks with a filler, sandboxes in front of the drivers
    box(-2, 9, 3.2, 4.7, 7.5, 12.4, tank), box(-2, 9, -4.7, -3.2, 7.5, 12.4, tank),
    cylZ(6.5, 3.9, 0.7, 12.4, 13, 'black'), cylZ(6.5, -3.9, 0.7, 12.4, 13, 'black'),
    box(9.4, 10.8, 3.2, 4.6, 7.5, 9.2, green), box(9.4, 10.8, -4.6, -3.2, 7.5, 9.2, green),
    // cab, roof, bunker with coal, lamps
    box(-12.6, -3, -4.7, 4.7, 7.5, 16.2, cab),
    P([-13.4, -5.2, 15.6, -2.4, 5.2, 18.2], (X, Y, Z) => Y * Y + (Z - 9.5) ** 2 <= 8.6 * 8.6, 'black'),
    box(-15.4, -12.6, -4.7, 4.7, 7.5, 12.6, lined),
    P([-15.2, -4.4, 12.6, -12.8, 4.4, 14.4], (X, Y, Z) => Z < 12.8 + 1.4 * (0.5 + 0.5 * Math.sin(X * 3.1) * Math.cos(Y * 2.3)), 'coal'),
    box(14.6, 15.4, -0.8, 0.8, 6.7, 8.4, 'white'), box(14.6, 15.4, 3.4, 4.6, 6.7, 8.4, 'white'), box(-16, -15.2, -0.8, 0.8, 12.6, 14.2, 'white'),
    // injector pipes and the reversing rod from the cab to the valve gear
    rod(-3, 7.4, 3, 9.4, 4.4, 5.0, 0.3, 'copper'), rod(-3, 7.4, 3, 9.4, -5.0, -4.4, 0.3, 'copper'),
    rod(-6, 8.2, 4.2, 7.4, 5.3, 5.8, 0.25, 'iron'),
    // steps and brake hangers
    box(-12.8, -11.4, 4.9, 5.6, 2.6, 3.0, 'iron'), box(-12.8, -11.4, -5.6, -4.9, 2.6, 3.0, 'iron'),
  ];
  for (const s of [1, -1]) for (const x of [-4.5, 3.5]) pr.push(rod(x - 3.4, 2.2, x - 3.9, 5.4, s * 3.0 - 0.3, s * 3.0 + 0.3, 0.45, 'black'));   // brake shoes
  pr.push(...motion({ phase, drivers: [3.5, -4.5], R: 3.6, rc: 1.9, L: 6.2, cyl: [9.4, 13.8], cz: 4.6, yw: 3.5, yr: 4.15, yc: 5.6, rcyl: 1.5,
    paint: green, small: [[11, 2.1], [-11.6, 2.1]] }));
  return pr;
}
