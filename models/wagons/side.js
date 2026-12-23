// The painted sides of Victorian coaches (PLAN §74), after the Great Western's Dean stock: chocolate below and cream above in
// raised panels, red window frames, the class on every door in a gold-lined panel, louvres over the doors, the number at the eaves.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { both, side, pipe, panel, turned, every } from '../locos/plates.js';
import { words } from './under.js';

export const Z0 = 4.7, EAVES = 15, HALF = 4.75;
const WAIST = [7, 9.25], WIN = [9.65, 12.85], TOP = [13.1, 14.15];

/**
 * o.open: [{ x, w, door, blind }] windows, some of them in doors; o.waist: [{ x, w, text }]; o.low: where the panels below meet;
 * o.eaves: [{ x, w, text, louvre }]. -> (X, Y, Z) -> material of the side.
 */
export function sideOf(S, o) {
  const texts = [...o.waist.map(q => [q, 8.125, 'lineG']), ...o.eaves.map(q => [q, 13.62, 'chocD'])].filter(([q]) => q.text).map(([q, z, m]) => [words(S, q.text, q.x, z, 1), m]), low = o.low;
  return (X, Y, Z) => {
    let near = 1e9, at = null; for (const q of o.open) { const d = Math.abs(X - q.x) - q.w / 2; if (d < near) { near = d; at = q; } }
    if (S < 2) return Z < 9.4 ? (Z > 8.7 ? 'lineG' : 'chocV') : near < 0 && Z > 9.6 && Z < 13.1 ? 'glass' : 'creamV';
    if (S > 2) for (const [t, m] of texts) if (t(X, Y, Z)) return m;
    if (at?.door && Math.abs(near - 0.3) < 0.13 && Z > 5 && Z < WAIST[0]) return 'chocD';                                   // the gap round a door
    if (Z > WAIST[1] && Z < TOP[0] - 0.05) {
      if (S < 3 && near < 0 && Z > WIN[0] - 0.2 && Z < WIN[1] + 0.1) return Z < WIN[0] + 0.3 ? 'mahog' : at.blind > 0.3 && near > -0.5 ? 'curtain' : 'glass';
      const v = Math.max(WIN[0] - Z, Z - WIN[1]), f = 0.25, c = Math.hypot(Math.max(0, near + 0.35), Math.max(0, v + 0.35)) - 0.35, e = Math.max(near, v, c);
      if (e < -f) { if (at.blind && (near > -f - at.blind || (at.blind > 0.3 && Z > WIN[1] - f - 0.26))) return 'curtain'; return at.door && S > 2 && Math.abs(Z - WIN[0] - 1.9) < 0.13 && !at.blind ? 'mahog' : 'glass'; }
      if (e < 0) return 'mahog'; if (o.posts?.some(p => Math.abs(X - p) < 0.13)) return 'chocD';
      return Z < WAIST[1] + 0.15 && S > 2 ? 'chocD' : 'creamV';
    }
    if (Z >= TOP[0] - 0.05) {
      if (Z > TOP[1]) return 'chocV';
      for (const q of o.eaves) if (Math.abs(X - q.x) < q.w / 2) return q.louvre ? (every(Z, 0.5, 0.25) ? 'cutD' : 'creamV') : panel(X, Z, q.x - q.w / 2, q.x + q.w / 2, ...TOP, 'creamV', 'chocV', 'creamV', 0.1, 0.3); return 'chocV';
    }
    if (Z > WAIST[0]) {
      for (const q of o.waist) if (Math.abs(X - q.x) < q.w / 2) { const m = panel(X, Z, q.x - q.w / 2, q.x + q.w / 2, ...WAIST, 'chocV', 'chocD', q.text ? 'lineG' : 'chocL', S > 2 ? 0.25 : 0.5, 0.9); if (m === 'chocV' && S === 2 && q.text && Math.abs(X - q.x) < 1.8 && Math.abs(Z - 8.1) < 0.3 && every(X, 1, 0.6)) return 'lineG'; return m; }
      return 'chocD';
    }
    for (let i = 1; i < low.length; i++) if (X < low[i]) return panel(X, Z, low[i - 1] + 0.12, low[i] - 0.12, 5, 6.85, 'chocV', 'chocD', 'chocV', 0.25, 0.6);
    return 'chocV';
  };
}

/** The body from -H to H: its sides drawn in a little below, ends boarded in brown. */
export const shell = (S, H, m, end) => [P([-H, -HALF, Z0, H, HALF, EAVES], (X, Y, Z) => Math.abs(Y) < HALF - Math.max(0, 7 - Z) ** 2 * 0.05,
  (X, Y, Z) => (Math.abs(X) > H - (S > 1 ? 0.26 : 0.5) ? end?.(X, Y, Z) || (S > 1 && every(Y + 0.1, 1.5, S > 2 ? 0.25 : 0.5) ? 'chocD' : 'chocV') : m(X, Y, Z)))];

/** An arched roof, its crown at `top`, over the eaves; bead along its edge, a rib over every partition in xs. */
export const roof = (S, H, top, xs = [], m = 'roofW') => {
  const z = Y => top - 2.15 * (Y / 5) ** 2;
  return [P([-H - 0.35, -5, EAVES - 0.4, H + 0.35, 5, top], (X, Y, Z) => Z < z(Y) && (Z > EAVES - 0.1 || Math.abs(Y) > 4.6), (X, Y, Z) => (Math.abs(Y) > 4.75 || Math.abs(X) > H + 0.1 ? 'chocV' : S > 2 && xs.some(q => Math.abs(X - q) < 0.13) ? 'roofD' : m), (X, Y) => (Math.abs(X) > H + 0.2 && Math.abs(Y) < 3 ? [Math.sign(X), 0, 0.6] : [0, Y * 0.172, 1])),
    ...(S > 2 ? both(s => [box(-H + 0.6, H - 0.6, ...side(s, 3.5, 3.75), z(3.6) - 0.1, z(3.6) + 0.2, 'roofD'), ...[-H + 3, -H / 3, H / 3, H - 3].map(x => box(x - 0.13, x + 0.13, ...side(s, 3.35, 3.9), z(3.6) - 0.1, z(3.6) + 0.25, 'castI'))]) : [])];
};
/** An oil lamp's top on a roof, and a torpedo ventilator. */
export const lampTop = (S, x, z, y = 0) => (S < 2 ? [cylZ(x, y, 0.7, z, z + 1.2, 'castI')] : [cylZ(x, y, 0.95, z - 0.3, z + 0.12, 'castI'), cylZ(x, y, 0.5, z, z + 0.8, 'soot'), turned(x, y, [[z + 0.75, 0.85], [z + 1, 0.85], [z + 1.3, 0.5], [z + 1.5, 0.2]], 'castI')]);
export const torpedo = (S, x, y, z) => (S < 2 ? [] : [cylX(y, z + 0.35, 0.36, x - 0.75, x + 0.75, 'roofD'), cylX(y, z + 0.35, 0.48, x - 0.2, x + 0.2, 'roofD')]);

/** What stands out from the sides at doors xs (width w): handle, grab rail, hinges; and the steps below, in one board or one a door. */
export const doorware = (S, xs, w, rail = xs) => (S < 3 ? [] : both(s => xs.flatMap(x => { const k = x + s * (w / 2 + 0.05), g = x + s * (w / 2 + 0.85); return [box(k - 0.4, k + 0.1, ...side(s, 4.6, 5), 6.4, 6.65, 'brass'), ...(rail.includes(x) ? pipe([[g, s * 4.65, 9.4], [g, s * 4.95, 9.2], [g, s * 4.95, 7.4], [g, s * 4.65, 7.2]], 0.13, 'brass') : []), ...[5.2, 6.4].map(z => box(x - s * (w / 2 + 0.3) - 0.13, x - s * (w / 2 + 0.3) + 0.13, ...side(s, 4.6, 4.85), z, z + 0.3, 'brass'))]; })));
export const footboard = (S, x0, x1, low = 0) => both(s => [box(x0, x1, ...side(s, 4.5, 5.35), 4.35, 4.65, 'soot'), ...(low ? [box(-low, low, ...side(s, 5, 5.7), 1.75, 2, (X, Y) => (S > 1 && Math.abs(Y) > 5.45 ? 'castI' : 'soot')), ...(S > 1 ? [0.4 - low, 0, low - 0.4].map(x => box(x - 0.13, x + 0.13, ...side(s, 5.3, 5.55), 1.9, 4.4, 'soot')) : [])] : [])]);

/** Fittings of an end at x, facing dir: steps up to the roof, handrails, lamp irons, the brake pipe. */
export const endware = (S, x, dir) => (S < 2 ? [] : [...[6, 7.8, 9.6, 11.4, 13.2].map(z => box(Math.min(x, x + dir * 0.55), Math.max(x, x + dir * 0.55), 2.4, 3.4, z, z + 0.25, 'castI')), ...pipe([[x + dir * 0.35, 3.8, 6.5], [x + dir * 0.35, 3.8, 14.8]], 0.15, 'castI'), ...pipe([[x + dir * 0.3, -1.4, 4.8], [x + dir * 0.3, -1.4, 7.4], [x + dir * 0.7, -1.4, 7.6], [x + dir * 0.8, -1.5, 5]], 0.2, 'coal'), ...[-3, 0].map(y => box(Math.min(x, x + dir * 0.5), Math.max(x, x + dir * 0.5), y - 0.15, y + 0.15, 10.2, 10.8, 'castI'))]);
