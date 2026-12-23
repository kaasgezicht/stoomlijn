// Cottages in six looks (PLAN §75): an estate cottage of brick, a stone one with dormers, two thatched ones (whitewashed, and
// with an oak frame), one of yellow brick under tiles, one with boards above. One tile; the door faces +x. d: small differences.
import { P, box } from '../../render/voxel.js';
import { wallOf, pick, gutter, shell, bargeboard, gables } from './walls.js';
import { hedge, pickets, path, veg, butt, logs, climber, lowWall, washing, flowerpot, bed } from './garden.js';
import { roof, stack } from './parts.js';

const DOORS = ['paintG', 'paintB', 'paintM', 'oak'], LOOKS = [
  { kind: 'red', cover: 'slate', eaves: 7.6, rise: 5, corner: 'ashlar', head: 'stone', plinth: [1.2, 'wallB'], porch: 'gable', garden: 'pickets', stacks: [[-3.1, 'red', 2]], bands: [[6.7, 7, 'wallY']] },
  { kind: 'rubble', cover: 'slate', eaves: 8.6, rise: 5.2, corner: 'ashlar', head: 'stone', plinth: [0.8, 'rubbleD'], dormers: [-2.7, 2.7], porch: 'slab', garden: 'wall', stacks: [[-3.2, 'rubble', 1], [3.2, 'rubble', 2]] },
  { kind: 'lime', cover: 'thatch', eaves: 7.8, rise: 5.6, head: null, sill: 'oak', plinth: [0.9, 'tar'], porch: 'rose', garden: 'pickets', stacks: [[3, 'red', 1]] },
  { kind: 'yellow', cover: 'tile', eaves: 9.4, rise: 5, corner: 'wallR', head: 'gauged', plinth: [1.2, 'wallR'], dormers: [0], porch: 'slab', garden: 'hedge', stacks: [[0, 'yellow', 3]], bands: [[6.6, 7.2, 'wallR']] },
  { kind: 'lime', cover: 'thatch', eaves: 8, rise: 5.8, head: null, sill: 'oak', frame: true, plinth: [1.2, 'rubble'], porch: 'slab', garden: 'hedge', stacks: [[-3, 'red', 2]] },
  { kind: 'dark', cover: 'tile', eaves: 9, rise: 5.2, upper: 'tar', head: 'gauged', plinth: [1, 'wallB'], porch: 'gable', garden: 'pickets', stacks: [[-3, 'red', 2]], shed: true },
];

/** A dormer in the front slope: a window under its own small gable, breaking the eaves. */
export function dormer(S, { c, x, z0, w = 2.6, h = 3, cover = 'slate', kind = 'lime', back = 4, glass = 'glassE', type = 'case', board = 'paintW' }) {
  const hw = w / 2 + 0.5, z1 = z0 + h, m = wallOf(S, { x0: x - back, x1: x, y0: c - hw, y1: c + hw, kind, on: { f: [{ t: type, c, z0: z0 + 0.4, w: w - 0.4, h: h - 0.5, glass, sill: 'ashlar' }] }, plinth: [-9, 'wallB'] });
  const b = { x0: x - back, x1: x, y0: c - hw, y1: c + hw };
  return [box(x - back, x, b.y0, b.y1, z0 - 0.4, z1, m), P([x - 1, b.y0, z1, x, b.y1, z1 + hw], (X, Y, Z) => Z <= z1 + hw * 0.85 - Math.abs(Y - c) * 0.85, m, () => [1, 0, 0]),
    ...roof({ axis: 'x', c, hw: hw + 0.4, a: x - back, b: x + 0.4, z0: z1 - 0.2, z1: z1 + hw * 0.85 + 0.5, S, t: 0.5, cover, crest: false }), ...bargeboard('x', c, hw + 0.4, x + 0.4, z1 - 0.1, z1 + hw * 0.85 + 0.55, S, { m: board, plain: true })];
}
/** A porch over a door at y = c on a wall at x: 'gable' (posts, a little roof), 'slab' (a stone hood on brackets), 'rose'. */
export function porch(S, type, x, c, cover, seed = 0) {
  if (type === 'gable') {
    const D = 2.2, post = y => box(x + D - 0.4, x + D - 0.05, y - 0.17, y + 0.17, 0, 5.9, 'paintW');
    return [box(x, x + D, c - 1.8, c + 1.8, -2, 0.4, 'flagV'), post(c - 1.6), post(c + 1.6), ...(S >= 4 ? [-1, 1].map(s => box(x + D - 0.4, x + D - 0.05, s > 0 ? c + 0.9 : c - 1.6, s > 0 ? c + 1.6 : c - 0.9, 5, 5.25, 'paintW')) : []), box(x, x + D, c - 1.8, c + 1.8, 5.8, 6.1, 'paintW'),
      ...roof({ axis: 'x', c, hw: 2.2, a: x - 0.5, b: x + D + 0.3, z0: 5.9, z1: 8, S, t: 0.45, cover, crest: false }), ...bargeboard('x', c, 2.2, x + D + 0.3, 5.9, 8.05, S)];
  }
  if (type === 'rose') return [box(x, x + 1.3, c - 1.7, c + 1.7, -2, 0.35, 'flagV'), climber(x, c - 2.1, 1, 6.9, S, 'flowerR', seed), climber(x, c + 2.1, 0.9, 6.6, S, 'flowerR', seed + 3), hedge(x, x + 0.7, c - 1.6, c + 1.6, 6.9, S, { bloom: 'flowerR', seed: 4 })].map((p, i) => (i === 3 ? { ...p, b: [x, c - 1.6, 6.2, x + 0.7, c + 1.6, 7.3] } : p));
  return [box(x, x + 1.4, c - 1.5, c + 1.5, -2, 0.4, 'flagV'), box(x, x + 1.6, c - 1.7, c + 1.7, 6.5, 6.9, 'ashlar'), ...(S >= 2 ? [-1.4, 1.4].map(y => P([x, c + y - 0.2, 5.4, x + 1.2, c + y + 0.2, 6.5], (X, Y, Z) => X - x < (Z - 5.4) * 1.1, 'ashlar')) : [])];
}
/** Beams of an oak frame on a wall: posts, rails, braces. u along it, from 0 in the middle. */
export function beams(u, z, z0, z1, S, step = 2.4) {
  const w = S >= 4 ? 0.26 : 0.34; if (z < z0 || z > z1) return undefined;
  if (z < z0 + 2 * w || z > z1 - 2 * w) return 'oak';
  const p = ((u + 60 + step / 2) % step) - step / 2; if (Math.abs(p) < w) return 'oak';
  const mid = (z0 + z1) / 2; if (z1 - z0 > 5 && Math.abs(z - mid) < w) return 'oak';
  const cell = Math.floor((u + 60 + step / 2) / step); if (S >= 2 && cell % 3 === 0 && z > mid + w && Math.abs((p > 0 ? p : p + step) - (z - mid) * step / (z1 - mid)) < w * 1.2) return 'oak';
  return undefined;
}

export function cottage(v, S = 1, d = 0) {
  const L = LOOKS[v % LOOKS.length], b = { x0: -5.6, x1: 3.6, y0: -5, y1: 5 }, zr = L.eaves + L.rise, seed = v * 5 + d, xc = (b.x0 + b.x1) / 2, thatch = L.cover === 'thatch', hw = (b.x1 - b.x0) / 2;
  const low = { w: 2.4, h: 2.8, z0: 2.6, t: 'case', head: L.head, sill: L.sill }, up = { w: 1.8, h: 2.4, t: 'case', head: L.head, sill: L.sill };
  const on = { f: [{ t: 'door', c: 0, w: 2.2, h: 6.2, light: v % 2 === 1, plank: v === 2 || v === 4, paint: DOORS[pick(seed, 4)] }, { ...low, c: -3 }, { ...low, c: 3 }],
    r: [{ ...low, c: -2.6, w: 2 }, { ...up, c: xc, z0: L.eaves + 0.3 }], l: [{ ...low, c: 0.4, w: 2 }, { ...up, c: xc, z0: L.eaves + 0.3 }], b: [{ ...low, c: -2.8, w: 1.8 }, { t: 'door', c: 0.6, w: 2, h: 5.8, plank: true, light: false, paint: 'oak' }, { ...low, c: 3.2, w: 1.8 }] };
  const extra = (q, u, z) => {
    if (L.frame) return beams(q === 'f' || q === 'b' ? u : u - xc, z, 1.2, z > L.eaves ? zr : L.eaves, S);
    if (L.upper && z > 6.9) return z < 7.3 ? 'paintW' : S >= 2 && ((z + 60) % 1) < (S >= 4 ? 0.25 : 0.5) ? 'tarD' : 'tar';
    return undefined;
  };
  const wall = wallOf(S, { ...b, kind: L.kind, on, corner: L.corner, plinth: L.plinth, bands: L.bands, extra, seed }), over = thatch ? 1 : 0.8;
  const out = [...shell({ ...b, z1: L.eaves }, wall), ...gables(b, L.eaves, zr, wall),
    ...roof({ c: xc, hw: hw + over, a: b.y0 - over * 0.7, b: b.y1 + over * 0.7, z0: L.eaves - (thatch ? 0 : 0.7), z1: zr + (thatch ? 1.7 : 0.5), S, t: thatch ? 1.3 : 0.6, cover: L.cover })];
  if (!thatch) for (const s of [-1, 1]) out.push(...bargeboard('y', xc, hw + 0.8, s > 0 ? b.y1 + 0.55 : b.y0 - 0.55, L.eaves - 0.7, zr + 0.55, S, { out: s, plain: v !== 0 && v !== 3, m: v === 5 ? 'oak' : 'paintW' }));
  if (!thatch) out.push(...gutter('y', b.x1 + 0.85, b.y0, b.y1, L.eaves - 0.35, S, [b.x1 + 0.2, b.y1 - 0.3]));
  for (const c of L.dormers || []) out.push(...dormer(S, { c, x: b.x1 - 0.2, z0: L.eaves - 0.6, h: 3.4, cover: L.cover, kind: L.kind === 'rubble' ? 'rubble' : 'lime', glass: c > 0 ? 'glassE' : 'glassL' }));
  if (thatch) for (const c of [-2.4, 2.4]) out.push(...eyebrow(S, c, b.x1 - 0.6, L.eaves + 0.4));
  for (const [y, k, n] of L.stacks) out.push(...stack(xc, y, L.eaves + 2, zr + 3.4, S, { hx: 0.8, hy: 0.45 + n * 0.4, n, kind: k }));
  out.push(...porch(S, L.porch, b.x1, 0, L.cover, seed), ...yard(S, L, b, seed));
  if (L.shed) out.push(...leanTo(S, b));
  return out;
}
/** A window under a swell of the thatch. */
function eyebrow(S, c, x, z) {
  const n = (X, Y, Z) => [0.4, (Y - c) * 0.25, 0.8];
  return [P([x - 3.4, c - 2.3, z, x + 0.7, c + 2.3, z + 3.2], (X, Y, Z) => { const t = z + 3.1 - ((Y - c) / 2.3) ** 2 * 3.1; return Z <= t && Z > t - 1.2 - (Math.abs(Y - c) > 1.1 ? 2 : 0); }, (X, Y, Z) => (S >= 4 && Math.floor(Y * 2 + 40) % 5 === 0 ? 'thatchVd' : X > x + 0.3 ? 'thatchVd' : 'thatchV'), n),
    box(x - 0.6, x, c - 1.2, c + 1.2, z + 0.1, z + 2.1, (X, Y, Z) => (Math.abs(Y - c) > 1.2 - (S >= 4 ? 0.25 : 0.4) || Math.abs(Y - c) < (S >= 4 ? 0.13 : 0.25) || Z < z + 0.4 ? 'paintW' : 'glassE'))];
}
function leanTo(S, b) {
  const m = wallOf(S, { x0: b.x0 - 2, x1: b.x0 + 0.5, y0: -4.4, y1: 1.4, kind: 'tar', on: { b: [{ t: 'case', c: -1.4, z0: 2.4, w: 1.8, h: 1.8 }], l: [], r: [] }, plinth: [0.8, 'wallB'], seed: 9 }), F = b.x0;
  return [box(F - 2, F, -4.4, 1.4, -3, 5.2, m), P([F - 2.5, -4.8, 4.2, F + 0.2, 1.8, 6.8], (X, Y, Z) => { const t = 6.7 - (F - X) * 0.75; return Z <= t && Z > t - 0.6; }, (X, Y) => (S >= 4 && ((X + 40) % 0.75) < 0.25 ? 'tileVd' : 'tileV'), () => [-0.6, 0, 0.8])];
}
/** The garden in front and beside, different for each look and house. */
function yard(S, L, b, seed) {
  const G = 7.5, F = b.x1, out = [path(F, G, -0.9, 0.9, S)];
  if (L.garden === 'pickets') out.push(...pickets('y', G, -7.4, -1.1, S), ...pickets('y', G, 1.1, 7.4, S), ...pickets('x', 7.3, F - 3, G, S));
  if (L.garden === 'hedge') out.push(hedge(G - 0.8, G + 0.2, -7.4, -1.2, 2, S, { seed }), hedge(G - 0.8, G + 0.2, 1.2, 7.4, 2, S, { seed: seed + 2 }), hedge(F - 2, G, 6.6, 7.4, 1.8, S, { seed: seed + 1 }));
  if (L.garden === 'wall') out.push(...lowWall(G - 0.4, G + 0.1, -7.4, -1.2, 1.4, S, 'rubble'), ...lowWall(G - 0.4, G + 0.1, 1.2, 7.4, 1.4, S, 'rubble'), ...lowWall(F - 2, G, 7, 7.4, 1.4, S, 'rubble'));
  out.push(...bed(F + 0.1, F + 1.2, 1.9, 4.9, S, seed), ...(pick(seed, 2, 4) ? veg(F + 1.5, G - 1, -6.6, -1.6, S) : [...bed(F + 0.1, F + 1.2, -4.9, -1.9, S, seed + 6), hedge(F + 2, F + 3, -6.6, -5.4, 1.8, S, { seed, bloom: 'flowerW' })]));
  const side = pick(seed, 3, 7); out.push(...(side === 0 ? butt(b.x0 + 1, b.y1 + 0.9) : side === 1 ? logs(b.x0 + 0.4, b.y1 + 0.1, b.y1 + 2.2, S) : [...butt(b.x1 - 1, b.y1 + 0.9), ...flowerpot(-3, 5.7, 'flowerY')]));
  if (!L.shed) out.push(...washing(-7.2, -5.6, 4.6, S, seed)); return out;
}
