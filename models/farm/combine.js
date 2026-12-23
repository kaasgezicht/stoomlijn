// The steam combine (PLAN §79), after the Californian harvesters of the 1880s (George Berry's drove itself, its boiler fired with the
// straw it threshed; Best and Holt built theirs on the same lines): a wide header with a reel in front, a canvas that carries the corn
// up, a timber threshing body with belts on its side, a boiler behind and a platform for the sacks. x forward, z from the ground.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { both, side, pipe, turned, bust, rivets, every, letters, textWidth } from '../locos/plates.js';
import { brighter } from '../locos/british.js';
import { roadWheel, pulley, reel, belt, hoop, asPrims } from './wheels.js';

export const DRIVE = { x: 0.5, r: 4.4 }, STACK = [-9.4, 18.2], HEAD = 12.6;
const REEL = { x: HEAD, z: 4.6, r: 2.7 };
export const combineGear = d => [
  ...roadWheel(DRIVE.x, DRIVE.r, d / DRIVE.r, 4, 6.2, { cleats: 20, n: 14, rim: 0.65, boss: 1 }), ...roadWheel(-10.4, 2.4, d / 2.4, 2.6, 3.9, { n: 8, rim: 0.45, boss: 0.6 }),
  ...reel(REEL.x, REEL.z, REEL.r, d / 3.4, -7.8, 7.8), ...[1].flatMap(s => [...pulley(-4.2, 10, 1.7, d * 1.2, 3.75, 4.25, { n: 4, paint: 'verm' }), ...pulley(3, 11, 1.05, d * 1.9, 3.75, 4.25, { n: 4, paint: 'verm', rim: 0.35 }), ...belt(-4.2, 10, 1.75, 3, 11, 1.1, 3.8, 4.2), ...pulley(-1, 7.6, 0.8, d * 2.4, 3.75, 4.2, { n: 3, paint: 'castI', rim: 0.3 })]),
];

const NAME = 'MERE WORKS', ink = letters(NAME), wide = textWidth(NAME);
export function combine(S = 4) {
  const f = S > 1, ff = S > 2, out = [], plank = (u, z, a = 'ochreV', b = 'ochre') => (f && every(z - 5, 1.25, ff ? 0.25 : 0.4) ? 'mahog' : (Math.floor((u + 40) / 5) * 3 + Math.floor((z - 5) / 1.25) * 5) % 7 === 1 ? a : b);
  out.push(...hoop(DRIVE.x, DRIVE.r, 4, 6.2), ...hoop(-10.4, 2.4, 2.6, 3.9));
  // the header: a low pan with a knife along its lip, dividers at both ends, the canvas up to the drum
  out.push(P([9.6, -8, 0.5, 13.4, 8, 3.2], (X, Y, Z) => Z < 1 || (X < 10 && Z < 3.2), (X, Y, Z) => (Z < 1 ? (X > 12.9 ? 'bright' : f && every(Y, 1.25) ? 'plankD' : 'plank') : 'claret')));
  if (ff) for (let y = -7.6; y < 8; y += 1) out.push(P([13.3, y - 0.25, 0.55, 14.5, y + 0.25, 0.95], (X, Y) => Math.abs(Y - y) < 0.25 * (14.5 - X) / 1.2 + 0.05, 'bright'));
  out.push(...both(s => [P([9.6, side(s, 7.8, 8.2)[0], 0.5, 16, side(s, 7.8, 8.2)[1], 4.4], (X, Y, Z) => Z < 4.4 - Math.max(0, X - 11.5) * 0.85, (X, Y, Z) => (f && Z > 4 - Math.max(0, X - 11.5) * 0.85 ? 'line' : 'claret')), ...pipe([[9.9, s * 8, 3], [REEL.x, s * 8.05, REEL.z]], f ? 0.25 : 0.4, 'mahog')]));
  const deck = X => 1.2 + (10 - X) * 1.05; out.push(P([4.6, -2.7, 0.8, 10.2, 2.7, 9], (X, Y, Z) => Z < deck(X) + (Math.abs(Y) > 2.4 ? 1.1 : 0) && Z > deck(X) - 0.6, (X, Y, Z) => (Math.abs(Y) > 2.4 ? 'claret' : every(X, 1.4, 0.4) ? 'plankD' : f && Math.abs(Y) < 1.8 && (Math.floor(X * 2) * 7 + Math.floor(Y * 2) * 5) % 4 ? 'straw' : 'creamV')));
  out.push(...both(s => pipe([[9.8, s * 3.4, 1.4], [3, s * 3.4, 5.4]], f ? 0.35 : 0.5, 'castI')));
  // the threshing body: framed boards, a sloping back for the straw, a hipped lid
  out.push(box(-6.4, 5, -3.5, 3.5, 5, 13, (X, Y, Z) => { const u = Math.abs(Y) > 3.3 ? X : Y, w = (Y > 0 ? X : -X) + 0.6 + wide / 2; if (f && Math.abs(Y) > 3.3 && Z > 10.6 && Z < 12.6 && Y < 0) return ff && ink(w, Z - 11) ? 'line' : 'claret'; return f && Math.abs(Y) > 3.3 && [-6.2, -2.4, 1.4, 4.8].some(b => Math.abs(X - b) < 0.3) ? 'claret' : Z > 12.6 || Z < 5.4 ? 'claret' : plank(u, Z); }));
  out.push(P([-6.8, -3.9, 13, 5.4, 3.9, 14.2], (X, Y, Z) => Math.abs(Y) < 3.9 - (Z - 13) * 1.3, (X, Y, Z) => (f && every(X, 2.4, 0.25) ? 'rivet' : 'castI')));
  out.push(box(-1.4, 1.4, 3.5, 3.72, 6.6, 9, (X, Y, Z) => (f && (Math.abs(X) > 1.15 || Z < 6.85 || Z > 8.75) ? 'line' : 'claret')));                       // a hatch
  if (f) out.push(cylY(-4.2, 10, 0.35, 3.4, 4.5, 'bright'), cylY(3, 11, 0.3, 3.4, 4.5, 'bright'));
  // the straw's way out at the side of the boiler, the frame under all
  out.push(P([-9.2, -3.4, 3.4, -6.2, -1, 9.4], (X, Y, Z) => Z < 9 + (X + 6.2) * 1.7 && Z > 6 + (X + 6.2) * 1.2, (X, Y, Z) => (Z > 8.2 + (X + 6.2) * 1.7 ? 'claret' : 'ochreV')), P([-9.6, -3, 2.4, -8.4, -1.4, 5.6], (X, Y, Z) => Math.abs(X + 9 + (Z - 4) * 0.25) < 0.5, 'straw'));
  out.push(...both(s => [box(-12.6, 5, ...side(s, 2.2, 2.9), 4.1, 5, 'claret')]), cylY(DRIVE.x, DRIVE.r, 0.5, -4.2, 4.2, 'castI'), cylY(-10.4, 2.4, 0.4, -2.8, 2.8, 'castI'), box(-11, -9.8, -0.6, 0.6, 2.4, 4.4, 'castI'), box(-12.6, -6.4, -2.9, 2.9, 4.5, 5, 'plankD'));
  // the boiler, upright with a domed top and a tall stack, its safety valve and gauge; the engine beside it
  out.push(cylZ(-9.4, 0.4, 2.3, 5, 12, (X, Y, Z) => (f && [6, 9, 11.7].some(b => Math.abs(Z - b) < (ff ? 0.18 : 0.3)) ? 'brass' : ff && rivets(Math.atan2(Y - 0.4, X + 9.4) * 2.3, Z - 5.5, 0.8) ? 'rivet' : 'soot')), P([-11.9, -2.1, 12, -6.9, 2.9, 13.6], (X, Y, Z) => Math.hypot(X + 9.4, Y - 0.4) < 2.4 - (Z - 12) * 1.05, 'castI', (X, Y) => [X + 9.4, Y - 0.4, 2]));
  out.push(turned(-9.4, 0.4, [[13, 1.1], [13.6, 0.8], [16.9, 0.75], [17.2, 1.15], [18.2, 1.05]], (X, Y, Z) => (Z > 16.9 ? 'copper' : 'soot'), 17.7)); if (f) out.push(turned(-8, -0.9, [[12.4, 0.35], [13.6, 0.3], [13.9, 0.45]], 'brass'), box(-9.9, -8.9, 2.5, 2.8, 5.4, 7, (X, Y, Z) => (Z < 6.7 && Math.abs(X + 9.4) < 0.35 ? 'fire' : 'castI')));
  // the platform with sacks on the near side, a man sewing them up; the driver high in front at his wheel
  out.push(box(-6, 4.6, -6.4, -3.5, 4.4, 4.9, (X) => (f && every(X, 1.2, 0.25) ? 'plankD' : 'plank'))); const sack = (x, y, z) => P([x - 0.95, y - 0.8, z, x + 0.95, y + 0.8, z + 2.5], (X, Y, Z) => ((X - x) / 0.95) ** 2 + ((Y - y) / 0.8) ** 2 < 1 - Math.max(0, (Z - z - 1.7) / 0.8) ** 2 * 0.75, ff ? (X, Y, Z) => (Math.abs(Z - z - 2) < 0.13 ? 'mahog' : 'blind') : 'blind', (X, Y) => [(X - x), (Y - y) * 1.3, 0.3]);
  // (they stand clear of the big wheel, which turns below)
  for (const [x, y] of [[-5, -5.6], [-5, -4.1], [-3.2, -4.3]]) out.push(sack(x, y, 4.9)); out.push(...bust(3.2, -4.6, 6.9, -1, { cap: 'choc', coat: 'creamV' }), box(2.7, 3.7, -5.4, -3.9, 4.9, 7, 'overall'));
  out.push(box(2.2, 6.6, -2.4, 2.4, 14, 14.4, 'plank'), ...bust(3.8, 0, 16.2, 1, { cap: 'choc', coat: 'claret' }), box(3.1, 4.5, -0.9, 0.9, 14.4, 16.4, 'choc')); if (f) out.push(...pipe([[6.2, 0, 14.4], [5.6, 0, 17]], 0.2, 'castI'), P([5, -1.1, 16.4, 6.2, 1.1, 18], (X, Y, Z) => { const q = Math.hypot(Y, Z - 17.2); return Math.abs(X - 5.6) < 0.2 && q < 0.95 && (q > 0.65 || Math.abs(Y) < 0.15); }, 'bright'), ...both(s => pipe([[2.3, s * 2.3, 14.4], [2.3, s * 2.3, 16.4], [6.4, s * 2.3, 16.4], [6.4, s * 2.3, 14.4]], 0.16, 'bright')));
  if (f) out.push(...pipe([[-7.4, 1.8, 11], [-6.4, 2.6, 14.6], [0, 2.6, 14.8]], 0.25, 'copper'));
  return out;
}
export const combineSmall = (ph = 0) => brighter([...combine(1), ...asPrims(combineGear(ph * 2 * Math.PI * 3.4 / 6))]);
