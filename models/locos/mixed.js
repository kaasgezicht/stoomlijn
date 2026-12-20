// Mixed-traffic 4-4-0 tender engine in Midland red (D2). About 2.1 tiles over buffers; its tender
// is a separate model (tender.js). Origin: centre of the frame at rail height; +x is the smokebox end.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { wheel, buffers, bands } from '../kit.js';

export function mixedLoco() {
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.2 && X > -15.4 && X < -11 && Z > 10.5 && Z < 15.5) return 'black';   // cab side opening
    if (X > -9.6 && (Math.abs(Y) - 2.4) ** 2 + (Z - 14.5) ** 2 < 1.6) return 'glass';        // spectacle plates
    return 'red';
  };
  const pr = [box(-16.5, 15.5, -3, 3, 1.6, 5, 'black'), box(-16.5, 16, -4.8, 4.8, 5, 6, 'black'),
    box(15.5, 16.5, -4.8, 4.8, 2.5, 6.2, 'red')];
  const f = buffers(16.5, 1, 1.6, 0.5, 0.6, 1);
  pr.push(...f);
  for (const y of [-3.7, 3.7]) {
    pr.push(wheel(-11, y, 4.2), wheel(-1.4, y, 4.2), wheel(8, y, 2.2), wheel(13.2, y, 2.2),
      box(-11, -1.4, y > 0 ? 4.3 : -4.6, y > 0 ? 4.6 : -4.3, 3.8, 4.5, 'iron'),               // coupling rod
      box(-16, 3, y > 0 ? 4.6 : -5.6, y > 0 ? 5.6 : -4.6, 5.8, 6.4, 'black'));               // running plate edge
    pr.push(P([-13.4, y > 0 ? 4.4 : -5.2, 4, -8.6, y > 0 ? 5.2 : -4.4, 9.8], (X, Y, Z) => (X + 11) ** 2 + (Z - 4.2) ** 2 <= 5.6 * 5.6 && Z > 6, 'red'),
      P([-3.8, y > 0 ? 4.4 : -5.2, 4, 1, y > 0 ? 5.2 : -4.4, 9.8], (X, Y, Z) => (X + 1.4) ** 2 + (Z - 4.2) ** 2 <= 5.6 * 5.6 && Z > 6, 'red'));   // splashers
  }
  pr.push(
    cylX(0, 10.8, 4.2, -9, 11, bands([-5, 0, 5], 'red', 'black')),                               // boiler
    cylX(0, 10.8, 4.5, 11, 14.6, 'black'), cylX(0, 10.8, 3.2, 14.6, 15.1, 'iron'),               // smokebox, door
    cylZ(12.6, 0, 1.4, 14, 19.5, 'black'), cylZ(12.6, 0, 2, 18.8, 20.4, 'copper'),               // chimney
    cylZ(3, 0, 2, 14, 15.6, 'brass'), sph(3, 0, 15.4, 2.3, 'brass'),                             // dome
    cylZ(-7.4, 0, 0.9, 14.5, 17, 'brass'),                                                       // safety valve
    box(-16.5, -9, -4.9, 4.9, 6, 17, cab),
    P([-17.2, -5.4, 16.6, -8.6, 5.4, 18.4], (X, Y, Z) => Y * Y + (Z - 10) ** 2 <= 8.3 * 8.3, 'black'),   // cab roof
    cylX(3.6, 5.2, 1.4, 9, 14, 'black'), cylX(-3.6, 5.2, 1.4, 9, 14, 'black'),                 // cylinders
    box(15.4, 16.4, -0.8, 0.8, 6.2, 7.8, 'white'), box(15.4, 16.4, 3, 4.4, 6.2, 7.8, 'white')); // lamps
  return pr;
}
