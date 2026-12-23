// The works wagon of the repair train (PLAN §26.6, §74), 1.35 tiles over buffers: a low flat with a small tool van at one end,
// a hand crane with its winch in the middle, and sleepers and rails on the deck.
import { P, box, cylZ } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { brighter } from '../locos/british.js';
import { both, side, every, rivets, pipe } from '../locos/plates.js';
import { frame, guards, lever, words, wheels, wheelsSmall } from './under.js';

const AXLES = [-6.4, 6.4], D = 4.7;
export const WORKS_WHEELS = wheels(AXLES);

export function works(S = 4) {
  const f = S > 1, name = words(S, 'TOOLS', -6.8, 10.1, 1);
  return [
    ...frame(S, 10.7, { paint: 'soot', len: 1.4 }), ...guards(S, AXLES), ...both(s => lever(S, s, 1, s > 0 ? 8.6 : 9)),
    box(-10.3, 10.3, -4.6, 4.6, 4.2, D, X => (f && every(X + 40, 1.25, S > 2 ? 0.25 : 0.4) ? 'plankD' : (Math.floor((X + 40) / 1.25) * 7) % 5 ? 'plank' : 'plankL')), ...both(s => [box(-10.3, 10.3, ...side(s, 4.45, 4.7), 3.6, D, (X, Y, Z) => (S > 2 && rivets(X, Z - 4.2, 1.25) ? 'rivet' : 'mahog'))]),
    // the tool van: upright boards between iron corners, a sliding door on its rail, a window to the deck
    P([-10.1, -4.2, D, -3.5, 4.2, 12.2], null, (X, Y, Z) => {
      const flank = Math.abs(Y) > 3.94, u = flank ? X : Y, edge = flank ? Math.min(X + 10.1, -3.5 - X) : 4.2 - Math.abs(Y);
      if (f && edge < 0.4) return S > 2 && rivets(Z, edge - 0.2, 1) ? 'ash' : 'castI';
      if (flank && name(X, Y, Z)) return 'paintW';
      if (flank && Math.abs(X + 6.8) < 1.6 && Z < 9.2) { const e = Math.min(1.6 - Math.abs(X + 6.8), 9.2 - Z, Z - D); return f && (e < 0.26 || Math.abs((Z - D) * 0.6 - (X + 8.4)) < 0.25) ? 'oxideD' : 'mahogD'; }
      if (X > -3.76 && Math.abs(Y) < 1.5 && Z > 7.8 && Z < 10.4) return f && (Math.abs(Y) > 1.25 || Z < 8.05 || Z > 10.15 || Math.abs(Y) < 0.13) ? 'creamV' : 'glass';
      return f && every(u + 40, 1, S > 2 ? 0.25 : 0.4) ? 'mahogD' : 'mahog';
    }),
    ...(f ? both(s => [box(-9.8, -4, ...side(s, 4.2, 4.5), 9.2, 9.45, 'castI'), box(-5.5, -5.2, ...side(s, 4.2, 4.6), 7, 8, 'brass')]) : []),
    P([-10.6, -4.9, 11.6, -3, 4.9, 13.8], (X, Y, Z) => Z < 13.8 - Y * Y * 0.075 && (Z > 12 || Math.abs(Y) > 4.2), (X, Y) => (Math.abs(Y) > 4.6 || X < -10.35 || X > -3.25 ? 'castI' : f && Math.abs(X + 6.8) < 0.15 ? 'roofD' : 'roofW'), (X, Y) => [0, Y * 0.15, 1]),
    cylZ(-8.4, 1.8, 0.45, 13, 15.6, 'castI'), cylZ(-8.4, 1.8, 0.8, 15.4, 15.8, 'soot'),
    // the hand crane: a post on its turned base, a riveted jib with a wheel at its head, tie rods, winch with gear and handle
    cylZ(-1, 0, 1.9, D, D + 0.5, 'castI'), cylZ(-1, 0, 1.2, D + 0.5, D + 1.4, 'crane'), box(-1.6, -0.4, -0.6, 0.6, D + 1.2, 14.4, (X, Y, Z) => (S > 2 && rivets(Z, X + 1, 0.75) ? 'craneL' : 'crane')),
    ...both(s => [...pipe([[-0.6, s * 0.55, 6.6], [6.4, s * 0.4, 14.6]], S > 1 ? 0.36 : 0.5, 'crane'), ...pipe([[-1, s * 0.5, 14.1], [6.4, s * 0.4, 15]], S > 2 ? 0.17 : 0.3, 'castI')]), ...(f ? [1, 2.6, 4.2].map(x => box(x - 0.15, x + 0.15, -0.5, 0.5, 6.6 + (x + 0.6) * 1.143 - 0.2, 6.6 + (x + 0.6) * 1.143 + 0.2, 'craneL')) : []),
    cylY(6.4, 14.9, 0.85, -0.3, 0.3, 'castI'), cylY(6.4, 14.9, 0.3, -0.6, 0.6, 'brass'), ...pipe([[7.2, 0, 14.9], [7.2, 0, 10.2]], S > 2 ? 0.13 : 0.27, 'soot'), box(6.8, 7.6, -0.4, 0.4, 9.4, 10.3, 'craneL'), ...(f ? pipe([[7.2, 0, 9.4], [7.5, 0, 8.8], [7.2, 0, 8.3], [6.8, 0, 8.6]], 0.17, 'ash') : []),
    ...(f ? [cylY(-1.9, 8.2, 0.7, -0.9, 0.9, 'castI'), cylY(-1.9, 8.2, 1.15, 0.9, 1.15, 'rivet'), ...pipe([[-1.9, 1.4, 8.2], [-2.7, 1.4, 9], [-2.7, 2.1, 9]], 0.16, 'ash'), ...pipe([[-1.9, 0, 8.9], [-1, 0, 14.6], [6.4, 0, 15.75]], 0.13, 'soot')] : []),
    // sleepers in two layers, tarred, with their chairs; rails beside them
    ...[0, 1, 2].flatMap(k => [0, 1].map(z => box(1.2 + z * 0.2 - k % 2 * 0.2, 9.8 - z * 0.3, -4.1 + k * 1.45, -3 + k * 1.45, D + z * 1, D + 0.85 + z * 1, X => (f && every(X + k + z, 2.7, 0.3) ? 'plankD' : f && (X < 1.6 || X > 9.4) ? 'cutD' : 'timber')))), ...(f ? [2.6, 8.2].flatMap(x => [0, 1, 2].map(k => box(x - 0.5, x + 0.5, -3.9 + k * 1.45, -3.2 + k * 1.45, D + 1.85, D + 2.15, 'rust'))) : []),
    ...[0, 1, 2].flatMap(k => { const y = 1 + k * 1.1; return [box(0.9, 10, y, y + 0.7, D, D + 0.25, 'rust'), box(0.9, 10, y + 0.22, y + 0.48, D + 0.2, D + 0.9, 'castI'), box(0.9, 10, y + 0.1, y + 0.6, D + 0.8, D + 1.15, X => (X > 9.8 || X < 1.1 ? 'ash' : 'castI'))]; }),
  ];
}
export const worksSmall = (ph = 0) => brighter([...works(1), ...wheelsSmall(AXLES, ph)]);
