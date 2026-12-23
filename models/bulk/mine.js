// What moves at the mines (PLAN §25, §78): the winding wheel, the cage, the tubs. Site frame, z = 0 what they stand on. S: pixels a unit.
import { P, box, cylX, cylZ, hash } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { MINE, TUB_Z } from './layout.js';

const every = (v, n, w) => ((v % n) + n) % n < w, thin = (S, r) => Math.max(r, S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4);
/** A winding wheel in the x-z plane, centre at the origin: a grooved rim, six pairs of thin spokes, a boss. ph turns it one spoke (60 degrees). */
export function windingWheel(S, ph = 0) {
  const r = 5.6, ro = ph * Math.PI / 3, w = S >= 4 ? 0.16 : S >= 2 ? 0.26 : 0.42, rim = S >= 4 ? 0.7 : 0.9;
  return [P([-r, -0.7, -r, r, 0.7, r], (X, Y, Z) => { const d = Math.hypot(X, Z); if (d > r || (d > r - 0.35 && Math.abs(Y) < 0.3 && S >= 4)) return false; if (d > r - rim) return true; if (d < 1.2) return true; if (Math.abs(Y) > (S >= 4 ? 0.3 : 0.5)) return false; const a = Math.atan2(Z, X) + ro, q = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return Math.abs(Math.sin(q) * d) < w + (r - d) * 0.03; },
    (X, Y, Z) => { const d = Math.hypot(X, Z); return d > r - rim ? (d > r - rim + 0.3 ? 'castI' : 'steelg') : d < 1.2 ? 'castI' : 'verm'; }, (X, Y, Z) => (Math.hypot(X, Z) > r - 0.3 ? [X, 0, Z] : [0, 1, 0])), cylY(0, 0, 0.5, -1.7, 1.7, 'brass'), box(-0.9, 0.9, -1.6, -0.9, -1.2, 0.3, 'castI'), box(-0.9, 0.9, 0.9, 1.6, -1.2, 0.3, 'castI')];
}

/** The cage: a frame of angle iron with a bonnet, bars at its back, rails on its floor, chains to the rope. */
export function cage(S) {
  const t = thin(S, 0.25), out = [box(-3, 3, -2.6, 2.6, 0, 0.7, (X, Y, Z) => (Z > 0.4 && S >= 2 && every(X, 1, 0.3) ? 'soot' : 'castI')), P([-3.3, -2.9, 7.2, 3.3, 2.9, 9], (X, Y, Z) => { const top = 8.6 - Math.abs(Y) * 0.35; return Z < top && Z > top - 0.7; }, 'steelg', (X, Y) => [0, Math.sign(Y) * 0.35, 1])];
  for (const x of [-2.7, 2.7]) for (const y of [-2.3, 2.3]) out.push(box(x - t, x + t, y - t, y + t, 0, 8, 'steelg'));
  for (const s of [-1, 1]) { out.push(box(-2.7, 2.7, s * 2.3 - t, s * 2.3 + t, 3.6 - t, 3.6 + t, 'steelg')); if (S >= 2) for (const x of [-1.4, 0, 1.4]) out.push(box(x - t / 2, x + t / 2, s * 2.3 - t / 2, s * 2.3 + t / 2, 0.6, s < 0 ? 7.6 : 3.6, 'castI')); out.push(box(s * 3 - 0.3, s * 3 + 0.3, -0.5, 0.5, 6, 8.4, 'brass')); }
  if (S >= 2) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const f = (i + 0.5) / 6; out.push(box(s * 1.8 * (1 - f) - 0.16, s * 1.8 * (1 - f) + 0.16, -0.16, 0.16, 8.3 + f * 2.2, 8.3 + (f + 0.17) * 2.2, i & 1 ? 'castI' : 'steelg')); }
  return out;
}

const incline = Math.atan2(TUB_Z - MINE.ironmine.rise, MINE.ironmine.bunker.x0 - MINE.ironmine.shaft.x);      // of the iron mine's trestle
export const TIPS = 8;
/** A tub's angle at step i of TIPS: 0 level, 1 up the incline, 2 to 7 tipping over its front (+x). */
const turnOf = i => (i < 1 ? 0 : i < 2 ? -incline : (i - 1) / 6 * 1.1);
/** A mine tub: boards bound with iron on four spoked wheels, a hook at both ends; load 'coal', 'ore' or null. */
export function tub(S, load, ph = 0) {
  const i = Math.floor(ph * TIPS + 1e-6), turn = turnOf(i), c = Math.cos(turn), s = Math.sin(turn), px = turn > 0 ? 3 : 0, e = S >= 4 ? 0.3 : S >= 2 ? 0.45 : 0.6;
  const inside = (X, Z) => [px + (X - px) * c - Z * s, (X - px) * s + Z * c], wide = z => 3.3 + (z - 1.7) * 0.22, top = 5.4, lump = (a, b) => hash(Math.floor(a * 1.33) + 9, Math.floor(b * 1.33) + 5), up = v => (Math.abs(v) < 1e-6 ? 0 : v);
  const back = (x, z) => [x * c + z * s, z * c - x * s];        // a direction of its own frame in ours
  return [P([-8, -3, -8, 9, 3, 9], (X, Y, Z) => {
    const [x, z] = inside(X, Z), w = wide(z), y = Math.abs(Y); if (z < 1.9 && z > 0 && y > 1.5 && y < 2) return Math.hypot(Math.abs(x) - 2, z - 1) < 1;
    if (z >= 1.2 && z < 1.8) return Math.abs(x) < 4.2 && y < 1.2; if (z < 1.7 || y > 2.8 || Math.abs(x) > w + 0.2) return false; if (z > top) return !!load && turn <= 0.3 && Math.abs(x) < w - e && y < 2.6 - e && z - top < 0.9 * (1 - (x / w) ** 2) * (1 - (Y / 3) ** 2) + (lump(x, Y) - 0.4) * 0.7;
    const strap = S >= 2 && (Math.abs(Math.abs(x) - 2) < 0.3 || z > top - 0.5); return y < 2.55 + (strap ? 0.2 : 0) && Math.abs(x) < w + (strap ? 0.2 : 0);
  }, (X, Y, Z) => {
    const [x, z] = inside(X, Z), w = wide(z), y = Math.abs(Y); if (z < 1.9 && y > 1.4) return Math.hypot(Math.abs(x) - 2, z - 1) < 0.35 ? 'brass' : 'castI'; if (z < 1.8) return 'castI'; if (z > top) return load;
    if (z > 2.4 && Math.abs(x) < w - e && y < 2.55 - e) return load && turn < 0.75 ? (lump(x, Y) < 0.3 && load === 'ore' ? 'oreV' : load) : z > 3 ? null : 'soot';
    if (z > top - 0.5 || (S >= 2 && Math.abs(Math.abs(x) - 2) < 0.3 && y > 2.3)) return 'castI'; return S >= 2 && every(z - 0.1, 1.2, S >= 4 ? 0.2 : 0.35) ? 'oxideD' : 'oxide';
  }, (X, Y, Z) => { const [x, z] = inside(X, Z), w = wide(z), y = Math.abs(Y); if (z > top - 0.15) { const [a, b] = back(0, 1); return [a, 0, b]; } if (w - Math.abs(x) < 2.55 - y) { const [a, b] = back(Math.sign(x), -0.2); return [up(a), 0, up(b)]; } return [0, Math.sign(Y), 0]; })];
}
