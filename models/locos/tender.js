// The 4-4-0's six-wheeled tender, about 1.4 tiles over buffers. +x faces the engine. phase: the
// engine's driver turn (0..1); the smaller wheels turn to match it (8 phases are baked).
import { P, box, cylZ } from '../../render/voxel.js';
import { buffers } from '../kit.js';
import { spoked, rod, smallTurn } from './motion.js';

export function mixedTender(phase = 0) {
  const body = (X, Y, Z) => {
    if (Math.abs(Z - 12.2) < 0.3 || Math.abs(Z - 7.2) < 0.3) return 'black';
    if (Math.abs(Z - 11.7) < 0.22 || Math.abs(Z - 7.7) < 0.22 || Math.abs(X + 10.4) < 0.22 || Math.abs(X - 9.9) < 0.22) return 'brass';
    return 'red';
  };
  const a = phase * Math.PI * 2 * smallTurn(4.2, 2.6, 10);
  const pr = [box(-11, 11, -2.6, 2.6, 1.6, 5.4, 'black'), box(-11.5, 11.5, -4.8, 4.8, 5.4, 6, 'black'),
    box(-11, 10.5, -4.9, 4.9, 6, 12.6, body),
    box(-11.4, 10.9, -5.2, 5.2, 12.6, 13.2, 'black'),                                            // coping
    P([-10.6, -4.5, 12.6, 6, 4.5, 15], (X, Y, Z) => Z < 13 + 1.6 * (0.5 + 0.5 * Math.sin(X * 2.7) * Math.cos(Y * 2.1)), 'coal'),
    box(6, 10.5, -4.5, 4.5, 12.6, 14.4, 'red'), cylZ(-8, 0, 1.2, 12.6, 13.6, 'black'),           // front plate, water filler
    box(-11.4, -11, -0.5, 0.5, 3.6, 4.6, 'iron'), box(11, 11.8, -0.5, 0.5, 3.6, 4.6, 'iron')];   // couplings
  pr.push(...buffers(-11.5, -1, 1.6, 0.5, 0.6, 1));
  for (const s of [-1, 1]) {
    pr.push(box(-10.6, 10.6, s > 0 ? 4.2 : -4.6, s > 0 ? 4.6 : -4.2, 4.6, 5.4, 'black'));                                                  // outside frame
    for (const x of [-7.5, 0, 7.5]) {
      pr.push(spoked(x, s * 3.6, 2.6, a, { spokes: 10, paint: 'red', half: 0.5 }), box(x - 0.9, x + 0.9, s * 4.4 - 0.3, s * 4.4 + 0.3, 2, 4.6, 'brass'));   // axlebox and hornguide
      pr.push(rod(x + 2.8, 1.6, x + 3.1, 4, s * 3.1 - 0.3, s * 3.1 + 0.3, 0.4, 'black'));                                                       // brake shoe
    }
  }
  return pr;
}
