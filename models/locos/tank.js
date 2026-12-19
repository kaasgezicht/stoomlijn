// Small green side-tank engine (the demo's loco). About 1.9 tiles long incl. buffers.
// Origin: centre of the frame at rail height; +x is the smokebox end.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { wheel, buffers, bands } from '../kit.js';

export function tankLoco() {
  const tank = (X, Y, Z) => ((Math.abs(X + 2.2) < 0.35 || Math.abs(X - 7.2) < 0.35) && Z > 6.7 && Z < 12.1 ||
    (Math.abs(Z - 7) < 0.35 || Math.abs(Z - 11.8) < 0.35) && X > -2.5 && X < 7.5) ? 'brass' : 'green';
  const cab = (X, Y, Z) => {
    if (Math.abs(Y) > 4.2 && X > -10.4 && X < -5.6 && Z > 10 && Z < 15) return 'black';      // cab side opening
    if (X > -3.6 && ((Math.abs(Y) - 2.4) ** 2 + (Z - 14) ** 2 < 1.5)) return 'glass';          // spectacle plates
    if (Math.abs(Y) > 4.2 && X > -10.2 && X < -6 && Z > 7.4 && Z < 9.2) return 'brass';        // number plate
    return 'green';
  };
  const pr = [box(-14, 13, -3, 3, 1.5, 5, 'red'), box(-14.6, 13.6, -4.8, 4.8, 5, 6, 'black'),
    box(13, 14, -4.8, 4.8, 2.5, 6, 'red'), box(-15, -14, -4.8, 4.8, 2.5, 6, 'red')];
  // buffers, interleaved front/back per side as in the demo
  const f = buffers(14, 1, 1.6, 0.5, 0.6, 1), b = buffers(-15, -1, 1.6, 0.5, 0.6, 1);
  pr.push(f[0], f[1], b[0], b[1], f[2], f[3], b[2], b[3]);
  for (const y of [-3.7, 3.7]) {
    pr.push(wheel(-5, y, 3.4), wheel(3, y, 3.4), wheel(10, y, 2.1), wheel(-11.6, y, 2.1),
      box(-5, 3, y > 0 ? 4.3 : -4.6, y > 0 ? 4.6 : -4.3, 3.1, 3.8, 'iron'));                   // coupling rod
  }
  pr.push(
    cylX(0, 10.5, 4, -3, 9.5, bands([-1, 3.5, 7.5], 'green', 'brass')),                         // boiler
    cylX(0, 10.5, 4.3, 9.5, 12.8, 'black'), cylX(0, 10.5, 3.1, 12.8, 13.3, 'iron'),             // smokebox, door
    cylZ(10.8, 0, 1.4, 13, 18, 'black'), cylZ(10.8, 0, 2, 17.3, 19, 'copper'),                  // chimney, copper cap
    cylZ(3.5, 0, 2, 13, 14.6, 'brass'), sph(3.5, 0, 14.4, 2.3, 'brass'), cylZ(-1.5, 0, 0.9, 13.5, 16.2, 'brass'), // dome, safety valve
    box(-3, 8, 3.2, 4.9, 6, 12.6, tank), box(-3, 8, -4.9, -3.2, 6, 12.6, tank),                // side tanks
    box(-12.5, -3, -4.9, 4.9, 6, 16.5, cab),
    P([-13.2, -5.4, 16.2, -2.4, 5.4, 18.3], (X, Y, Z) => Y * Y + (Z - 10) ** 2 <= 8.3 * 8.3, 'black'), // cab roof
    box(-15, -12.5, -4.9, 4.9, 6, 13, 'green'),                                                  // bunker
    P([-14.8, -4.6, 13, -12.6, 4.6, 14.6], (X, Y, Z) => Z < 13 + 1.3 * (0.5 + 0.5 * Math.sin(X * 3.1) * Math.cos(Y * 2.3)), 'coal'),
    cylZ(-3.4, 0, 0.4, 16.3, 18.2, 'brass'), box(13.3, 14.2, -0.8, 0.8, 6, 7.6, 'white'),       // whistle, lamp
    cylX(3.6, 3.5, 1.25, 8.5, 12.6, 'green'), cylX(-3.6, 3.5, 1.25, 8.5, 12.6, 'green'));       // cylinders
  return pr;
}
