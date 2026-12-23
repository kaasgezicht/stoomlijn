// What moves at the ironworks (PLAN §25, §78): the conveyors to the stockpiles and their belts, the stockpiles, the skip on its incline,
// the fire in the throat, the iron that runs out. Site frame. S: pixels a unit.
import { P, box, cylX, hash } from '../../render/voxel.js';
import { bar, post } from '../wood/gantry.js';
import { heap } from '../sites/works/parts.js';
import { WORKS } from './layout.js';

const every = (v, n, w) => ((v % n) + n) % n < w, thin = (S, r) => Math.max(r, S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4), L = 21, Z0 = 1, Z1 = 19, zAt = y => Z0 + (Z1 - Z0) * -y / L, UP = [0, (Z1 - Z0) / L, 1];
/** The conveyor from the pit up to a stockpile (climbing towards -y), without its belt: lattice sides, trestles, rollers, a hood at the top. */
export function conveyor(S) {
  const out = [], w = S >= 4 ? 0.1 : S >= 2 ? 0.16 : 0.2, D = 2.6;
  for (const x of [-2.5, 2.5]) {
    out.push(P([x - 0.3, -L, Z0 - D - 1, x + 0.3, 0, Z1 + 2], (X, Y, Z) => { const v = Z - zAt(Y); if (Z < -0.5 || v > 0.7 || v < -D) return false; if (v > 0 || v < 0.5 - D) return true; const u = every(Y, 3, 3) && (((Y % 3) + 3) % 3) / 3, q = (v + D - 0.4) / (D - 0.4); return Math.abs(u - q) < w || Math.abs(1 - u - q) < w; }, 'paintG', () => [Math.sign(x), 0, 0]));
    for (const y of [-9, -19]) { const h = zAt(y) - D + 0.3; if (h > 2) out.push(post([x, y, h], [x * 1.5, y, 0], 0.55, 'timberL'), box(x * 1.5 - 1, x * 1.5 + 1, y - 1, y + 1, -1, 0.8, 'ashlar')); }
  }
  for (const y of [-9, -19]) { const h = zAt(y) - D; out.push(box(-3.4, 3.4, y - 0.35, y + 0.35, h * 0.5 - 0.35, h * 0.5 + 0.35, 'timberD')); if (h > 8) for (const s of [-1, 1]) out.push(bar([s * 3.6, y, 1], [-s * 3, y, h * 0.5], thin(S, 0.26), 'timberD'), bar([s * 3.1, y, h * 0.5], [-s * 2.6, y, h], thin(S, 0.26), 'timberD')); }
  out.push(cylX(0, Z0 + 0.2, 1.1, -2.9, 2.9, 'castI'), cylX(-L, Z1 - 0.2, 1.2, -2.9, 2.9, 'castI'), box(-3.4, 3.4, -L - 1.8, -L + 2.4, Z1 + 2, Z1 + 2.6, 'lead'), ...[-3, 3].map(x => box(x - 0.3, x + 0.3, -L - 1.6, -L + 2.2, Z1 - 1.6, Z1 + 2, (X, Y, Z) => (S >= 4 && every(Z, 1, 0.2) ? 'oxideD' : 'oxide'))), box(-3.2, 3.2, -L - 1.8, -L - 1.2, Z1 - 0.6, Z1 + 2, 'oxide'));
  return out;
}
/** Its belt with heaps of coal or ore; ph moves them on by one heap. */
export function belt(S, m, ph = 0) {
  const n = 5, lump = (X, v) => hash(Math.floor(X * 1.33) + 20, Math.floor((((v % 10) + 10) % 10) * 1.33));
  return [P([-2.1, -L, Z0, 2.1, 0, Z1 + 2.4], (X, Y, Z) => { const d = Z - zAt(Y), v = Y + ph * n; return d >= -0.2 && d < 0.3 + (1.05 + 0.35 * Math.sin(v / n * 2 * Math.PI)) * (1 - (X / 2.3) ** 2) * (0.7 + 0.6 * lump(X, ((v % n) + n) % n)); }, (X, Y, Z) => (Z - zAt(Y) < 0.45 ? 'soot' : m === 'ore' && lump(X + 3, (((Y + ph * n) % n) + n) % n) < 0.35 ? 'oreV' : m), (X, Y, Z) => (Z - zAt(Y) < 0.45 ? UP : [X * 0.3, UP[1], 1]))];
}

/** A stockpile; ph 0 (a scatter) .. 7/8 (full). */
export const pile = (S, m, ph = 0) => { const f = 0.15 + ph / 0.875 * 0.85; return [heap(S, 0, 0, 3 + 7.5 * Math.sqrt(f), 1 + 13 * f, m, m === 'ore' ? 'oreV' : m, 3)]; };

const K = WORKS.skip, A = Math.atan2(K.z1 - K.z0, K.x0 - K.x1), c = Math.cos(A), s = Math.sin(A);
/** The skip, leaning with its incline (which climbs towards -x): a riveted bucket on four wheels, its bail, a load. Origin: on the rails. */
export function skipCar(S, m) {
  const e = S >= 4 ? 0.3 : 0.55, own = (X, Z) => [-X * c + Z * s, X * s + Z * c];       // up the slope, away from it
  const inBox = (u, v) => v > 1.3 && v < 5.6 && u > -3.4 && u < 3.2 - (v - 1.3) * 0.25, dir = (u, v) => [-u * c + v * s, 0, u * s + v * c];
  return [P([-6, -2.6, -4, 8, 2.6, 8], (X, Y, Z) => { const [u, v] = own(X, Z), y = Math.abs(Y); if (v < 2 && v > 0 && y > 1.4 && y < 2) return Math.hypot(Math.abs(u) - 2, v - 1) < 1; if (y > 2.5) return false; if (inBox(u, v)) return true; return !!m && y < 2.2 && u > -2.6 && u < 2.4 && v >= 5.6 && v < 6.5 - 0.1 * u * u; }, (X, Y, Z) => {
    const [u, v] = own(X, Z), y = Math.abs(Y); if (v < 2 && y > 1.3 && !inBox(u, v)) return Math.hypot(Math.abs(u) - 2, v - 1) < 0.35 ? 'brass' : 'castI'; if (v >= 5.6) return m; if (v > 5.6 - e || (S >= 2 && (Math.abs(u + 0.2) < 0.25 || u < -3.4 + 0.4 || u > 2.7 - (v - 1.3) * 0.25))) return v > 5.6 - e ? (y > 2.5 - e || u < -3.4 + e || u > 2.1 - e ? 'steelg' : m || null) : 'oxideD';
    if (v > 2.6 && y < 2.5 - e && u > -3.4 + e) return m || (v > 3.4 ? null : 'soot'); return S >= 4 && every(u, 1, 0.25) && v > 4.7 && v < 5 ? 'oxideD' : 'oxide'; }, (X, Y, Z) => { const [u, v] = own(X, Z); if (v > 5.4) return dir(0, 1); if (Math.abs(Y) > 2.3) return [0, Math.sign(Y), 0]; return dir(u > 0 ? 1 : -1, 0); }),
  bar([-3.2 * c + 3 * s, 0, 3.2 * s + 3 * c], [-6 * c + 1.8 * s, 0, 6 * s + 1.8 * c], S >= 4 ? 0.2 : 0.35, 'castI')];
}

/** Flames at the furnace's throat: three tongues that lick up and lean; ph flickers. */
export const flame = (S, ph = 0) => [P([-4.2, -4.2, 0, 4.2, 4.2, 14], (X, Y, Z) => {
  const a = ph * 2 * Math.PI; return [[0, 0, 3.1, 11.5, 0], [-1.7, 1.2, 1.9, 7.6, 2.1], [1.8, -0.8, 1.8, 8.6, 4.2]].some(([x, y, r, h, o]) => { const top = h * (1 + 0.16 * Math.sin(a + o)), q = Z / top; if (q > 1) return false; const dx = q * 1.5 * Math.sin(a + o + q * 2.4), dy = q * 1.1 * Math.cos(a + o + q * 2.1); return Math.hypot(X - x - dx, Y - y - dy) < r * (1 - q) ** 0.75 * (0.82 + 0.18 * Math.sin(q * 9 - a)); });
}, 'fire', (X, Y, Z) => [X, Y, 1.5 - Z * 0.12])];

/** Molten iron from the taphole (at y = 0) along its channel of sand and stone to the casting house (towards -x). */
export const tapping = (S, ph = 0) => [P([-15, -0.9, 0, 1, 0.9, 1.3], (X, Y, Z) => Z < 1 + 0.18 * Math.sin(X * 1.1 + ph * 2 * Math.PI), 'fire', (X) => [0.5 * Math.cos(X * 1.1 + ph * 2 * Math.PI), 0, 1]), ...[-1, 1].map(d => box(-15, 1, d * 1.35 - 0.45, d * 1.35 + 0.45, -0.4, 1.5, X => (S >= 4 && every(X, 2, 0.25) ? 'ashlarD' : 'ashlar')))];
