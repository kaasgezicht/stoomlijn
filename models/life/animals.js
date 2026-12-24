// Sheep, rabbits and ducks in the detailed style (PLAN §89), for 2x and 4x, as large as their 1x pixel art (models/scenery/animals.js).
// They face +x, z = 0 is the ground (for a duck the water).
import { P, box, sph } from '../../render/voxel.js';
import { pipe } from '../locos/plates.js';

/** A round lump (half lengths a, b, c), turned up by `up` radians about its middle. */
export function egg(x, y, z, a, b, c, m, up = 0, lumps = 0) {
  const R = Math.max(a, b, c) + lumps, cs = Math.cos(up), sn = Math.sin(up), turn = (X, Y, Z) => { const u = X - x, w = Z - z; return [u * cs + w * sn, Y - y, -u * sn + w * cs]; };
  // wool: locks in rows that lie over each other like tiles, each standing out at its lower edge
  const lock = (u, v, w) => { const row = (Math.atan2(w / c, Math.abs(v) / b) + 2) * 2.6, i = Math.floor(row), k = u * 0.85 + (i & 1) / 2; return [row - i, Math.abs(k - Math.floor(k) - 0.5) * 2]; };
  const curl = (u, v, w) => { if (!lumps) return 0; const [f, s] = lock(u, v, w); return lumps * (1 - f) * (1 - s * s) * 1.5; };
  return P([x - R, y - R, z - R, x + R, y + R, z + R], (X, Y, Z) => { const [u, v, w] = turn(X, Y, Z), l = Math.hypot(u, v, w) || 1; return (Math.abs(u / a) ** 2.5 + Math.hypot(v / b, w / c) ** 2.5) ** 0.4 < 1 + curl(u, v, w) / l; }, (X, Y, Z) => { if (!lumps) return typeof m === 'function' ? m(X, Y, Z) : m; const [f, s] = lock(...turn(X, Y, Z)); return f > 0.62 - s * 0.35 && f < 1.02 - s * 0.3 ? `${m}D` : m; },
    (X, Y, Z) => { const [u, v, w] = turn(X, Y, Z), n = [u / a / a, v / b / b, w / c / c], nx = n[0], nz = n[2]; return [nx * cs - nz * sn, n[1], nx * sn + nz * cs]; });
}

export const SHEEP = ['stand', 'walk0', 'walk1', 'graze'];
export function sheep(S, pose = 'stand') {
  const walk = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0, low = pose === 'graze', out = [], lumps = S > 1 ? 0.22 : 0, leg = S > 2 ? 0.36 : 0.42;
  for (const [x, y, s] of [[2.2, 1, 1], [2.2, -1, -1], [-2.6, 1, -1], [-2.6, -1, 1]]) out.push(...pipe([[x, y, 3], [x + s * walk * 0.55, y, 1.5], [x + s * walk, y, 0.3]], leg, 'sheepK'), box(x + s * walk - 0.4, x + s * walk + 0.55, y - 0.4, y + 0.4, 0, 0.4, 'hatBand'));
  out.push(egg(-0.3, 0, 4.7, 4.1, 2.35, 2.45, 'wool', 0, lumps), egg(-3.9, 0, 4.6, 0.75, 0.6, 1, 'wool', 0, lumps * 0.6));
  const [hx, hz, up] = low ? [5.2, 1.7, -0.95] : [5, 6.7, -0.45], neck = low ? [[2.6, 0, 5], [4.4, 0, 3]] : [[2.4, 0, 5.4], [4.2, 0, 6.6]];
  out.push(...pipe(neck, 1.25, 'wool'), egg(hx, 0, hz, 1.6, 0.85, 0.95, 'sheepK', up), egg(hx - 0.8, 0, hz + 0.85, 0.85, 0.85, 0.6, 'wool'));      // the head with its topknot
  for (const y of [-1, 1]) { out.push(egg(hx - 0.7, y * 1.25, hz + 0.35, 0.35, 0.7, 0.3, 'sheepK')); if (S > 2) out.push(box(hx + 0.1, hx + 0.5, Math.min(y * 0.95, y * 0.65), Math.max(y * 0.95, y * 0.65), hz + 0.2, hz + 0.55, 'linen')); }
  return out;
}

export const RABBIT = ['sit', 'hop'];
export function rabbit(S, pose = 'sit') {
  const hop = pose === 'hop', out = [], ear = hop ? [-1.1, 1] : [-0.35, 1.9], hx = hop ? 2.6 : 2.1, hz = hop ? 3.5 : 3.9;
  out.push(hop ? egg(-0.4, 0, 2.6, 2.8, 1.35, 1.45, 'rabbit', 0.12) : egg(-0.7, 0, 2.1, 2.3, 1.5, 1.8, 'rabbit', 0.3), egg(hop ? 0.4 : 0.9, 0, hop ? 2.1 : 1.8, 1.3, 1.05, 1.25, 'rabbitL'), sph(hop ? -3.2 : -2.9, 0, hop ? 3 : 1.9, 0.75, 'linen'));
  out.push(egg(hx, 0, hz, 1.3, 0.95, 1, 'rabbit', -0.2), sph(hx + 0.75, 0, hz - 0.25, 0.6, 'rabbitL'));
  for (const y of [-1, 1]) {
    out.push(...pipe([[hx - 0.4, y * 0.4, hz + 0.6], [hx - 0.4 + ear[0], y * 0.75, hz + 0.6 + ear[1]]], 0.42, 'rabbit')); if (S > 2) out.push(...pipe([[hx - 0.1, y * 0.5, hz + 0.8], [hx - 0.15 + ear[0] * 0.9, y * 0.82, hz + 0.4 + ear[1]]], 0.2, 'rabbitE'), box(hx + 0.4, hx + 0.8, y > 0 ? 0.6 : -0.95, y > 0 ? 0.95 : -0.6, hz, hz + 0.4, 'hatBand'));
    out.push(...(hop ? [...pipe([[-1.7, y * 0.9, 2], [-3.4, y * 0.9, 0.9]], 0.5, 'rabbit'), ...pipe([[1.6, y * 0.6, 1.8], [3, y * 0.6, 0.8]], 0.38, 'rabbit')] : [egg(-0.9, y * 1.2, 1.2, 1.35, 0.6, 1.1, 'rabbit'), egg(0, y * 1.25, 0.35, 1.25, 0.45, 0.4, 'rabbitL'), ...pipe([[1.3, y * 0.5, 1.6], [1.7, y * 0.5, 0.3]], 0.36, 'rabbit')]));
  }
  return out;
}

const LEG = 2;                                 // how high a duck stands on its feet
export const DUCK = ['swim', 'dip', 'stand', 'walk0', 'walk1'];
export function duck(S, pose = 'swim') {
  if (pose !== 'swim' && pose !== 'dip') {            // on the ice: the same bird, standing on its feet
    const walk = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0, legs = [-1, 1].flatMap(y => [...pipe([[-0.2, y * 0.7, 2], [-0.1 + walk * y * 0.7, y * 0.7, 0.3]], S > 2 ? 0.2 : 0.28, 'bill'), box(-0.3 + walk * y * 0.7, 0.9 + walk * y * 0.7, y * 0.7 - 0.45, y * 0.7 + 0.45, 0, 0.25, 'bill')]);
    return [...legs, ...duck(S).map(p => ({ ...p, b: p.b.map((v, i) => (i % 3 === 2 ? v + LEG : v)), f: p.f && ((X, Y, Z) => p.f(X, Y, Z - LEG)), m: typeof p.m === 'function' ? (X, Y, Z, ...r) => p.m(X, Y, Z - LEG, ...r) : p.m, n: p.n && ((X, Y, Z, ...r) => p.n(X, Y, Z - LEG, ...r)) }))];
  }
  const out = [], tail = P([-3.4, -0.9, 1.3, -1.5, 0.9, 3], (X, Y, Z) => Z > 1.3 + (-1.5 - X) * 0.55 && Z < 2.2 + (-1.5 - X) * 0.38 && Math.abs(Y) < 0.9 - (-1.5 - X) * 0.25, 'down'); out.push(tail);
  out.push(egg(-0.3, 0, 0.9, 2.45, 1.65, 1.5, (X, Y, Z) => (Z < 0.25 ? 'downD' : 'down')));
  for (const y of [-1, 1]) out.push(egg(-0.7, y * 1.15, 1.45, 1.75, 0.65, 0.85, (X, Y, Z) => (S > 2 && Math.abs((X * 1.1 + Z) % 1) < 0.24 && X < -0.6 ? 'downD' : 'down'), -0.08));
  const [hx, hz, bend] = pose === 'dip' ? [2.7, 1.9, 0.15] : [1.75, 4, 0]; out.push(...pipe([[1.2, 0, 1.6], [1.5 + bend * 3, 0, (1.6 + hz) / 2 + 0.2], [hx - 0.1, 0, hz - 0.3]], 0.75, 'down'), egg(hx, 0, hz, 1.05, 0.88, 0.92, 'down'));
  out.push(P([hx + 0.7, -0.5, hz - 0.45, hx + 1.95, 0.5, hz + 0.1], (X, Y, Z) => Z < hz + 0.1 - (X - hx - 0.7) * 0.2, 'bill')); if (S > 2) for (const y of [-1, 1]) out.push(box(hx + 0.3, hx + 0.65, y > 0 ? 0.6 : -0.9, y > 0 ? 0.9 : -0.6, hz + 0.05, hz + 0.4, 'hatBand'));
  return out;
}
