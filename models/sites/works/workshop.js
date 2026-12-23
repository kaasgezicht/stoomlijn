// The wood workshop (PLAN §43, §77): a joiner's shop of yellow brick with a hoist to its loft, its chimney, the saw pit under its
// trestles and the seasoning rack. Moving parts and their places: models/wood/pit.js.
import { P, box, cylZ, bar, both, hall, vent, sign, planks, barrel, wallLamp, flywheel, thin, win } from './parts.js';
import { roof, bricks, boards } from '../parts.js';
import { bargeboard } from '../walls.js';
import { PIT } from '../../wood/pit.js';

export function shop(S) {
  const b = { x0: -46.5, x1: 1.6, y0: -22.6, y1: -9.6 }, H = 12, R = 6.4, yc = (b.y0 + b.y1) / 2, D = -21, [cx, cy, cz] = PIT.chimney;
  const leaf = (q, u, z) => { if (q !== 'r') return undefined; const x = Math.abs(u - D); if (x > 4 || z > 9.2) return x < 4.6 && z < 9.9 ? 'ashlar' : undefined; if (x < 0.13) return 'soot'; if (S >= 4 && (Math.abs(z - 1.8) < 0.14 || Math.abs(z - 7) < 0.14) && x > 1.4) return 'castI'; if (z > 5.6 && z < 8 && x > 1 && x < 3) return S >= 2 && (Math.abs(x - 2) < 0.14 || Math.abs(z - 6.8) < 0.14) ? 'paintB' : 'glass'; return S >= 2 && ((u + 60) % 0.75) < 0.25 ? 'board' : 'paintB'; };
  const w = c => win(c, 3.2, 3, 5.6), out = hall(S, { ...b, H, R, kind: 'yellow', piers: [-46, -39.6, -28.4, -13.6, -5.2, 1.1], extra: leaf, bands: [[H - 2.4, H - 1.9, 'wallR'], [2.3, 2.8, 'wallR'], [H - 0.5, H, 'ashlar']], on: { r: [w(-42.8), { ...w(-34) }, w(-9.4), w(-2)], b: [win(-19.4, 3.4, 2.4, 5.4), win(-12.8, 3.4, 2.4, 5.4)], f: [win(-19.4, 3.4, 2.4, 5.4), { t: 'door', c: -13, w: 2.6, h: 7, paint: 'paintB' }] } });
  // over the great doors a gable with the loft's door and a hoist
  const g = b.y1 + 0.5, top = H + 7.4; out.push(P([D - 4.4, b.y1 - 6, H - 0.6, D + 4.4, g, top], (X, Y, Z) => Z <= top - 0.5 - Math.abs(X - D) * 1.1, (X, Y, Z) => { const x = Math.abs(X - D), v = Z - H; if (Y < g - 0.8) return 'wallY'; if (x < 1.4 && v > 0.2 && v < 3.8) return x > 1.1 || v > 3.5 ? 'paintW' : x < 0.13 ? 'soot' : 'paintB'; return S >= 4 && v > 4.2 && v < 4.7 ? 'wallR' : bricks(X, Z, S, 'yellow'); }, () => [0, 1, 0]));
  out.push(...roof({ axis: 'y', c: D, hw: 5.4, a: yc, b: g + 0.7, z0: H + 1, z1: top + 0.2, S, cover: 'slate' }), ...bargeboard('y', D, 5.4, g + 0.7, H + 1, top + 0.3, S), box(D - 0.25, D + 0.25, g - 1, g + 3, H + 4.3, H + 4.8, 'oak'), ...(S >= 2 ? [box(D - thin(S, 0.1), D + thin(S, 0.1), g + 2.3, g + 2.3 + 2 * thin(S, 0.1), 7.6, H + 4.4, 'castI'), box(D - 1.6, D + 1.6, g + 1.7, g + 3.1, 6.6, 7.6, 'cut')] : []));
  // the chimney on the ridge, a vent, the name
  out.push(box(cx - 1.9, cx + 1.9, cy - 1.9, cy + 1.9, H, H + R + 3, (X, Y, Z) => (Z > H + R + 2.4 ? 'ashlar' : bricks(X + Y, Z, S, 'yellow'))), cylZ(cx, cy, 1.55, H + R + 3, cz - 1.5, (X, Y, Z) => (Z > cz - 5.4 && Z < cz - 4.6 ? 'wallR' : bricks(Math.atan2(Y - cy, X - cx) * 1.6, Z, S, 'yellow'))), cylZ(cx, cy, 2, cz - 3.2, cz - 2, 'wallR'), cylZ(cx, cy, 2.2, cz - 2.2, cz - 1.7, 'ashlar'), cylZ(cx, cy, 1, cz - 1.6, cz - 1.45, 'soot'), ...vent(S, -12, -5, yc, H + R + 0.2, 1.2, 1.6));
  out.push(sign(S, 'JOINERS', -7.4, b.y1 + 1, 11.4, 0.375, { bg: 'paintM', fg: 'gilt' }), ...wallLamp(S, -26.8, b.y1 + 0.2, 8));
  // finished work before the door: a ladder, a cart wheel, a gate, boards leaning on the wall
  const W = b.y1 + 0.5; if (S >= 2) { out.push(...flywheel(S, -37, W, 2.1, 2.1, { m: 'oxideL', spokes: 10, w: 0.35 })); for (const x of [-15.9, -14.6]) out.push(P([x, W - 0.4, 0, x + 0.3, W + 1.8, 9.4], (X, Y, Z) => Math.abs(Y - W - 1.5 + Z * 0.16) < 0.2, 'cut')); for (let z = 0.9; z < 9; z += 1.1) out.push(box(-15.9, -14.4, W + 1.35 - z * 0.16, W + 1.65 - z * 0.16, z, z + 0.28, 'cut')); }
  for (const [x, h, m] of [[-31.6, 7, 'cut'], [-30.7, 8, 'cutD'], [-29.9, 6.4, 'cut']]) out.push(P([x, W - 0.4, 0, x + 0.75, W + 1.5, h], (X, Y, Z) => Math.abs(Y - W - 1.1 + Z * 0.14) < 0.25, m));
  return [...out, ...barrel(S, 0.3, W + 0.8)];
}

/** The saw pit under its trestles, the rack where boards season, the bearers for the day's boards. */
export function pit(S) {
  const { x, y, top, half } = PIT, out = [], hx = 48;
  const rim = 5; out.push(box(x - half - 1.8, x + half + 1.8, y - rim, y + rim, -1, 1.5, (X, Y, Z) => (Math.abs(X - x) < half + 0.8 && Math.abs(Y - y) < rim - 1 ? (Z < 0.6 ? 'soot' : null) : S >= 4 && ((X + Y + 60) % 1.5) < 0.25 ? 'wallRd' : 'wallR')));
  for (const s of [-1, 1]) { const u = x + s * (half - 1.5); out.push(box(u - 0.6, u + 0.6, y - 5, y + 5, top - 1.2, top, 'timberL'), ...both(q => [bar([u, y + q * 3, top - 1], [u - 0.9, y + q * 5.2, 0], 0.5, 'timberL'), bar([u, y + q * 3, top - 1], [u + 0.9, y + q * 5.2, 0], 0.5, 'timberL')]), box(u - 0.4, u + 0.4, y - 4.2, y + 4.2, 3, 3.6, 'timberD')); }
  // the rack: posts under a tiled roof, boards on three shelves, open to the yard
  const x0 = hx - 17, x1 = hx - 2, y0 = -22.4, y1 = -16.8; for (const u of [x0, (x0 + x1) / 2, x1]) for (const v of [y0, y1]) out.push(box(u - 0.45, u + 0.45, v - 0.45, v + 0.45, -1, v === y0 ? 11 : 9, 'oak'));
  for (const [z, m] of [[0.6, 'cut'], [3.6, 'cutD'], [6.4, 'cut']]) out.push(box(x0, x1, y0, y1, z, z + 0.4, 'oak'), box(x0 - 0.8, x1 - 1 + (z % 2), y0 + 0.4, y1 - 0.3, z + 0.4, z + 2, (X, Y, Z) => (S >= 2 && ((Z - z + 0.1) % 0.8) < (S >= 4 ? 0.25 : 0.4) ? 'oak' : S >= 4 && ((Y + 40) % 1.25) < 0.25 ? 'cutD' : m)));
  out.push(P([x0 - 1.6, y0 - 1.4, 8.4, x1 + 1.6, y1 + 1.8, 12.6], (X, Y, Z) => { const t = 12.2 - (Y - y0 + 1.4) * 0.38; return Z <= t && Z > t - 0.8; }, (X, Y, Z) => { const t = 12.2 - (Y - y0 + 1.4) * 0.38; return Z < t - 0.4 ? 'tileVd' : S >= 4 && ((Y + 40) % 1) < 0.25 ? 'tileVd' : 'tileV'; }, () => [0, 0.38, 1]));
  for (const u of [x0 + 2, x1 - 3]) out.push(box(u, u + 1, PIT.stack.y - 3.6, PIT.stack.y + 3.6, -0.6, 0.6, 'oak')); out.push(planks(S, 27.4, 29.4, -22, -14.4, 3.2));
  return out;
}
