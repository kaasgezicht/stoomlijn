// Tenders, +x facing the engine. The six-wheeled one is about 1.4 tiles over buffers; the 2-8-0's has eight wheels and is
// longer and taller. phase: the engine's driver turn (0..1); the smaller wheels turn to match it (8 phases are baked).
import { P, box, cylZ } from '../../render/voxel.js';
import { buffers } from '../kit.js';
import { spoked, rod, smallTurn } from './motion.js';

/** o: R the engine's driver radius, paint, line (lining), wheels (paint), half (body length / 2), axles, r (their radius), up (extra height). */
export function tender(phase, { R = 4.2, paint = 'red', line = 'brass', wheels = 'red', half = 11, axles = [-7.5, 0, 7.5], r = 2.6, up = 0 } = {}) {
  const h = 12.6 + up;
  const body = (X, Y, Z) => {
    if (Math.abs(Z - h + 0.4) < 0.3 || Math.abs(Z - 7.2) < 0.3) return 'black';
    if (Math.abs(Z - h + 0.9) < 0.22 || Math.abs(Z - 7.7) < 0.22 || Math.abs(X + half - 0.6) < 0.22 || Math.abs(X - half + 1.1) < 0.22) return line;
    return paint;
  };
  const a = phase * Math.PI * 2 * smallTurn(R, r, 10);
  const pr = [box(-half, half, -2.6, 2.6, 1.6, 5.4, 'black'), box(-half - 0.5, half + 0.5, -4.8, 4.8, 5.4, 6, 'black'),
    box(-half, half - 0.5, -4.9, 4.9, 6, h, body),
    box(-half - 0.4, half - 0.1, -5.2, 5.2, h, h + 0.6, 'black'),                                 // coping
    P([0.4 - half, -4.5, h, half - 5, 4.5, h + 2.4], (X, Y, Z) => Z < h + 0.4 + 1.6 * (0.5 + 0.5 * Math.sin(X * 2.7) * Math.cos(Y * 2.1)), 'coal'),
    box(half - 5, half - 0.5, -4.5, 4.5, h, h + 1.8, paint), cylZ(3 - half, 0, 1.2, h, h + 1, 'black'),   // front plate, water filler
    box(-half - 0.4, -half, -0.5, 0.5, 3.6, 4.6, 'iron'), box(half, half + 0.8, -0.5, 0.5, 3.6, 4.6, 'iron')];   // couplings
  pr.push(...buffers(-half - 0.5, -1, 1.6, 0.5, 0.6, 1));
  for (const s of [-1, 1]) {
    pr.push(box(0.4 - half, half - 0.4, s > 0 ? 4.2 : -4.6, s > 0 ? 4.6 : -4.2, 4.6, 5.4, 'black'));                                         // outside frame
    for (const x of axles) {
      pr.push(spoked(x, s * 3.6, r, a, { spokes: 10, paint: wheels, half: 0.5 }), box(x - 0.9, x + 0.9, s * 4.4 - 0.3, s * 4.4 + 0.3, 2, 4.6, 'brass'));   // axlebox and hornguide
      pr.push(rod(x + r + 0.2, 1.6, x + r + 0.5, 4, s * 3.1 - 0.3, s * 3.1 + 0.3, 0.4, 'black'));                                                       // brake shoe
    }
  }
  return pr;
}
export const mixedTender = phase => tender(phase);
