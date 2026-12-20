// The 4-4-0's six-wheeled tender, about 1.4 tiles over buffers. +x faces the engine.
import { P, box } from '../../render/voxel.js';
import { wheel, buffers } from '../kit.js';

export function mixedTender() {
  const body = (X, Y, Z) => (Math.abs(Z - 12.2) < 0.35 || Math.abs(Z - 7.2) < 0.35 ? 'black' : 'red');
  const pr = [box(-11, 11, -3, 3, 1.6, 5, 'black'), box(-11.5, 11.5, -4.8, 4.8, 5, 6, 'black'),
    box(-11, 10.5, -4.9, 4.9, 6, 12.6, body),
    box(-11.4, 10.9, -5.2, 5.2, 12.6, 13.2, 'black'),                                            // coping
    P([-10.6, -4.5, 12.6, 6, 4.5, 15], (X, Y, Z) => Z < 13 + 1.6 * (0.5 + 0.5 * Math.sin(X * 2.7) * Math.cos(Y * 2.1)), 'coal'),
    box(6, 10.5, -4.5, 4.5, 12.6, 14.4, 'red')];                                                 // front plate
  pr.push(...buffers(-11.5, -1, 1.6, 0.5, 0.6, 1));
  for (const y of [-3.7, 3.7]) for (const x of [-7.5, 0, 7.5]) pr.push(wheel(x, y, 2.6));
  return pr;
}
