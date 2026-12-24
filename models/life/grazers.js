// Cows, deer and hens in the detailed style (PLAN §95), for 2x and 4x, as large as their 1x pixel art (models/scenery/animals.js).
// They face +x, z = 0 is the ground.
import { P, box } from '../../render/voxel.js';
import { pipe } from '../locos/plates.js';
import { egg } from './animals.js';

/** Soft blotches, 0..1, over a flank. */
const blotch = (x, y, z, seed) => { const s = y < 0 ? 2.1 : 0; return 0.5 + 0.28 * Math.sin(x * 0.9 + seed + s) + 0.3 * Math.sin(x * 0.45 - z * 1.1 + seed * 2.3 + s * 1.7); };
const four = (S, list, w, m, foot) => list.flatMap(([x, y, top, dx]) => [...pipe([[x, y, top], [x + dx * 0.35, y, top * 0.52], [x + dx, y, 0.5]], w, m), box(x + dx - w - 0.05, x + dx + w + 0.15, y - w - 0.05, y + w + 0.05, 0, 0.7, foot)]);
const eyes = (S, x, y, z) => (S > 2 ? [-1, 1].map(s => box(x, x + 0.4, s > 0 ? y - 0.15 : -y - 0.1, s > 0 ? y + 0.1 : -y + 0.15, z, z + 0.35, 'cowK')) : []);

export const COW = ['stand', 'walk0', 'walk1', 'graze', 'lie'];
/** look 0: a red Shorthorn with white, 1: a black one with white. */
export function cow(S, pose = 'stand', look = 0) {
  const walk = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0, low = pose === 'graze', lie = pose === 'lie', z = lie ? -3.9 : 0, main = look ? 'cowK' : 'cowR', dark = look ? 'cowK' : 'cowRD';
  const hide = (X, Y, Z) => (Z - z < 4.5 ? (Math.abs(Y) < 1.4 ? 'cowW' : dark) : blotch(X, Y, Z - z, look ? 1.2 : 3.7) > (look ? 0.62 : 0.7) ? 'cowW' : main), w = S > 2 ? 0.52 : 0.6, out = [];
  if (lie) out.push(...pipe([[2.8, -1.7, 0.7], [5.2, -1.5, 0.45]], 0.6, main), ...pipe([[2.8, 1.7, 0.7], [4.4, 2.2, 0.45], [3, 2.4, 0.4]], 0.6, main), ...pipe([[-4, 2, 0.9], [-1.6, 2.7, 0.5]], 0.7, dark));
  else out.push(...four(S, [[3, 1.35, 5.2, walk * 1.2], [3, -1.35, 5.2, -walk * 1.2], [-3.8, 1.4, 5.4, -walk * 1.2], [-3.8, -1.4, 5.4, walk * 1.2]], w, (X, Y, Z) => (Z < 1.8 ? 'cowW' : dark), 'cowK'));
  out.push(egg(-0.4, 0, 6.9 + z, 5, 2.4, 2.65, hide), egg(-3.6, 0, 7.6 + z, 1.9, 2.1, 2, hide), egg(2.9, 0, 7.2 + z, 2.1, 1.95, 2.6, hide));       // barrel, hips, shoulders
  if (!lie) out.push(egg(-2.5, 0, 4.2, 1.35, 1, 1, 'cowP'));
  out.push(...pipe([[-5.3, 0, 8.8 + z], [-5.95, 0, 7 + z], [-5.9, 0, 4.4 + z * 0.6]], 0.28, main), egg(-5.9, 0, 4 + z * 0.7, 0.45, 0.4, 0.75, dark));
  const [hx, hz, up] = low ? [7, 1.8, -1] : [6.9, 9.7 + z, -0.42], from = low ? [4, 0, 6.8] : [4.1, 0, 8.2 + z], cs = Math.cos(up), sn = Math.sin(up), at = (u, v) => [hx + u * cs - v * sn, hz + u * sn + v * cs];
  out.push(...pipe([from, [(from[0] + hx) / 2 + (low ? 0.9 : 0.1), 0, (from[2] + hz) / 2 + (low ? 0.6 : 0.4)], [at(-0.9, 0)[0], 0, at(-0.9, 0)[1]]], 1.25, main));
  const [mx, mz] = at(1.75, -0.1); out.push(egg(hx, 0, hz, 1.9, 1.02, 1.12, (X, Y) => (Math.abs(Y) < 0.42 ? 'cowW' : main), up), egg(mx, 0, mz, 0.72, 0.78, 0.72, 'cowP', up));
  for (const y of [-1, 1]) { const [ex, ez] = at(-1.1, 0.6), [nx, nz] = at(-1, 1); out.push(egg(ex, y * 1.5, ez, 0.45, 0.85, 0.4, main), ...pipe([[nx, y * 0.6, nz], [nx + 0.1, y * 1.25, nz + 0.75], [nx + 0.4, y * 1.2, nz + 1.4]], S > 2 ? 0.22 : 0.3, 'horn')); }
  const [ox, oz] = at(0.1, 0.35); out.push(...eyes(S, ox, 0.98, oz)); return out;
}

export const DEER = ['stand', 'walk0', 'walk1', 'graze'];
export function deer(S, pose = 'stand', stag = false) {
  const walk = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0, low = pose === 'graze', thin = S > 2 ? 0.27 : 0.36, out = [], hide = (X, Y, Z) => (Z < 4.6 ? 'deerL' : S > 1 && !stag && Z > 6 && Math.abs((X * 0.8 + 9) % 1 - 0.5) < 0.16 && Math.abs((Z * 1.1 + X * 0.3) % 1 - 0.5) < 0.2 ? 'deerL' : 'deer');
  out.push(...four(S, [[2.2, 0.75, 4.8, walk], [2.2, -0.75, 4.8, -walk], [-2.7, 0.8, 5.2, -walk], [-2.7, -0.8, 5.2, walk]], thin, (X, Y, Z) => (Z < 2.4 ? 'deerD' : 'deer'), 'cowK'));
  out.push(egg(-0.2, 0, 6.1, 3.4, 1.35, 1.5, hide), egg(-2.4, 0, 6.3, 1.45, 1.3, 1.5, hide), egg(-3.75, 0, 6.5, 0.5, 0.45, 0.75, 'linen'));
  const [hx, hz, up] = low ? [5, 1.6, -1.05] : [4.5, 10.6, -0.3], cs = Math.cos(up), sn = Math.sin(up), at = (u, v) => [hx + u * cs - v * sn, hz + u * sn + v * cs], back = at(-0.6, -0.1);
  out.push(...pipe(low ? [[2.2, 0, 6.6], [4.1, 0, 5], [back[0], 0, back[1]]] : [[2.3, 0, 6.8], [3.4, 0, 8.8], [back[0], 0, back[1]]], stag ? 0.85 : 0.66, (X, Y, Z) => (stag && !low && X > 3 && Z < 9.4 ? 'deerD' : 'deer')));
  const nose = at(1.2, -0.12); out.push(egg(hx, 0, hz, 1.15, 0.62, 0.68, 'deer', up), egg(nose[0], 0, nose[1], 0.55, 0.38, 0.38, 'deerD', up));
  for (const y of [-1, 1]) {
    const e = at(-0.75, 0.55); out.push(...pipe([[e[0], y * 0.45, e[1]], [e[0] - 0.35, y * 1.35, e[1] + 0.7]], 0.32, 'deerL')); if (!stag) continue;
    const p = (u, v, w) => { const q = at(u, v); return [q[0], y * w, q[1]]; }, r = S > 2 ? 0.2 : 0.3;      // antlers: a beam with three points
    out.push(...pipe([p(-0.5, 0.6, 0.3), p(-1.5, 2, 1.3), p(-1.3, 3.6, 1.9), p(-0.5, 4.7, 1.7)], r, 'horn'), ...pipe([p(-0.7, 0.9, 0.5), p(0.5, 1.8, 0.75)], r * 0.9, 'horn'), ...pipe([p(-1.45, 2.4, 1.45), p(-0.2, 3.1, 1.6)], r * 0.9, 'horn'), ...pipe([p(-1.3, 3.5, 1.9), p(-2.2, 4.6, 2.1)], r * 0.9, 'horn'));
  }
  const o = at(0.05, 0.2); out.push(...eyes(S, o[0], 0.62, o[1])); return out;
}

export const HEN = ['stand', 'peck', 'walk0', 'walk1'];
export function hen(S, pose = 'stand', look = 0) {
  const walk = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0, peck = pose === 'peck', m = look ? 'henW' : 'henB', out = [];
  for (const y of [-1, 1]) out.push(...pipe([[0, y * 0.5, 1.5], [0.1 + walk * y * 0.5, y * 0.5, 0.2]], S > 2 ? 0.15 : 0.25, 'bill'), box(-0.1 + walk * y * 0.5, 0.7 + walk * y * 0.5, y * 0.5 - 0.25, y * 0.5 + 0.25, 0, 0.2, 'bill'));
  const wing = (X, Y, Z) => (S > 2 && Math.abs((X * 1.2 + Z) % 1) < 0.25 ? (look ? 'downD' : 'cowRD') : m);
  out.push(egg(0, 0, 2.2, 1.7, 1.1, 1.15, m, peck ? -0.35 : 0.1), P([-2.4, -0.4, 2.2, -1.1, 0.4, 4.1], (X, Y, Z) => Z > 2.2 + (-1.1 - X) * 0.6 && Z < 3 + (-1.1 - X) * 0.95, look ? 'henW' : 'cowRD')); for (const y of [-1, 1]) out.push(egg(-0.25, y * 0.85, 2.4, 1.15, 0.4, 0.65, wing, 0.1));
  const [hx, hz] = peck ? [2.1, 0.9] : [1.55, 4]; out.push(...pipe([[0.9, 0, 2.5], [hx - (peck ? 0.2 : 0.3), 0, hz - (peck ? -0.5 : 0.7)], [hx, 0, hz]], 0.55, m), egg(hx, 0, hz, 0.58, 0.5, 0.55, m));
  out.push(P([hx - 0.4, -0.15, hz + 0.3, hx + 0.45, 0.15, hz + 0.95], null, 'comb'), P([hx + 0.35, -0.15, hz - 0.65, hx + 0.65, 0.15, hz - 0.2], null, 'comb'), P([hx + 0.45, -0.22, hz - 0.2, hx + 1.1, 0.22, hz + 0.12], null, 'bill')); return out;
}
