// The hopper wagon for coal and ore (PLAN §25, §55, §74) and the loads in it: riveted steel on bogies, with two hoppers HOPPER_BAY
// from its middle (`bays` in data/stock.json). Open at the top, sloping in below to doors between the wheels.
import { P, box, sph } from '../../render/voxel.js';
import { both, side, rivets } from '../locos/plates.js';
import { frame, bogie, lever, words, wheels, bogieAxles } from './under.js';

const W = 4.75, Z0 = 3.4;
export const HOPPER_BAY = 7.2;                                       // world units
const HALF = 14.8, KNEE = 7, RIM = 13.6, BOGIES = [-10.8, 10.8], BASE = 2.4;
export const HOPPER_WHEELS = wheels(bogieAxles(BOGIES, BASE));

export function hopper(S = 4) {
  const t = S > 2 ? 0.35 : S > 1 ? 0.5 : 0.9, foot = Z => 4 + (HALF - HOPPER_BAY - 4) * (Z - Z0) / (KNEE - Z0), inside = (X, Z) => Math.abs(X) <= HALF && (Z >= KNEE || Math.abs(Math.abs(X) - HOPPER_BAY) <= foot(Z));
  const ribs = [-14.4, -10.8, -7.2, -3.6, 0, 3.6, 7.2, 10.8, 14.4], signs = [['G', -5.4, 10.8, 2], ['W', -1.8, 10.8, 2], ['R', 1.8, 10.8, 2], ['40', -9, 9, 1], ['73', 9, 9, 1]].map(q => words(S, ...q, true));
  const plate = (X, Z) => (S > 2 && (rivets(X, Z - RIM + 0.75, 0.75) || rivets(X, Z - KNEE - 0.4, 0.75)) ? 'steelgD' : S > 1 && Math.abs(Z - KNEE) < 0.13 ? 'steelgD' : 'steelg');
  return [
    ...frame(S, 15.7, { paint: 'soot', len: 1.2 }), ...BOGIES.flatMap(x => bogie(S, x, BASE)),
    P([-HALF, -W, Z0, HALF, W, RIM], (X, Y, Z) => inside(X, Z), (X, Y, Z) => {
      if (Z > KNEE - 1 && Math.abs(X) < HALF - t && Math.abs(X) > t * 0.7 && Math.abs(Y) < W - t) return Z < KNEE ? 'coal' : null;       // hollow, a wall in the middle
      if (Math.abs(Y) < W - t && Math.abs(X) < HALF - 0.26 && Z > KNEE && Z < RIM - 0.3) return 'steelgD';
      return Z > RIM - 0.35 ? 'ash' : Math.abs(Y) > W - 0.26 && signs.some(q => q(X, Y, Z)) ? 'paintW' : plate(Math.abs(X) > HALF - 0.2 ? Y : X, Z);
    }),
    ...both(s => [
      ...ribs.map(x => P([x - 0.25, side(s, W, W + 0.35)[0], Z0, x + 0.25, side(s, W, W + 0.35)[1], RIM - 0.2], (X, Y, Z) => inside(X, Z) && (Z > 5 || Math.abs(Math.abs(x) - HOPPER_BAY) < 4), 'steelgD')),
      box(-HALF, HALF, ...side(s, W, W + 0.5), RIM - 0.5, RIM, 'steelgD'), ...lever(S, s, 0, s * 5.6),
      ...(S > 2 ? [-1, 1].flatMap(d => [8, 9.6, 11.2, 12.8].map(z => box(Math.min(d * 13.9, d * 12.5), Math.max(d * 13.9, d * 12.5), ...side(s, W + 0.3, W + 0.5), z, z + 0.25, 'ash'))) : []),                        // ladders
    ]),
    ...[-1, 1].flatMap(d => (S > 1 ? [-3, 0, 3].map(y => box(Math.min(d * HALF, d * (HALF + 0.4)), Math.max(d * HALF, d * (HALF + 0.4)), y - 0.3, y + 0.3, KNEE, RIM, 'steelgD')) : [])),
    ...[-HOPPER_BAY, HOPPER_BAY].flatMap(c => [box(c - 2.6, c - 0.3, -2.4, 2.4, 1.8, 3.4, 'castI'), box(c + 0.3, c + 2.6, -2.4, 2.4, 1.8, 3.4, 'castI')]),
  ];
}

/** A load heaped in a hopper half `a` long: ph 0 .. 0.75 = a quarter full .. heaped over the rim. */
function heap(S, m, ph, a, rim, knee, crown) {
  const f = ph / 0.75, base = knee + 0.6 + (rim - 1 - knee) * f, top = 0.8 + crown * f, h = (X, Y) => base + top * (1 - (X / (a + 1)) ** 2) * (1 - (Y / W) ** 2) + 0.35 * Math.sin(X * 1.9) * Math.sin(Y * 2.3), b = W - 0.5;
  const rnd = i => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
  return [P([-a, -b, knee, a, b, base + top + 1], (X, Y, Z) => Z <= h(X, Y), m), ...(S < 2 ? [] : Array.from({ length: Math.round(a * 26) }, (_, i) => { const x = (rnd(i) * 2 - 1) * (a - 0.5), y = (rnd(i + 500) * 2 - 1) * (b - 0.4), r = 0.3 + rnd(i + 900) ** 2 * 0.6; return sph(x, y, h(x, y) + r * 0.1, r, m); }))];
}
export const hopperLoad = (m, ph = 0, S = 1) => heap(S, m, ph, HALF - HOPPER_BAY - 0.4, RIM, KNEE, 2.4);
