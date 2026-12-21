// The works wagon of the repair train (PLAN §26.6), 1.35 tiles over buffers: a low flat with a small
// tool van at one end, a hand crane in the middle, and rails and sleepers on the deck.
import { P, box } from '../../render/voxel.js';
import { wheel, buffers } from '../kit.js';

export function works(ph = 0) {
  const out = [box(-10.4, 10.4, -3.2, 3.2, 1.8, 3.4, 'black'), box(-10.4, 10.4, -4.4, 4.4, 3.4, 4.4, X => (Math.abs(((X + 20) % 2.6) - 1.3) < 0.12 ? 'timber' : 'wood'))];
  // tool van: boarded, a dark door and window, a curved roof
  out.push(P([-10, -4.2, 4.4, -3.6, 4.2, 12], () => true, (X, Y, Z) => {
    if (Math.abs(Y) > 3.6 && Math.abs(X + 6.8) < 1.3 && Z < 10.6) return 'timber';
    if (X > -4.2 && Math.abs(Y) < 1.6 && Z > 8 && Z < 10.4) return 'black';
    return Math.abs(((X + 20) % 1.6) - 0.8) < 0.12 ? 'rust' : 'red';
  }));
  out.push(P([-10.6, -4.8, 12, -3, 4.8, 14], (X, Y, Z) => Z <= 13.6 - Y * Y * 0.07, 'black'));
  out.push(box(-7.6, -6.8, 1.6, 2.4, 13, 15.6, 'iron'));                                                     // stove pipe
  // hand crane: post, sloping jib over the load, hook
  out.push(box(-2.2, 0.2, -1.2, 1.2, 4.4, 6.4, 'iron'), box(-1.5, -0.5, -0.5, 0.5, 6.4, 15, 'black'));
  out.push(P([-1.5, -0.5, 7, 6.4, 0.5, 16.4], (X, Y, Z) => Math.abs(Z - (8 + (X + 1) * 1.05)) < 0.65, 'iron'));
  out.push(P([-1.5, -0.25, 14, 6.4, 0.25, 16.2], (X, Y, Z) => Math.abs(Z - (14.8 + (X + 1) * 0.12)) < 0.3, 'black'));
  out.push(box(5.7, 6.1, -0.2, 0.2, 9, 15.2, 'black'), box(5.4, 6.4, -0.4, 0.4, 8.2, 9.2, 'iron'));
  for (let k = 0; k < 3; k++) for (let z = 0; z < 2; z++) out.push(box(1, 9.8, -4 + k * 1.5, -3 + k * 1.5, 4.4 + z * 1.1, 5.3 + z * 1.1, 'timber'));   // sleepers
  for (let k = 0; k < 3; k++) out.push(box(0.8, 10, 1.1 + k * 1.1, 1.6 + k * 1.1, 4.4, 5.8, 'iron'));         // rails
  out.push(box(10.4, 11, -4.4, 4.4, 2.4, 4.6, 'black'), box(-11, -10.4, -4.4, 4.4, 2.4, 4.6, 'black'));
  out.push(...buffers(11, 1, 0.5, 0.9, 0.45, 0.9), ...buffers(-11, -1, 0.5, 0.9, 0.45, 0.9));
  const ro = ph * Math.PI / 4;
  for (const y of [-3.6, 3.6]) out.push(wheel(-6.4, y, 2.6, ro), wheel(6.4, y, 2.6, ro));
  return out;
}
