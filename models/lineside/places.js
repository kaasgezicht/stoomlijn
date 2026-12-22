// A water tower and a coal stage beside the track (PLAN §47), one tile each. x along the track, y across:
// the track lies on the next tile at +y (its middle at y = 16), z from the ground, which is rail height.
// ph 0..5 of 6: at rest, swinging out (1, 2), out over the track (3), running (4, 5).
import { P, box, cylZ } from '../../render/voxel.js';
import { bar } from '../wood/gantry.js';

const frac = ph => Math.min(1, Math.round(ph * 6) / 3), running = ph => Math.max(0, Math.round(ph * 6) - 3);
const TANK = { r: 6.2, z: 19, h: 9 }, TRACK = 16, TOP = 13;        // TOP: over a tender's coal

/** Timber legs and braces, a hooped wooden tank with a low roof, the spout on its swivel. */
export function waterTower(ph = 0) {
  const out = [], { r, z, h } = TANK, f = frac(ph), run = running(ph);
  for (const x of [-4.4, 4.4]) for (const y of [-5.6, 3.2]) out.push(box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, 0, z, 'timber'), box(x - 1.2, x + 1.2, y - 1.2, y + 1.2, 0, 1, 'stone'));
  for (const y of [-5.6, 3.2]) out.push(bar([-4.4, y, 1.5], [4.4, y, z - 1.5], 0.45, 'wood'), bar([4.4, y, 1.5], [-4.4, y, z - 1.5], 0.45, 'wood'));
  for (const x of [-4.4, 4.4]) out.push(bar([x, -5.6, 1.5], [x, 3.2, z - 1.5], 0.45, 'wood'));
  out.push(box(-6, 6, -7, 4.6, z - 1, z, 'timber'));
  out.push(P([-r, -1.2 - r, z, r, -1.2 + r, z + h], (X, Y) => X * X + (Y + 1.2) ** 2 <= r * r,
    (X, Y, Z) => ([1.4, 4.4, 7.4].some(k => Math.abs(Z - z - k) < 0.4) ? 'iron' : Math.floor((Math.atan2(Y + 1.2, X) + 7) * 5) % 2 ? 'ridge' : 'red')));
  out.push(P([-r - 0.8, -2 - r, z + h, r + 0.8, -0.4 + r, z + h + 4], (X, Y, Z) => Math.hypot(X, Y + 1.2) <= (r + 0.8) * (1 - (Z - z - h) / 4.2), 'slate'), cylZ(0, -1.2, 0.7, z + h + 3.6, z + h + 5, 'brass'));
  out.push(cylZ(0, 5.6, 1, 6, z + 2, 'iron'), box(-0.6, 0.6, 4, 6, z + 0.6, z + 1.8, 'iron'));                          // the standpipe
  // the arm: along the track at rest, out over it when a tender stands there
  const a = f * Math.PI / 2, len = TRACK - 5.6, ex = Math.cos(a) * len, ey = 5.6 + Math.sin(a) * len;
  out.push(bar([0, 5.6, z + 0.6], [ex, ey, z - 0.4], 0.9, 'iron'), bar([0, 5.6, z + 3], [ex * 0.8, 5.6 + (ey - 5.6) * 0.8, z + 0.4], 0.3, 'black'));
  out.push(cylZ(ex, ey, 1.2, z - 1.4, z - 0.2, 'brass'), cylZ(0, 5.6, 0.7, z + 1.6, z + 3.6, 'iron'));
  if (run) out.push(P([ex - 1, ey - 1, TOP - 1, ex + 1, ey + 1, z - 1.4], (X, Y, Z) => Math.hypot(X - ex, Y - ey) < 0.95, (X, Y, Z) => ((Math.floor(Z + run * 1.5 + X) % 3) ? 'stream' : 'foam')));
  return out;
}

/** A timber platform with a heap of coal behind boards, a hut, and a chute that comes down over the bunker. */
export function coalStage(ph = 0) {
  const out = [], f = frac(ph), run = running(ph), z = 17.5;
  for (const x of [-6.4, 0, 6.4]) for (const y of [-6.6, 4.4]) out.push(box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, 0, z, 'timber'));
  for (const y of [-6.6, 4.4]) out.push(bar([-6.4, y, 1], [0, y, z - 1.4], 0.45, 'wood'), bar([6.4, y, 1], [0, y, z - 1.4], 0.45, 'wood'));
  out.push(box(-7.6, 7.6, -7.6, 5.4, z - 1.2, z, (X) => (Math.floor(X + 40) % 2 ? 'timber' : 'wood')));
  out.push(box(-7.4, 7.4, -7.4, -6.6, z, z + 5, 'wood'), box(-7.4, -6.6, -7.4, 4.6, z, z + 5, 'wood'), box(6.6, 7.4, -7.4, 4.6, z, z + 5, 'wood'));      // bin sides
  out.push(box(-7.4, -2.2, 3.8, 4.6, z, z + 5, 'wood'), box(2.2, 7.4, 3.8, 4.6, z, z + 5, 'wood'));
  out.push(P([-6.6, -6.6, z, 6.6, 3.8, z + 7], (X, Y, Z) => Z - z < 6.6 - Math.hypot(X, (Y + 1.6) * 1.1) * 0.5 + Math.sin(X * 1.9 + Y * 2.3) * 0.5, 'coal'));
  for (const x of [-6.8, 6.8]) for (const y of [-6.8, 4]) out.push(box(x - 0.5, x + 0.5, y - 0.5, y + 0.5, z, z + 12, 'timber'));
  out.push(P([-8, -8.2, z + 11, 8, 5.6, z + 16], (X, Y, Z) => { const d = Z - z - 11.4 - 4 * (1 - Math.abs(Y + 1.3) / 6.9); return d <= 0.4 && d > -0.9; }, 'roof'));
  // the chute, hinged at the platform's edge: up at rest, down over the track
  const up = 1.25 * (1 - f) - 0.12, len = 9.4, c = Math.cos(up), s = Math.sin(up);
  out.push(P([-2.4, 4, z - 3, 2.4, 5 + len + 1, z + 12], (X, Y, Z) => { const u = (Y - 5) * c + (Z - z - 0.6) * s, v = (Z - z - 0.6) * c - (Y - 5) * s; return u >= 0 && u <= len && v > -0.6 && (v < 0.4 || (Math.abs(X) > 1.6 && v < 2.4)); },
    (X, Y, Z) => (run && Math.abs(X) < 1.6 && (Math.floor(Y * 0.8 - run * 1.5 + X * 0.7 + 60) % 3) ? 'coal' : 'iron')));
  if (run) { const ey = 5 + len * c, ez = z + 0.6 + len * s; out.push(P([-1.6, ey - 0.6, TOP - 1, 1.6, ey + 1.6, ez], (X, Y, Z) => Math.sin(X * 3.1 + Y * 2.3 + Z * 2 + run * 2) > -0.3, 'coal')); }
  return out;
}
