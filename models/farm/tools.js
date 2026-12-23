// What the farm's engine pulls (PLAN §79): a gang plough, a seed drill, a mower and the hay waggon with its loader, all after makes of 1870-1890
// (Ransomes' blue ploughs, Smyth's drills, the hay loader that American farms had from the 1870s). x forward; the drawbar reaches to x = 6.
import { P, box, cylX } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { both, side, pipe, bust, every } from '../locos/plates.js';
import { brighter } from '../locos/british.js';
import { roadWheel, hoop, asPrims } from './wheels.js';

/** A farmhand with a straw hat against the sun: a wide brim and a band. */
const hatted = (S, x, y, z, dir, coat) => { const [body, ...more] = [bust(x, y, z, dir, { cap: 'straw', coat })]; const top = Math.max(...body.map(p => p.b ? p.b[5] : -1e9)), t = top > -1e8 ? top : z + 3; return [...body, ...more, P([x - 2, y - 2, t - 1.35, x + 2, y + 2, t - 0.85], (X, Y) => Math.hypot(X - x, Y - y) < (S > 1 ? 1.75 : 1.5), 'straw'), ...(S > 2 ? [P([x - 1.4, y - 1.4, t - 0.85, x + 1.4, y + 1.4, t - 0.5], (X, Y) => Math.hypot(X - x, Y - y) < 1.25, 'claret')] : [])]; };
const sitting = (S, x, y, z, coat, cap = 'choc') => [...(cap === 'straw' ? hatted(S, x, y, z + 0.6, -1, coat) : bust(x, y, z + 0.6, -1, { cap, coat })), box(x - 0.6, x + 0.6, y - 0.8, y + 0.8, z, z + 0.7, 'overall'), ...(S > 1 ? pipe([[x + 0.4, y - 0.5, z + 0.4], [x + 1.6, y - 0.6, z + 0.2], [x + 1.8, y - 0.6, z - 1.8]], 0.4, 'overall') : [])];

/** Five furrows, share behind share along a slanting beam. */
const SHARES = Array.from({ length: 5 }, (_, i) => [2.6 - i * 2.1, -4.4 + i * 2.2]);
export const ploughGear = d => [...roadWheel(2.6, 2.1, d / 2.1, 5.1, 6, { n: 8, paint: 'verm', rim: 0.4, boss: 0.6 }), ...roadWheel(-7.4, 1.4, d / 1.4, 3.6, 4.4, { n: 6, paint: 'verm', rim: 0.35, boss: 0.45 })];
export function plough(S = 4) {
  const f = S > 1, out = [...hoop(2.6, 2.1, 5.1, 6), ...hoop(-7.4, 1.4, 3.6, 4.4)], beam = (a, b, r = 0.35) => pipe([a, b], f ? r + 0.04 : 0.36, 'garter');
  out.push(...beam([4.2, -5, 3.6], [-7.6, 5, 3.6], 0.45), ...beam([4.4, -2.4, 3.6], [-6, 6, 3.6], 0.35), ...beam([2.6, -5, 3.5], [2.6, 5, 3.5]), ...beam([-7.4, -4, 3.3], [-7.4, 4.4, 3.3]), ...beam([5.8, 0, 3.2], [2.6, -4.6, 3.5]), ...beam([5.8, 0, 3.2], [2.6, 4.6, 3.5]), cylY(2.6, 2.1, 0.3, -5.4, 5.4, 'castI'));
  for (const [x, y] of SHARES) {
    out.push(...pipe([[x + 0.6, y, 3.6], [x + 0.2, y, 1.4]], f ? 0.34 : 0.36, 'garter'));
    out.push(P([x - 2, y - 0.4, -0.3, x + 1.5, y + 1.7, 2.1], (X, Y, Z) => { const u = (x + 1.5 - X) / 3.5, c = y - 0.2 + u * 1.3 + (Z / 2) ** 2 * 0.5; return Y > c - 0.3 && Y < c + 0.25 && Z < 0.7 + u * 2.2; }, (X, Y, Z) => (Z < 0.35 ? 'steel' : 'bright'), () => [0.3, 0.75, 0.5]));      // the mouldboard, polished by the soil
    if (S > 2) out.push(P([x + 1.4, y - 0.12, -0.3, x + 2.9, y + 0.12, 2.6], (X, Y, Z) => Math.hypot(X - x - 2.1, Z - 0.6) < 0.7 || Math.abs(X - x - 2.1) < 0.15, 'bright'));      // coulter
  }
  out.push(box(-2.6, -0.6, -1, 1, 4.1, 4.5, 'castI'), ...sitting(S, -1.6, 0, 4.5, 'claret'));
  if (f) out.push(...both(s => [...pipe([[2.6, s * 4.7, 3.6], [2.6, s * 4.7, 6.3]], 0.28, 'bright'), P([0.9, s * 4.7 - 1.7, 6.2, 4.3, s * 4.7 + 1.7, 6.6], (X, Y) => { const q = Math.hypot(X - 2.6, Y - s * 4.7); return q < 1.65 && (q > 1.2 || q < 0.45 || Math.abs(X - 2.6) < 0.25 || Math.abs(Y - s * 4.7) < 0.25); }, 'verm')]));      // the screws that set how deep it goes
  if (f) out.push(box(-4.4, 1.9, -1.5, 1.5, 3.8, 4.15, (X, Y) => (every(Y + 1.5, 1, 0.25) ? 'plankD' : 'plank')));      // his footboard
  if (f) out.push(box(-6.6, -4.6, 1.7, 4.1, 3.9, 5.2, (X, Y, Z) => (Math.abs(Z - 4.9) < 0.14 ? 'castI' : Math.abs(Y - 2.9) < 0.25 && Z > 4.5 ? 'brass' : 'plank')));      // a box with spare shares and spanners
  if (f) out.push(...pipe([[0.2, 1.6, 3.8], [-0.4, 1.6, 7]], 0.26, 'bright'), ...pipe([[0.8, -1.6, 3.8], [0.4, -1.6, 6.6]], 0.26, 'bright'));
  return out;
}

export const drillGear = d => roadWheel(0, 2.9, d / 2.9, 7, 7.9, { n: 10, paint: 'verm', rim: 0.45, boss: 0.7 });
export function drill(S = 4) {
  const f = S > 1, ff = S > 2, out = hoop(0, 2.9, 7, 7.9);
  // the seed box on its frame, its lid ajar with corn in it, the coulters with their tubes, a chain harrow behind, the drillman's board
  out.push(P([-1.7, -6.6, 4, 1.7, 6.6, 7], (X, Y, Z) => Math.abs(X) < 0.9 + (Z - 4) * 0.27, (X, Y, Z) => (Z > 6.6 && Math.abs(X) < 1.3 && Math.abs(Y) < 6.3 ? (f && Math.abs(Y) < 5.9 ? 'straw' : 'gnr') : f && (Math.abs(Z - 6.75) < 0.25 || Math.abs(Z - 4.3) < 0.2 || Math.abs(Math.abs(Y) - 6.4) < 0.2) ? 'line' : 'gnr')));
  if (f) out.push(P([-3.6, -6.6, 6.9, -1.4, 6.6, 8.9], (X, Y, Z) => Math.abs((X + 1.5) + (Z - 6.9) * 0.95) < 0.2, 'gnr'));
  out.push(cylY(0, 2.9, 0.35, -7.3, 7.3, 'castI'), box(-2.6, 2, -6.8, 6.8, 3.5, 4, 'verm')); const n = ff ? 1.65 : f ? 2.2 : 3.3; for (let y = -5.8; y < 6.2; y += n) out.push(...pipe([[-0.2, y, 4], [-2.4, y, 1.6], [-2.9, y, -0.1]], ff ? 0.27 : 0.4, 'castI'), ...(f ? [P([-3.4, y - 0.18, -0.3, -1.8, y + 0.18, 1.3], (X, Y, Z) => Math.hypot(X + 2.6, Z - 0.5) < 0.8, 'bright')] : []));
  out.push(...both(s => pipe([[1.4, s * 3.4, 3.7], [6.4, 0, 3.2]], f ? 0.38 : 0.5, 'verm')), box(-6.2, -4, -6, 6, 2, 2.4, (X, Y) => (f && every(Y, 1.5, 0.25) ? 'plankD' : 'plank')), ...both(s => pipe([[-1.6, s * 5, 3.7], [-5, s * 5, 2.3]], 0.35, 'verm')));
  out.push(box(-5.6, -4.6, 1.5, 2.9, 2.4, 5, 'overall'), ...hatted(S, -5.1, 2.2, 5, -1, 'creamV')); if (f) for (const [x, y] of [[-5.2, -4.4], [-5, -2.8]]) out.push(P([x - 0.8, y - 0.7, 2.4, x + 0.8, y + 0.7, 4.6], (X, Y, Z) => Math.hypot(X - x, Y - y) < 0.8 - Math.max(0, Z - 4) * 0.6, 'blind'));
  return out;
}

export const mowerGear = d => roadWheel(1, 2.6, d / 2.6, 3.4, 4.4, { n: 8, paint: 'verm', cleats: 14, rim: 0.5, boss: 0.7 });
export function mower(S = 4) {
  const f = S > 1, ff = S > 2, out = hoop(1, 2.6, 3.4, 4.4);
  out.push(cylY(1, 2.6, 0.35, -3.6, 3.6, 'castI'), box(-0.6, 2.4, -1.4, 1.4, 2.2, 3.8, (X, Y, Z) => (f && Z > 3.3 && Z < 3.7 && (Math.abs(X - 0.9) > 1.3 || Math.abs(Y) > 1.2) && Math.abs(Z - 3.5) < 0.12 ? 'line' : f && Z > 3.6 && Math.hypot(X - 0.9, Y) < 0.7 ? 'castI' : 'verm')), ...pipe([[1.6, 0, 3.2], [6.4, 0, 3.2]], f ? 0.42 : 0.55, 'mahog'), cylX(0, 3, 0.9, -1.8, -0.4, 'castI'));
  for (const s of [1, -1]) out.push(...pipe([[-0.4, s * 1.2, 2.6], [-2.4, s * 2.4, 0.9]], f ? 0.3 : 0.45, 'verm'));
  out.push(box(-3.2, -2.2, -5.6, 5.6, 0.3, 0.85, (X, Y) => (ff && every(Y, 1) ? 'castI' : 'bright'))); for (let y = -5.5; y <= 5.5; y += ff ? 1 : 1.6) out.push(P([-2.3, y - 0.35, 0.3, -0.9, y + 0.35, 0.75], (X, Y) => Math.abs(Y - y) < 0.4 * (-0.9 - X) / 1.4 + 0.08, 'steel'));
  out.push(...both(s => [P([-6, side(s, 5.4, 5.8)[0], 0.2, -1, side(s, 5.4, 5.8)[1], 2.2], (X, Y, Z) => Z < 2.2 - Math.abs(X + 2.6) * 0.55, 'verm')]));                    // the swath boards
  // the slatted board the grass falls over, its brackets, a rail along its back
  if (f) out.push(P([-6.2, -5.4, 0.5, -3.2, 5.4, 1.9], (X, Y, Z) => Math.abs(Z - 0.8 - (-3.2 - X) * 0.22) < 0.2, (X, Y) => (every(Y + 0.4, 1.35, 0.25) ? 'plankD' : X < -5.8 ? 'verm' : 'ochreV')), ...both(s => pipe([[-0.4, s * 2.6, 2.6], [-5.4, s * 2.6, 1.5]], 0.28, 'verm')));
  out.push(...pipe([[-0.2, 0, 3.6], [-1.6, 0, 5.4]], 0.25, 'bright'), box(-2.4, -1.1, -0.8, 0.8, 5.2, 5.6, 'castI'), ...sitting(S, -1.8, 0, 5.6, 'garter', 'straw')); if (f) out.push(...pipe([[0.6, 1.7, 3.4], [-0.6, 1.8, 6.4]], 0.18, 'bright'), box(-0.4, 0.9, -2.6, -1.4, 3.4, 4.6, 'mahog'));
  return out;
}

const AXLES = [7, -3.6];
export const cartGear = d => [...roadWheel(AXLES[0], 2, d / 2, 3.2, 4, { n: 8, paint: 'verm', rim: 0.4, boss: 0.6 }), ...roadWheel(AXLES[1], 2.8, d / 2.8, 3.6, 4.4, { n: 10, paint: 'verm', rim: 0.45, boss: 0.7 }), ...roadWheel(-10.6, 2.2, d / 2.2, 4.6, 5.4, { n: 8, paint: 'verm', rim: 0.4, boss: 0.55 })];
/** The waggon and the loader hooked on behind; ph 0 .. 0.75: how full it is; hay: what is on it. */
export function cart(ph = 0, S = 4, hay = 'hay') {
  const f = S > 1, ff = S > 2, out = [...hoop(AXLES[0], 2, 3.2, 4), ...hoop(AXLES[1], 2.8, 3.6, 4.4), ...hoop(-10.6, 2.2, 4.6, 5.4)], n = Math.round(ph * 4), floor = X => 4.3 + ((X - 1.5) / 7) ** 2 * 0.8;
  // a bow waggon: yellow body with a sweep over the hind wheels, red carriage, raves standing out
  out.push(P([-6, -3.1, 3.9, 9.2, 3.1, 7.6], (X, Y, Z) => Z > floor(X) - 0.4 && (Z < floor(X) || (Z < floor(X) + 2 && (Math.abs(Y) > 2.8 || X < -5.6 || X > 8.8))), (X, Y, Z) => { const v = Z - floor(X); return Math.abs(Y) < 2.8 && X > -5.6 && X < 8.8 ? 'plankD' : f && (v > 1.75 || v < 0.25) ? 'claret' : f && every(X + 0.4, 1.9, ff ? 0.25 : 0.4) ? 'ochre' : 'ochreV'; }));
  out.push(...both(s => [P([-6.6, side(s, 3, 4)[0], 6, 9.8, side(s, 3, 4)[1], 8.4], (X, Y, Z) => Math.abs(Z - floor(X) - 2.3 - (Math.abs(Y) - 3) * 0.5) < 0.24, 'ochreV'), ...(f ? [-4.5, -1.5, 1.5, 4.5, 7.5].flatMap(x => pipe([[x, s * 3.1, floor(x) + 0.4], [x, s * 3.9, floor(x) + 2.6]], 0.17, 'claret')) : [])]));
  out.push(box(-5, 8, -0.4, 0.4, 3, 3.8, 'verm'), cylY(AXLES[0], 2, 0.35, -3.3, 3.3, 'castI'), cylY(AXLES[1], 2.8, 0.35, -3.7, 3.7, 'castI'), ...[AXLES[0], AXLES[1]].map(x => box(x - 0.6, x + 0.6, -2.6, 2.6, 2.9, 4, 'verm')), ...pipe([[7, 0, 2.6], [10.2, 0, 3.2]], f ? 0.35 : 0.5, 'verm'));
  // the load: rounded courses of hay, looser outside
  if (n > 0) { const top = 6.6 + n * 2.1, w = z => 3.2 + Math.min(1.5, (z - 6) * 0.45) - Math.max(0, z - top + 1.6) ** 2 * 0.55; out.push(P([-6.8, -5.2, 5, 9.9, 5.2, top + 0.6], (X, Y, Z) => { const q = w(Z) + 0.35 * Math.sin(X * 1.7 + Z) * Math.sin(Z * 2.1 + Y), e = 7.6 + Math.min(0.6, (Z - 6) * 0.2) - Math.max(0, Z - top + 1.4) ** 2 * 0.6 + 0.3 * Math.sin(Y * 1.9 + Z * 1.3); return Math.abs(Y) < q && Math.abs(X - 1.6) < e && Math.abs(Y) / q + Math.abs(X - 1.6) / e < 1.82; }, hay));
    out.push(box(3.4, 4.6, -0.8, 0.8, top - 0.4, top + 1.6, 'overall'), ...hatted(S, 4, 0, top + 1.5, 1, 'creamV')); if (f) out.push(...pipe([[5, 1.2, top + 0.4], [5.4, 1.4, top + 4.4]], 0.17, 'cut'));
  } else out.push(box(5, 6.2, -0.8, 0.8, 4.6, 6.8, 'overall'), ...hatted(S, 5.6, 0, 6.8, 1, 'creamV'));
  // the loader: a rake drum on two wheels and a slope of slats up to the load
  const up = X => 1.4 + (X + 11.8) * 1.62; out.push(P([-12.4, -3.2, 0.8, -5.8, 3.2, 12], (X, Y, Z) => Math.abs(Z - up(X)) < 0.55, (X, Y) => (Math.abs(Y) > 2.9 ? 'gnr' : every(Y, 1.2, f ? 0.45 : 0.7) ? (n > 0 && f && (Math.floor(X * 2) * 5 + Math.floor(Y * 2) * 3) % 3 === 0 ? hay : 'plankL') : f && every(X, 1.6, 0.4) ? 'plank' : n > 0 ? hay : 'plankD')));
  out.push(...both(s => pipe([[-10.6, s * 3.4, 2.2], [-7.6, s * 3.4, 7.6]], f ? 0.3 : 0.45, 'gnr')), cylY(-10.6, 2.2, 0.35, -4.7, 4.7, 'castI')); for (let y = -6.4; y <= 6.5; y += ff ? 0.8 : 1.6) out.push(...pipe([[-11.4, y, 2.2], [-13, y, 1.4], [-12.6, y, 0]], ff ? 0.18 : 0.3, 'bright')); out.push(...pipe([[-11.4, -6.6, 2.2], [-11.4, 6.6, 2.2]], 0.32, 'gnr'), ...pipe([[-6.6, 0, 3.4], [-10.6, 0, 2.4]], 0.32, 'gnr'));
  return out;
}

const small = (body, gear, k) => (ph = 0) => brighter([...body(1), ...asPrims(gear(ph * 2 * Math.PI * k))]);
export const ploughSmall = small(plough, ploughGear, 2.1 / 8), drillSmall = small(drill, drillGear, 0.29), mowerSmall = small(mower, mowerGear, 2.6 / 8), cartSmall = (hay, ph) => brighter([...cart(ph, 1, hay), ...asPrims(cartGear(0))]);
