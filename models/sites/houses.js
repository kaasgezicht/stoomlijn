// Village houses (PLAN §68, §75), one tile, the front facing +x: the study's Victorian villa with a bay under a gable in red
// brick, the same in stone with two gables, a white stucco house with a veranda, and one of yellow brick with bays on both
// sides of its door. And the farmhouse in three looks. d: small differences between one and the next.
import { P, box } from '../../render/voxel.js';
import { stack, railings, roof } from './parts.js';
import { wallOf, pick, gutter, shell, bargeboard, gables } from './walls.js';
import { porch } from './cottages.js';
import { hedge, path, washing, logs, climber, butt, flowerpot, pickets, bed, lowWall } from './garden.js';
import { frontGable, steps, bay } from './front.js';

const DOORS = ['paintG', 'paintM', 'paintB'], dentils = u => (Math.floor((u + 40) / 0.5) & 1 ? 'wallY' : 'wallRd');

/** Railings on a low wall before the house, with piers at the gate (its middle c). */
function forecourt(S, c, kind, { iron = true, F = 3.6 } = {}) {
  const G = 7.5, pier = (x, y) => [...lowWall(x - 0.45, x + 0.45, y - 0.45, y + 0.45, 3, S, kind), box(x - 0.3, x + 0.3, y - 0.3, y + 0.3, 3.3, 3.8, 'ashlar')], out = [path(F, G + 0.3, c - 1, c + 1, S), ...pier(G, c - 1.4), ...pier(G, c + 1.4)];
  for (const [a, b] of [[-7.4, c - 1.8], [c + 1.8, 7.4]]) if (b - a > 1) out.push(...lowWall(G - 0.25, G + 0.25, a, b, 0.9, S, kind), ...(iron ? railings('y', G, a + 0.1, b - 0.1, 1.1, S, 2.4) : [hedge(G - 1.1, G - 0.3, a, b, 2.2, S, { seed: a })]));
  return [...out, ...lowWall(F - 6, G, 7, 7.4, 1, S, kind)];
}

function villa(S, d, o) {
  const b = { x0: -5.6, x1: 3.4, y0: -5.4, y1: 5.4 }, E = 13.4, R = 18.6, xc = (b.x0 + b.x1) / 2, c = -2.7, seed = d + o.seed, w = { w: 2.1, h: 3.6, head: 'gauged', arch: 0.3, dark: o.dark, pale: 'ashlar' }, low = { ...w, z0: 2.6 }, up = { ...w, z0: 8.6 };
  const wall = wallOf(S, { ...b, kind: o.kind, corner: 'ashlar', seed, plinth: [1.2, o.foot], bands: [[7.2, 7.8, 'ashlar'], ...(o.band ? [[6.5, 7, o.band]] : []), ...(o.dentil ? [[E - 0.9, E, dentils]] : [])],
    on: { f: [{ ...up, c }, { ...up, c: 2.9 }, { t: 'door', c: 2.9, w: 2.6, h: 6.6, z0: 0.6, paint: DOORS[pick(seed, 3)] }, { c, z0: 13.6, w: 1.4, h: 1.9, arch: 0.4, head: 'gauged', dark: o.dark }], r: [{ ...low, c: -3.2 }, { ...low, c: 1 }, { ...up, c: -3.2 }, { ...up, c: 1 }, { ...w, c: xc, z0: 14, w: 1.2, h: 1.9, arch: 0.4 }],
      l: [{ ...low, c: -3 }, { ...up, c: -3 }, { ...up, c: 1, w: 1.6 }], b: [{ ...low, c: -3.2 }, { t: 'door', c: 0.6, w: 2.1, h: 5.9, light: false, plank: true, paint: 'paintG' }, { ...low, c: 3.4, w: 1.8 }, { ...up, c: -3.2 }, { ...up, c: 0.4, w: 1.4, h: 2.6 }, { ...up, c: 3.4 }] } });
  const out = [...shell({ ...b, z1: E }, wall), ...gables(b, E, R, wall), ...roof({ c: xc, hw: 5.3, a: b.y0 - 0.6, b: b.y1 + 0.6, z0: E - 0.8, z1: R + 0.4, S, cover: o.cover })];
  for (const s of [-1, 1]) out.push(...bargeboard('y', xc, 5.3, s > 0 ? b.y1 + 0.5 : b.y0 - 0.5, E - 0.8, R + 0.45, S, { out: s }));
  out.push(...bay(S, { x: b.x1, c, kind: o.kind, foot: o.foot, floors: o.tall ? [[2.4, 6.2], [9, 12.2]] : [[2.4, 6.2]], top: o.tall ? 12.9 : 6.9 }), ...frontGable(S, { x: b.x1, c, hw: 2.6, back: 4.6, z0: E - 0.2, z1: 17.6, m: wall, cover: o.cover, out: o.tall ? 2.2 : 0.9 }));
  if (o.twin) out.push(...frontGable(S, { x: b.x1, c: 2.9, hw: 2.1, back: 3.8, z0: E - 0.2, z1: 16.6, m: wall, cover: o.cover }));
  out.push(...stack(xc - 0.3, b.y0 + 1.7, 15, 22.8, S, { hx: 0.85, hy: 1.5, n: 3, kind: o.stack || o.kind }), ...stack(xc - 0.3, b.y1 - 2.4, 15.5, 22, S, { hx: 0.8, hy: 1.1, n: 2, kind: o.stack || o.kind }));
  out.push(...steps(b.x1, 2.9, 1.5, 0.7, S), ...porch(S, o.porch, b.x1, 2.9, o.cover, seed).map(p => (o.porch === 'gable' ? lift(p, 0.6) : p)), ...gutter('y', b.x1 + 1, 0.8, b.y1, E - 0.3, S, [b.x1 + 0.2, b.y1 - 0.3]));
  out.push(...forecourt(S, 2.9, o.kind === 'rubble' ? 'rubble' : 'red', { iron: !o.hedged }), hedge(5.6, 6.7, -6.9, 0.7, 1.7, S, { seed, bloom: ['flowerR', 'flowerW', 'flowerY'][pick(seed, 3, 2)] }), ...bed(3.7, 5, 5, 6.7, S, seed), hedge(-5, 2.6, 5.7, 6.7, 1.1, S, { seed: 5, bloom: pick(seed, 2, 5) ? 'flowerW' : null }));
  return [...out, ...backyard(S, b.x0, seed, o.kind)];
}
const lift = (p, z) => ({ ...p, b: [p.b[0], p.b[1], p.b[2] + z, p.b[3], p.b[4], p.b[5] + z], f: p.f && ((X, Y, Z) => p.f(X, Y, Z - z)), m: typeof p.m === 'function' ? (X, Y, Z) => p.m(X, Y, Z - z) : p.m, n: p.n && ((X, Y, Z, e) => p.n(X, Y, Z - z, e)) });
/** Behind the house: a scullery under a lean-to roof, a water butt, washing or logs. */
export function backyard(S, x, seed, kind = 'red', y0 = -5.2, y1 = -0.8) {
  const m = wallOf(S, { x0: x - 1.9, x1: x + 0.4, y0, y1, kind, on: { b: [{ t: 'case', c: (y0 + y1) / 2, z0: 2.6, w: 1.6, h: 2 }] }, seed: 4, plinth: [0.8, 'wallB'] });
  return [box(x - 1.9, x, y0, y1, -3, 5.4, m), P([x - 2.2, y0 - 0.3, 4.6, x + 0.1, y1 + 0.3, 7.2], (X, Y, Z) => { const t = 7.1 - (x - X) * 0.8; return Z <= t && Z > t - 0.6; }, (X) => (S >= 4 && ((X + 40) % 0.8) < 0.25 ? 'slateVd' : 'slateV'), () => [-0.6, 0, 0.8]), ...butt(x - 1, y1 + 1.2), ...(pick(seed, 2, 3) ? logs(x - 1.7, 4, 6.6, S) : washing(x - 1.6, 1.8, 6.8, S, seed))];
}

/** White stucco under a low hipped roof: tall sashes with shutters, a veranda of iron with a copper roof. */
function stuccoHouse(S, d) {
  const b = { x0: -5.6, x1: 3.2, y0: -6, y1: 6 }, E = 14, xc = -1.2, seed = d + 40, w = { w: 2, h: 3.8, z0: 8.6 }, low = { w: 2.2, h: 5, z0: 1.6 }, shut = [-4, 4].flatMap(c => [c - 1.65, c + 1.65]);
  const extra = (q, u, z, dd) => { if (q === 'f' && z > 8.4 && z < 12.6 && shut.some(c => Math.abs(u - c) < 0.5)) return S >= 4 && ((z + 40) % 0.5) < 0.25 ? 'paintG' : 'paintG'; return undefined; };
  const wall = wallOf(S, { ...b, kind: 'stucco', seed, plinth: [1, 'ashlar'], bands: [[7.4, 7.8, 'ashlar'], [E - 0.8, E, 'ashlar']], extra, on: { f: [{ ...low, c: -4 }, { ...low, c: 4 }, { t: 'door', c: 0, w: 2.4, h: 6.6, z0: 0.6, paint: ['paintB', 'paintG', 'soot'][pick(seed, 3)] }, { ...w, c: -4 }, { ...w, c: 0 }, { ...w, c: 4 }], r: [{ ...low, c: -3.2 }, { ...low, c: 0.8 }, { ...w, c: -3.2 }, { ...w, c: 0.8 }], l: [{ ...low, c: -1.2 }, { ...w, c: -3.2 }, { ...w, c: 0.8 }], b: [{ ...w, c: -4 }, { ...w, c: 0, h: 2.8 }, { ...w, c: 4 }, { ...low, c: 4, h: 3.8, z0: 2.6 }] } });
  const out = [...shell({ ...b, z1: E }, wall), box(b.x0 - 0.7, b.x1 + 0.7, b.y0 - 0.7, b.y1 + 0.7, E - 0.2, E + 0.4, 'ashlar'), ...roof({ c: xc, hw: 5.3, a: b.y0 - 0.9, b: b.y1 + 0.9, z0: E + 0.4, z1: E + 4.2, S, hip: 4.6 }), ...stack(xc, -3.4, E + 1, E + 6.6, S, { hx: 0.8, hy: 1.3, n: 3, kind: 'stucco' }), ...stack(xc, 3.4, E + 1, E + 6.6, S, { hx: 0.8, hy: 1.3, n: 3, kind: 'stucco' })];
  // the veranda
  const V = b.x1 + 2.6, post = y => [box(V - 0.3, V - 0.05, y - 0.13, y + 0.13, 0, 6.4, 'castI'), ...(S >= 4 ? [box(V - 0.3, V - 0.05, y - 0.6, y + 0.6, 6, 6.2, 'castI'), box(V - 0.3, V - 0.05, y - 0.38, y + 0.38, 5.6, 5.8, 'castI')] : [])];
  out.push(box(b.x1, V, -6, 6, -2, 0.4, 'flagV'), ...[-5.8, -2, 2, 5.8].flatMap(post), P([b.x1, -6.3, 6.2, V + 0.3, 6.3, 8.2], (X, Y, Z) => { const t = 8.1 - (X - b.x1) ** 1.5 * 0.36; return Z <= t && Z > t - 0.45; }, (X, Y) => (S >= 2 && ((Y + 40.5) % 1.5) < 0.3 ? 'copperL' : 'copperV'), X => [0.35 + (X - b.x1) * 0.1, 0, 0.9]), ...steps(V - 0.3, 0, 1.4, 0.4, S, 1));
  return [...out, path(V, 7.8, -0.9, 0.9, S), hedge(6.7, 7.7, -7.4, -1.3, 1.9, S, { seed }), hedge(6.7, 7.7, 1.3, 7.4, 1.9, S, { seed: seed + 1 }), hedge(-4, 6.7, 6.9, 7.6, 1.7, S, { seed: 3, bloom: 'flowerR' }), ...flowerpot(V - 0.8, -1.6, 'flowerR', 0.4), ...flowerpot(V - 0.8, 1.6, 'flowerR', 0.4), ...backyard(S, b.x0, seed, 'stucco')];
}

export function house(v, S = 1, d = 0) {
  if (v === 2) return stuccoHouse(S, d);
  return villa(S, d, [{ seed: 0, kind: 'red', dark: 'wallRl', foot: 'wallB', cover: d === 1 ? 'tile' : 'slate', band: 'wallY', dentil: true, porch: 'gable' }, { seed: 10, kind: 'rubble', dark: 'rubbleL', foot: 'rubbleD', cover: 'slate', twin: true, porch: 'slab', hedged: true }, null, { seed: 30, kind: 'yellow', dark: 'wallR', foot: 'wallR', cover: d === 1 ? 'slate' : 'tile', band: 'wallR', dentil: true, tall: true, porch: 'slab', stack: 'yellow' }][v]);
}

/** The farmhouse: long and plain, five windows over four and a door; stone, whitewash or brick. */
export function farmhouse(v, S = 1, d = 0) {
  const kind = ['rubble', 'lime', 'red'][v % 3], cover = ['slate', 'tile', 'tile'][v % 3], b = { x0: -5.8, x1: 3.6, y0: -6.6, y1: 6.6 }, E = 13, R = 18, xc = -1.1, seed = d + 60 + v, head = v === 2 ? 'gauged' : v ? null : 'stone', w = { w: 2, h: 3, z0: 8.6, head }, low = { w: 2.2, h: 3.4, z0: 2.6, head };
  const wall = wallOf(S, { ...b, kind, seed, corner: v === 1 ? null : 'ashlar', plinth: [1, v === 1 ? 'tar' : 'rubbleD'], bands: v === 2 ? [[7.2, 7.8, 'wallRd']] : [], on: { f: [-4.4, 0, 4.4].map(c => ({ ...w, c })).concat([{ ...low, c: -4.4 }, { ...low, c: 4.4 }, { t: 'door', c: 0, w: 2.4, h: 6.2, paint: ['paintG', 'paintB', 'paintM'][v], light: true }]), r: [{ ...low, c: -3 }, { ...w, c: xc }, { ...w, c: xc, z0: 14, w: 1.4, h: 1.8 }], l: [{ ...low, c: 0.6 }, { ...w, c: xc }], b: [{ ...low, c: 3.6 }, { ...w, c: -3.6 }, { ...w, c: 3.6 }, { t: 'door', c: 0.8, w: 2.1, h: 5.8, light: false, plank: true, paint: 'oak' }] } });
  const out = [...shell({ ...b, z1: E }, wall), ...gables(b, E, R, wall), ...roof({ c: xc, hw: 5.5, a: b.y0 - 0.5, b: b.y1 + 0.5, z0: E - 0.6, z1: R + 0.5, S, cover }), ...gutter('y', b.x1 + 0.9, b.y0, b.y1, E - 0.2, S, [b.x1 + 0.2, b.y1 - 0.3])];
  for (const s of [-1, 1]) out.push(...bargeboard('y', xc, 5.5, s > 0 ? b.y1 + 0.4 : b.y0 - 0.4, E - 0.6, R + 0.55, S, { out: s, plain: true, m: v === 1 ? 'oak' : 'paintW' }));
  for (const y of [-5.4, 5.4]) out.push(...stack(xc, y, 16, 21.8, S, { hx: 0.9, hy: 1.2, n: 2, kind: v ? 'red' : 'rubble' }));
  out.push(...porch(S, v === 1 ? 'rose' : 'gable', b.x1, 0, cover, seed), climber(b.x1, 5.4, 1, 9, S, v === 2 ? 'flowerW' : 'flowerR', 2), path(b.x1, 7.8, -0.9, 0.9, S), ...pickets('y', 7.5, -7.4, -1.1, S), ...pickets('y', 7.5, 1.1, 7.4, S), ...bed(5.4, 6.8, -6.8, -1.6, S, seed), ...bed(5.4, 6.8, 1.6, 6.8, S, seed + 3));
  return [...out, ...backyard(S, b.x0, seed, kind)];
}
