// The timber wagons (PLAN §23, §55, §74), after bolster wagons: a planked deck, baulks across it with iron stanchions in
// pockets, chains; the short one for one stack of bundles, the long one on bogies for two; and the bundle of logs. The crane
// (sim/rail/gantry.js) puts bundles on DECK_Z, at the wagon's middle or TIMBER_BAY from it (`bays` in data/stock.json).
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { brighter } from '../locos/british.js';
import { both, side, every, rivets, pipe } from '../locos/plates.js';
import { DECK_Z, BUNDLE_LEN } from '../wood/gantry.js';
import { frame, guards, bogie, truss, lever, words, wheels, wheelsSmall, bogieAxles } from './under.js';

export const TIMBER_BAY = 9.6;                                        // world units
const AXLES = [-6, 6], BOGIES = [-12.8, 12.8], BASE = 2.7;
export const TIMBER_WHEELS = wheels(AXLES), LONG_TIMBER_WHEELS = wheels(bogieAxles(BOGIES, BASE));

const deck = (S, L) => [box(-L, L, -4.6, 4.6, 4.2, DECK_Z, X => { const i = Math.floor((X + 40) / 1.25); return S > 1 && every(X + 40, 1.25, S > 2 ? 0.25 : 0.4) ? 'plankD' : S > 1 && (i * 7) % 5 === 0 ? 'plankL' : 'plank'; })];
/** A low side rail with its ironwork, lettered. */
const rail = (S, L, text, no, x, x1) => { const a = words(S, text || ' ', x, 4.05, 1), b = words(S, no, x1, 4.05, 1); return both(s => [box(-L, L, ...side(s, 4.4, 4.75), 3.3, DECK_Z + 0.25, (X, Y, Z) => (a(X, Y, Z) || b(X, Y, Z) ? 'paintW' : S > 2 && (rivets(X, Z - DECK_Z, 1.25)) ? 'wgreyD' : S > 1 && Z > DECK_Z ? 'castI' : 'wgrey'))]); };
/** A bolster at x: a baulk strapped with iron, a stanchion in its pocket at each end, a chain hanging from it. */
const bolster = (S, x, h) => [box(x - 0.85, x + 0.85, -4.7, 4.7, DECK_Z - 0.2, DECK_Z + 0.3, (X, Y) => (S > 1 && Math.abs(Math.abs(Y) - 3) < 0.35 ? 'castI' : 'oxideD')),
  ...both(s => [box(x - 0.7, x + 0.7, ...side(s, 4.2, 5), 3.5, DECK_Z + 0.7, 'castI'), P([x - 0.35, side(s, 4.2, 4.7)[0], DECK_Z, x + 0.35, side(s, 4.2, 4.7)[1], DECK_Z + h], (X, Y, Z) => Math.abs(X - x) < 0.36 - Math.max(0, Z - DECK_Z - h + 1) * 0.2, 'castI'), ...(S > 1 ? [box(x - 0.45, x + 0.45, ...side(s, 4.1, 4.8), DECK_Z + h - 1, DECK_Z + h - 0.6, 'rivet'), ...chain(S, [[x + 0.9, s * 4.95, DECK_Z + 0.2], [x + 1.5, s * 5, 3.3], [x + 2.3, s * 4.95, DECK_Z]])] : [])])];
/** A chain through points: links by turns lighter and darker. */
export const chain = (S, pts) => pipe(pts, S > 2 ? 0.2 : 0.25, 'castI').map(p => ({ ...p, m: (X, Y, Z) => (every(X + Z * 1.3 + Y, 0.9, 0.45) ? 'soot' : 'ash') }));

export const timberWagon = (S = 4) => [...frame(S, 10.7, { paint: 'wgrey', len: 1.4 }), ...guards(S, AXLES), ...deck(S, 10.3), ...rail(S, 10.3, '', '5012', -2, 1), ...[-5.5, 5.5].flatMap(x => bolster(S, x, 7.2)), ...both(s => lever(S, s, 0, s * 8.6))];
export const longTimber = (S = 4) => [...frame(S, 19.8, { paint: 'wgrey', len: 1.3 }), ...BOGIES.flatMap(x => bogie(S, x, BASE)), ...truss(S, 9.2, 4), ...deck(S, 19.4), ...rail(S, 19.4, '40 T', '7046', -8.6, 10), ...[-TIMBER_BAY, TIMBER_BAY].flatMap(c => [c - 5.5, c + 5.5]).flatMap(x => bolster(S, x, 8.6)), ...both(s => lever(S, s, 0, s * 6))];

/** A bundle of logs (3 below, 2 above), BUNDLE_LEN along x, with two chains round it: bark in ridges, sawn ends with rings. */
export function bundle(S = 1) {
  const r = 1.25, L = BUNDLE_LEN / 2, logs = [[-2.5, r, 0.4], [0, r, -0.6], [2.5, r, 0.2], [-1.25, r + 2.1, -0.3], [1.25, r + 2.1, 0.5]];
  return [...logs.flatMap(([y, z, dx], i) => {
    const bark = X => Math.sin(X * 0.9 + i * 2) * 0.04, a = -L + dx, b = L + dx;
    if (S < 2) return [cylX(y, z, r, a, b, X => (X < a + 0.55 || X > b - 0.55 ? 'wood' : 'trunk'))];
    return [P([a, y - r, z - r, b, y + r, z + r], (X, Y, Z) => Math.hypot(Y - y, Z - z) < r - 0.05 + bark(X), (X, Y, Z) => {
      const d = Math.hypot(Y - y, Z - z); if (X < a + 0.2 || X > b - 0.2) return d > r - 0.28 ? 'barkD' : d < 0.2 || (S > 2 && Math.abs(d - 0.65) < 0.12) ? 'cutD' : 'cut';
      const t = Math.atan2(Z - z, Y - y), k = Math.sin(t * 7 + Math.sin(X * 0.7 + i * 3) * 1.3) + 0.5 * Math.sin(X * 1.7 + t * 3 + i); return k > 0.95 ? 'barkL' : k < -0.7 ? 'barkD' : 'bark'; }, (X, Y, Z, e) => (X < a + e || X > b - e ? [X < 0 ? -1 : 1, 0, 0] : [0, Y - y, Z - z])),
      ...(S > 2 ? [cylZ(-4 + i * 2.3, y, 0.35, z + r - 0.35, z + r + 0.12, 'barkD')] : [])];                                         // a knot
  }), ...[-5, 5].map(x => P([x - 0.3, -3.9, 0, x + 0.3, 3.9, 4.6], (X, Y, Z) => { const e = (Y / 3.9) ** 2 + ((Z - 2.2) / 2.45) ** 2; return e <= 1 && e >= (S > 1 ? 0.8 : 0.72); }, S > 1 ? (X, Y, Z) => (every(Math.atan2(Z - 2.2, Y) * 5, 1, 0.45) ? 'soot' : 'ash') : 'black'))];
}
export const timberSmall = (ph = 0) => brighter([...timberWagon(1), ...wheelsSmall(AXLES, ph)]);
export const longTimberSmall = (ph = 0) => brighter([...longTimber(1), ...wheelsSmall(bogieAxles(BOGIES, BASE), ph)]);
