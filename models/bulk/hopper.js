// The hopper wagon for coal and ore (PLAN §25), 1.35 tiles over buffers, and the load in it. The body
// is open at the top and slopes in to two bottom doors between the wheels. Origin as other wagons.
import { P, box } from '../../render/voxel.js';
import { wheel, buffers } from '../kit.js';

const L = 9.4, W = 4.6, Z0 = 3.4, KNEE = 7, RIM = 13;
/** Half length of the body at height z (the ends slope in below the knee). */
const half = z => (z >= KNEE ? L : 5 + (L - 5) * (z - Z0) / (KNEE - Z0));

export function hopper(ph = 0) {
  const out = [box(-10.4, 10.4, -3.2, 3.2, 2, 3.6, 'black')];
  out.push(P([-L, -W, Z0, L, W, RIM], (X, Y, Z) => Math.abs(X) <= half(Z), (X, Y, Z) => {
    if (Z > KNEE - 1 && Math.abs(X) < half(Z) - 0.9 && Math.abs(Y) < W - 0.9) return Z < KNEE ? 'black' : null;      // hollow
    if (Z > RIM - 0.8) return 'black';
    const rib = Math.abs(((X + 30) % 4.7) - 2.35) < 0.35;
    return rib ? 'iron' : 'rust';
  }));
  for (const y of [-W - 0.2, W + 0.2]) out.push(box(-2.2, 2.2, y - 0.2, y + 0.2, 8.6, 10.6, 'white'));                // number panel
  out.push(box(-3.6, -0.4, -2.6, 2.6, 1.6, 3.4, 'iron'), box(0.4, 3.6, -2.6, 2.6, 1.6, 3.4, 'iron'));                 // bottom doors
  out.push(box(10.4, 11, -4.4, 4.4, 2.4, 4.6, 'black'), box(-11, -10.4, -4.4, 4.4, 2.4, 4.6, 'black'));               // buffer beams
  out.push(...buffers(11, 1, 0.5, 0.9, 0.45, 0.9), ...buffers(-11, -1, 0.5, 0.9, 0.45, 0.9));
  const ro = ph * Math.PI / 4;
  for (const y of [-3.6, 3.6]) out.push(wheel(-6.4, y, 2.6, ro), wheel(6.4, y, 2.6, ro));
  return out;
}

/** The load in a hopper: ph 0 .. 0.75 = a quarter full .. heaped over the rim. */
export function hopperLoad(m, ph = 0) {
  const f = ph / 0.75, base = KNEE + 0.6 + (RIM - 1 - KNEE) * f, top = 0.8 + 2.6 * f;
  return [P([-L + 1, -W + 1, KNEE, L - 1, W - 1, base + top + 1], (X, Y, Z) =>
    Z <= base + top * (1 - (X / L) ** 2) * (1 - (Y / W) ** 2) + 0.35 * Math.sin(X * 1.9) * Math.sin(Y * 2.3), m)];
}
