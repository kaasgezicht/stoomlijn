// The streets of a town (PLAN §75): terraces, two narrow houses to a tile, and shops with homes above, each in four looks.
// They fill the width of their tile, so neighbours join in a row. The front faces +x. d: small differences.
import { P, box, cylZ } from '../../render/voxel.js';
import { railings, roof, stack } from './parts.js';
import { wallOf, gutter, pick, shell, gables } from './walls.js';
import { bay, sign, awning, balcony, steps, frontGable, hangingSign, shopFront } from './front.js';
import { dormer } from './cottages.js';
import { hedge, gasLamp, pavement, flowerpot } from './garden.js';

const DOORS = ['paintG', 'paintB', 'paintM', 'soot', 'ochreV'];
const TERRACE = [
  { kind: 'red', cover: 'slate', floors: 2, bay: 1, trim: 'ashlar', plinth: [1.2, 'wallB'], bands: [[7.4, 7.9, 'wallY'], [15.2, 15.7, 'wallY']], head: 'gauged' },
  { kind: 'yellow', cover: 'slate', floors: 3, rust: true, trim: 'ashlar', plinth: [1, 'ashlar'], bands: [[7.5, 8, 'ashlar'], [21.4, 22.2, 'ashlar']], head: 'frame', iron: true },
  { kind: 'dark', cover: 'tile', floors: 2, bay: 2, trim: 'ashlar', plinth: [1.2, 'wallB'], bands: [[7.4, 7.9, 'ashlar']], head: 'gauged', gable: true },
  { kind: 'rubble', cover: 'slate', floors: 2, trim: 'ashlar', plinth: [0.8, 'rubbleD'], bands: [], head: 'stone', dormer: true },
];
export function terrace(v, S = 1, d = 0) {
  const L = TERRACE[v], FL = 7.4, b = { x0: -5.6, x1: 4.2, y0: -8, y1: 8 }, E = FL * L.floors + 1, R = E + 4.6, xc = (b.x0 + b.x1) / 2, seed = v * 9 + d * 2, on = { f: [], b: [], r: [{ c: -3, z0: 10, w: 1.4, h: 2.6 }], l: [{ c: -3, z0: 10, w: 1.4, h: 2.6 }] }, out = [], w = { w: 2, h: 3.7, head: L.head, dark: v === 1 ? 'wallR' : 'wallRl', arch: L.head === 'gauged' ? 0.3 : 0 };
  for (const [k, c] of [[0, -4], [1, 4]]) {
    const s = k ? 1 : -1, door = c + 2 * s, room = c - 1.7 * s, z = L.iron ? 1.2 : 0.6, paint = DOORS[pick(seed + k, 5)];
    on.f.push({ t: 'door', c: door, w: 2.3, h: 6.2, z0: z, paint, head: L.head === 'gauged' ? 'gauged' : 'stone' });
    if (!L.bay) on.f.push({ ...w, c: room, z0: 2.6 + (L.iron ? 0.6 : 0), h: 4 });
    for (let f = 1; f < L.floors; f++) { if (L.bay !== 2) on.f.push({ ...w, c: room, z0: f * FL + 2, h: f > 1 ? 3 : 3.7 }); on.f.push({ ...w, c: door, z0: f * FL + 2, h: f > 1 ? 3 : 3.7, w: 1.7 }); }
    on.b.push({ t: 'door', c: c + 2.4 * s, w: 2, h: 5.6, plank: true, light: false, paint: 'paintGo' }, ...Array.from({ length: L.floors - 1 }, (_, f) => [{ ...w, c: c + 1.8 * s, z0: (f + 1) * FL + 2, h: 3 }, { ...w, c: c - 2 * s, z0: (f + 1) * FL + 2.4, h: 2.4, w: 1.4 }]).flat());
    if (L.bay) out.push(...bay(S, { x: b.x1, c: room, half: 1.95, deep: 1.5, kind: L.kind, trim: 'ashlar', floors: L.bay > 1 ? [[2.4, 6.1], [9.2, 12.8]] : [[2.4, 6.1]], top: L.bay > 1 ? 13.6 : 6.9, cap: L.bay > 1 ? 'none' : 'lead', glass: ['glassE', 'glassL', 'glassD'][pick(seed + k, 3, 4)] }));
    if (L.gable) out.push(...frontGable(S, { x: b.x1 + 1.3, c: room, hw: 2, back: 5, z0: 13.6, z1: 16.6, m: 'paintW', cover: L.cover, out: 0.5 }));
    if (L.dormer) out.push(...dormer(S, { c: c - 0.4 * s, x: b.x1 - 0.6, z0: E - 0.2, h: 3, cover: 'slate', kind: 'rubble', type: 'case', glass: k ? 'glassL' : 'glassE' }));
    out.push(...steps(b.x1, door, 1.2, z, S, L.iron ? 3 : 2), ...stack(xc, k ? 7 : -7, R - 3, R + 3, S, { hx: 1.1, hy: 0.7, n: 2, kind: L.kind === 'rubble' ? 'rubble' : L.kind === 'yellow' ? 'yellow' : 'red' }));
    if (k) out.push(...stack(xc, 0, R - 3, R + 3.4, S, { hx: 1, hy: 1.3, n: 4, kind: L.kind === 'rubble' ? 'rubble' : L.kind === 'yellow' ? 'yellow' : 'red' }));
    // the strip in front: railings to the area, or a little hedge
    const [p, q] = s > 0 ? [0.3, door - 1.4] : [door + 1.4, -0.3], G = 7.1; if (L.iron || pick(seed + k, 3, 6)) out.push(...railings('y', G, p, q, -0.2, S, 2.8), ...(S >= 2 ? railings('x', p < 0 ? p : q, b.x1, G, -0.2, S, 2.8) : [])); else out.push(hedge(G - 0.8, G, p, q, 1.9, S, { seed: k + seed }));
    if (!L.iron) out.push(...flowerpot(6.3, c - 3 * s, ['flowerR', 'flowerY', 'flowerW'][pick(seed + k, 3, 8)]));
    // a scullery and privy behind
    const o = { x0: b.x0 - 1.9, x1: b.x0 + 0.4, y0: k ? 0.4 : -3.6, y1: k ? 3.6 : -0.4 }; out.push(box(o.x0, b.x0, o.y0, o.y1, -3, 4.6, wallOf(S, { ...o, kind: L.kind, seed: k, plinth: [0.6, 'wallB'], on: { b: [{ t: 'case', c: (o.y0 + o.y1) / 2, z0: 2.4, w: 1.4, h: 1.5 }] } })), P([o.x0 - 0.3, o.y0 - 0.2, 4, b.x0, o.y1 + 0.2, 6.4], (X, Y, Z) => { const t = 6.3 - (b.x0 - X) * 0.8; return Z <= t && Z > t - 0.5; }, 'slateV', () => [-0.6, 0, 0.8]));
  }
  const extra = (q, u, z) => { if (L.rust && q === 'f' && z > 1 && z < 7.5) return S >= 4 && ((z + 40) % 1.25) < 0.25 ? 'ashlarD' : 'stucco'; if (S >= 2 && q === 'f' && Math.abs(u) < 0.22) return `${{ red: 'wallRd', yellow: 'wallYd', dark: 'wallR', rubble: 'rubbleD' }[L.kind]}`; return undefined; };
  const wall = wallOf(S, { ...b, kind: L.kind, on, seed, plinth: L.plinth, bands: L.bands, extra });
  if (L.iron) out.push(...balcony(S, b.x1, -7.4, 7.4, 8.7, { deep: 1.2 }));
  const top = v === 1 ? [box(b.x0 - 0.2, b.x1 + 0.5, -8, 8, E - 0.2, E + 0.5, 'ashlar'), box(b.x1 - 0.7, b.x1, -8, 8, E + 0.4, E + 1.8, 'stucco'), box(b.x1 - 0.9, b.x1 + 0.2, -8, 8, E + 1.8, E + 2.1, 'ashlar')] : gutter('y', b.x1 + 0.8, -8, 8, E - 0.2, S, [b.x1 + 0.2, 7.7]);
  return [pavement(b.x1, S), ...shell({ ...b, z1: E }, wall), ...gables(b, E, R - 0.2, wall), ...roof({ c: xc, hw: 4.9 + (v === 1 ? -0.6 : 0.7), a: -8, b: 8, z0: E - (v === 1 ? -0.4 : 0.6), z1: R + 0.3, S, cover: L.cover }), ...top, ...out];
}

const WALLED = [['TEA', 'FRESH', 'wallB', 'limeD'], ['SOAP', 'PURE', 'limeD', 'paintGo'], ['COAL', 'BEST', 'limeD', 'wallB'], ['ALE', 'STRONG', 'limeD', 'wallR']];
const SHOPS = [
  { kind: 'yellow', m: 'paintG', cloth: 'paintG', goods: 0, cover: 'slate', floors: 2, head: 'gauged', dark: 'wallR' },      // the greengrocer
  { kind: 'red', m: 'paintM', cloth: 'paintM', goods: 1, cover: 'slate', floors: 3, head: 'frame', dutch: true },             // the draper, a shaped gable
  { kind: 'lime', m: 'paintB', cloth: 'paintB', goods: 2, cover: 'tile', floors: 2, head: null, frame: true },                // the baker, half timbered
  { kind: 'stucco', m: 'soot', cloth: 'ochreV', goods: 3, cover: 'slate', floors: 3, head: 'frame', para: true },             // the ironmonger, classical
];
const ALSO = [[{ kind: 'red', m: 'paintB', cloth: 'ochreV', dark: 'wallRl', goods: 2 }, { kind: 'dark', m: 'soot', cloth: 'paintM', dark: 'wallRl', cover: 'tile', goods: 1 }], [{ kind: 'yellow', m: 'paintG', cloth: 'paintG', goods: 3 }, { m: 'soot', cloth: 'ochreV', goods: 0, kind: 'dark' }], [{ m: 'paintM', cloth: 'paintM', goods: 0 }, { m: 'paintG', cloth: 'ochreV', cover: 'slate', goods: 1 }], [{ kind: 'ashlar', m: 'paintM', cloth: 'paintM' }, { m: 'paintB', kind: 'yellow', dark: 'wallR', goods: 1 }]];
export function shop(v, S = 1, d = 0) {
  const L = { ...SHOPS[v], ...(d ? ALSO[v][d - 1] : {}) }, b = { x0: -6.4, x1: 3.8, y0: -8, y1: 8 }, F = 8.6, FL = 7, E = F + FL * (L.floors - 1), R = E + 5, xc = (b.x0 + b.x1) / 2, seed = v * 6 + d + 120, w = { w: 2.2, h: 3.8, head: L.head, dark: L.dark };
  const on = { f: [], b: [{ t: 'door', c: 4, w: 2.2, h: 5.8, plank: true, light: false, paint: 'paintGo' }, { ...w, c: -3, z0: 2.8, h: 2.8 }], r: [{ c: -3, z0: F + 2, w: 1.6, h: 3 }], l: [{ c: -3, z0: F + 2, w: 1.6, h: 3 }] };
  for (let f = 1; f < L.floors; f++) { const z = F + (f - 1) * FL + 1.6; for (const c of L.frame ? [-4.6, 4.6] : [-5, 0, 5]) on.f.push({ ...w, c, z0: z, h: f > 1 ? 3.2 : 3.8, t: L.frame ? 'case' : 'sash', paint: L.frame ? 'oak' : 'paintW', sill: L.frame ? 'oak' : 'ashlar' }); for (const c of [-5, 0, 5]) on.b.push({ ...w, c, z0: z, h: 3 }); }
  const mid = (a, z, lo, hi, step, k) => { const wv = S >= 4 ? 0.26 : 0.34, p = ((a + 60 + step / 2) % step) - step / 2; return Math.abs(p) < wv || z < lo + 2 * wv || z > hi - 2 * wv || Math.abs(z - (lo + hi) / 2 + k) < wv; };
  // an advertisement painted on the bare end wall, faded
  const ad = WALLED[(v + d) % 4], painted = (q, u, z) => { const U = (q === 'r' ? 1 : -1) * (u - xc + 0.4), h = z - F + 3.4; if (Math.abs(U) > 3.9 || h < -1.9 || h > 3.1) return undefined; if (Math.abs(U) > 3.6 || h < -1.6 || h > 2.8) return ad[2]; return sign(S, ad[0], 7, ad[0].length > 4 ? 0.25 : 0.5)(U, h - 1.4) || sign(S, ad[1], 7)(U, h + 0.9) ? ad[2] : ad[3]; };
  const extra = (q, u, z) => { if ((q === 'r' || q === 'l') && !L.frame) { const m = painted(q, u, z); if (m) return m; } if (L.frame && z > F - 0.4 && (q === 'f' || q === 'b')) return mid(u, z, F - 0.4, E, 2, 0) ? 'oak' : undefined; if (L.para && q === 'f' && z > F && z < E && (Math.abs(Math.abs(u) - 7.4) < 0.45 || Math.abs(Math.abs(u) - 2.5) < 0.35)) return 'ashlar'; return undefined; };
  const bands = [[F - 0.1, F + 0.4, 'ashlar'], ...(L.floors > 2 ? [[F + FL - 0.3, F + FL + 0.3, 'ashlar']] : []), ...(L.kind === 'yellow' ? [[E - 0.8, E, 'wallR']] : [])], wall = wallOf(S, { ...b, kind: L.kind, on, seed, plinth: [1.2, 'wallB'], corner: L.kind === 'red' ? 'ashlar' : null, bands: L.frame ? [] : bands, extra });
  const out = [...shell({ ...b, z1: E }, wall), ...shopFront(S, { x: b.x1, y0: -7.8, y1: 7.8, z1: F - 0.4, m: L.m, goods: L.goods, seed, doorAt: [0, 3.4, -3.4][pick(seed, 3)], glass: ['glassE', 'glassL'][pick(seed, 2, 2)] })];
  if (!L.para || d % 2) out.push(...awning(S, b.x1 + 0.6, -7.4, 7.4, F - 1.9, L.cloth, { deep: 2.5, drop: 1.4 }));
  if (L.para) out.push(box(b.x0 - 0.2, b.x1 + 0.9, -8, 8, E, E + 0.7, 'ashlar'), box(b.x1 - 0.6, b.x1 + 0.1, -8, 8, E + 0.7, E + 2.6, (X, Y, Z) => (Math.abs(Y) < 3 && S >= 2 ? (S >= 4 && sign(S, '1862')(-Y, Z - E - 1.65) ? 'gilt' : 'ashlar') : 'stucco')), box(b.x1 - 0.8, b.x1 + 0.3, -8, 8, E + 2.6, E + 2.95, 'ashlar'), ...roof({ c: xc, hw: 4.6, a: -8, b: 8, z0: E + 0.6, z1: E + 3.6, S, cover: 'slate' }), ...gables({ ...b, y0: -8, y1: 8 }, E, E + 3, wall));
  else out.push(...gables(b, E, R, wall), ...roof({ c: xc, hw: 5.8, a: -8, b: 8, z0: E - 0.6, z1: R + 0.4, S, cover: L.cover }), ...gutter('y', b.x1 + 0.8, -8, 8, E - 0.2, S, [b.x1 + 0.2, 7.7]));
  if (L.dutch) out.push(P([b.x1 - 0.9, -4.6, E - 0.5, b.x1 + 0.1, 4.6, E + 6.8], (X, Y, Z) => { const y = Math.abs(Y), z = Z - E; return z < 1.6 ? y < 4.4 : z < 3.4 ? y < 2.8 + (z < 2.6 ? 0.6 : 0) : z < 4.4 ? y < 2.6 : y < Math.sqrt(Math.max(0, 5 - (z - 4.4) ** 2)); }, (X, Y, Z) => { const y = Math.abs(Y), z = Z - E, r = Math.hypot(Y, z - 2.6); if (r < 1) return r > 0.7 || (S >= 4 && (y < 0.13 || Math.abs(z - 2.6) < 0.13)) ? 'paintW' : 'glassL'; if (r < 1.4) return 'ashlar'; const e = z < 1.6 ? 4.4 - y : z < 3.4 ? 2.8 + (z < 2.6 ? 0.6 : 0) - y : z < 4.4 ? 2.6 - y : Math.sqrt(Math.max(0, 5 - (z - 4.4) ** 2)) - y; return e < 0.5 || (z > 1.3 && z < 1.7 && y > 2.6) ? 'ashlar' : 'wallR'; }, () => [1, 0, 0]));
  if (v === 0) out.push(...dormer(S, { c: -3.4, x: b.x1 - 0.7, z0: E + 0.2, h: 3, cover: L.cover, type: 'sash' }), ...dormer(S, { c: 3.4, x: b.x1 - 0.7, z0: E + 0.2, h: 3, cover: L.cover, type: 'sash' }));
  if (v === 2) out.push(...frontGable(S, { x: b.x1 + 0.1, c: 0, hw: 2.9, back: 4.4, z0: E - 0.2, z1: E + 4, m: (X, Y, Z) => (Math.abs(Y) < 0.26 || Math.abs(Z - E - 0.4) < 0.3 || (S >= 2 && Math.abs(((Y + 40) % 1.6) - 0.8) < 0.22) ? 'oak' : 'lime'), cover: L.cover, board: 'oak' }));
  for (const y of v & 1 ? [-6.6, 6.6] : [6.4]) out.push(...stack(xc - 1.4, y, E + 1, (L.para ? E + 5.4 : R + 3.2), S, { hx: 1, hy: 1, n: 2, kind: L.kind === 'yellow' ? 'yellow' : 'red' }));
  if (v !== 3) out.push(...hangingSign(S, b.x1 + (L.dutch ? 0 : 0.1), 7.2, F + 4.4, L.m === 'paintG' ? 'paintM' : 'paintG'));
  out.push(pavement(b.x1, S));
  // wares on the pavement
  const crate = (x, y, m) => [box(x, x + 1.3, y, y + 1.5, -1, 1.1, 'cut'), box(x + 0.15, x + 1.15, y + 0.15, y + 1.35, 1, 1.4, m)];
  if (v === 0) out.push(...crate(5, -6.8, 'verm'), ...crate(5, -5, 'cabbage'), ...crate(5, 5, 'ochreV')); else if (v === 3) out.push(...[5.2, 6.2].map((y, i) => cylZ(5.4, y, 0.4, -1, 1.2 + i * 0.4, 'band')), box(5, 5.6, -6.6, -4.6, -1, 1.7, 'cut')); else out.push(...flowerpot(5.4, -6.8, 'flowerY'), ...flowerpot(5.4, 6.8, 'flowerR'));
  return [...out, ...(d % 2 ? gasLamp(7.2, -7, S) : []), box(b.x0 - 1.4, b.x0, -6.8, -2, -3, 4, v === 2 ? 'tar' : 'wallRd'), P([b.x0 - 1.7, -7, 3.6, b.x0, -1.8, 5.4], (X, Y, Z) => Z <= 5.3 - (b.x0 - X) * 0.8 && Z > 4.8 - (b.x0 - X) * 0.8, 'slateV', () => [-0.6, 0, 0.8]), box(b.x0 - 1.3, b.x0 - 0.1, 2.2, 3.4, -1, 1.4, 'cut')];
}
