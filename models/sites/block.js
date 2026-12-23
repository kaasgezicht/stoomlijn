// The big buildings of a town's streets (PLAN §75): shops below, three or four floors of flats, offices or an hotel above, each
// of the six looks built its own way. They fill the width of their tile. The front faces +x. d: small differences.
import { P, box, cylZ, sph } from '../../render/voxel.js';
import { stack, skin, roof } from './parts.js';
import { wallOf, gables, pick, shell } from './walls.js';
import { awning, sign, balcony, bay, shopFront } from './front.js';
import { pavement, gasLamp, flowerpot } from './garden.js';

const LOOKS = [
  { kind: 'ashlar', n: 4, m: 'paintG', cap: 'mansard', cover: 'slate', iron: [1], cloth: 'paintG', head: 'frame' },              // flats, stone, a balcony along the first floor
  { kind: 'red', n: 4, m: 'paintM', cap: 'gables', cover: 'slate', oriel: true, head: 'frame', bands: 'ashlar' },                  // chambers: two oriels under shaped gables
  { kind: 'yellow', n: 4, m: 'paintB', cap: 'mansard', cover: 'copper', cloth: 'paintB', head: 'gauged', dark: 'wallR', bands: 'wallR', hotel: true },
  { kind: 'stucco', n: 3, m: 'soot', cap: 'parapet', cover: 'slate', iron: [1], pil: true, head: 'frame' },                       // a terrace of the Regency grown up
  { kind: 'dark', n: 3, m: 'oak', cap: 'parapet', cover: 'slate', arches: true, bands: 'ashlar', head: null },                    // a draper's warehouse with great arched windows
  { kind: 'red', n: 3, m: 'paintG', cap: 'mansard', cover: 'tile', oriel: true, cloth: 'ochreV', head: 'gauged', dark: 'wallRl', bands: 'wallY' },
];
/** The other two ways a look is built: its walls, its roof, its shops. */
const ALSO = [
  [{ kind: 'stucco', cloth: 'paintB', m: 'soot' }, { kind: 'yellow', dark: 'wallR', bands: 'ashlar', m: 'paintM', cloth: 'paintM' }], [{ kind: 'yellow', m: 'paintG', cover: 'tile' }, { kind: 'dark', m: 'soot' }],
  [{ kind: 'red', cover: 'slate', hotel: false, dark: 'wallRl', bands: 'wallY', cloth: 'paintM' }, { kind: 'ashlar', hotel: false, head: 'frame', bands: null, cloth: 'ochreV' }], [{ kind: 'ashlar', m: 'paintG' }, { kind: 'yellow', m: 'paintB', pil: false }],
  [{ kind: 'yellow', bands: 'wallR', m: 'paintB' }, { kind: 'red', bands: 'wallY', m: 'soot' }], [{ kind: 'yellow', dark: 'wallR', bands: 'wallR', m: 'paintM', cloth: 'paintM' }, { kind: 'dark', cover: 'slate', m: 'paintB', cloth: 'paintB' }],
];
/** A pane in a steep roof with a little pediment: the windows of a mansard. */
const lucarne = (S, x, c, z, cover, glass) => [box(x - 2.4, x, c - 1.25, c + 1.25, z, z + 3.6, wallOf(S, { x0: x - 2.4, x1: x, y0: c - 1.25, y1: c + 1.25, kind: 'ashlar', plinth: [-9, 'wallB'], on: { f: [{ c, z0: z + 0.5, w: 1.7, h: 2.7, glass, sill: false }], b: [{ c, z0: z + 0.5, w: 1.7, h: 2.7, glass, sill: false }] } })), ...roof({ axis: 'x', c, hw: 1.7, a: x - 2.6, b: x + 0.35, z0: z + 3.4, z1: z + 4.8, S, t: 0.5, cover: cover === 'copper' ? 'copper' : 'lead', crest: false }), P([x - 0.2, c - 1.6, z + 3.5, x + 0.3, c + 1.6, z + 4.8], (X, Y, Z) => Z < z + 4.75 - Math.abs(Y - c) * 0.8, 'ashlar', () => [1, 0, 0])];

export function block(v, S = 1, d = 0) {
  const L = { ...LOOKS[v], ...(d ? ALSO[v][d - 1] : {}) }, F = 8.6, FL = v === 4 ? 8 : 7.1, b = { x0: -7, x1: L.oriel ? 4.6 : 5.2, y0: -8, y1: 8 }, E = F + FL * (L.n - 1), xc = (b.x0 + b.x1) / 2, seed = v * 7 + d + 300, w = { w: 2, h: 4, head: L.head, dark: L.dark }, on = { f: [], b: [], r: [], l: [] };
  const cols = L.oriel ? [0] : L.arches ? [-5, 0, 5] : [-6, -2, 2, 6];
  for (let f = 1; f < L.n; f++) {
    const z = F + (f - 1) * FL + 1.5, h = f === L.n - 1 ? 3.4 : 4.1;
    for (const c of cols) on.f.push(L.arches ? { c, z0: z - 0.3, w: 3.2, h: 4.8, arch: 1.1, paint: 'castI', glass: ['glassE', 'glassD'][pick(seed + f, 2, Math.round(c) + 9)] } : { ...w, c, z0: z, h, ...(L.iron && f === 1 ? { z0: z - 1, h: h + 1 } : {}) });
    if (L.oriel) for (const c of [-7, 7]) on.f.push({ ...w, c, z0: z, h, w: 1.2 });
    for (const c of [-6, -2, 2, 6]) on.b.push({ ...w, c, z0: z, h: 3.2, w: c % 4 ? 1.8 : 1.4 });
    for (const q of 'rl') on[q].push({ ...w, c: -3.6, z0: z, h: 3.4 }, { ...w, c: 1.4, z0: z, h: 3.4 });
  }
  on.b.push({ t: 'door', c: 5, w: 2.4, h: 6, plank: true, light: false, paint: 'paintGo' }, { ...w, c: -4, z0: 2.8, h: 3 }, { ...w, c: 0, z0: 2.8, h: 3 });
  const bands = [[F - 0.2, F + 0.4, 'ashlar'], [E - 0.7, E, u => (Math.floor((u + 40) / 0.6) & 1 ? 'ashlar' : L.bands || 'ashlarD')], ...(L.bands ? Array.from({ length: L.n - 2 }, (_, i) => [F + (i + 1) * FL - 0.25, F + (i + 1) * FL + 0.25, L.bands]) : [])];
  const extra = (q, u, z) => {
    if (L.pil && q === 'f' && z > F && z < E && Math.min(...[-7.4, -4, 0, 4, 7.4].map(c => Math.abs(u - c))) < 0.42) return 'ashlar';
    if (L.arches && q === 'f' && z > F && Math.min(Math.abs(Math.abs(u) - 2.5), Math.abs(Math.abs(u) - 7.5)) < 0.35) return 'wallY';
    return undefined;
  };
  const wall = wallOf(S, { ...b, kind: L.kind, on, seed, plinth: [1.2, 'wallB'], corner: L.kind === 'red' || L.kind === 'dark' ? 'ashlar' : null, bands, extra });
  const out = [...shell({ ...b, z1: E }, wall), ...(v === 1 || v === 3 ? [...shopFront(S, { x: b.x1, y0: -7.9, y1: 7.9, z1: F - 0.4, m: L.m, goods: v + d, seed })] : [...shopFront(S, { x: b.x1, y0: -7.9, y1: -0.1, z1: F - 0.4, m: L.m, goods: v, seed, doorAt: -4 }), ...shopFront(S, { x: b.x1, y0: 0.1, y1: 7.9, z1: F - 0.4, m: ['paintM', 'paintB', 'soot', 'paintG'][pick(seed, 4)], goods: v + 2, seed: seed + 5, doorAt: 4, glass: 'glassL' })])];
  if (L.cloth) out.push(...awning(S, b.x1 + 0.6, -7.5, -0.5, F - 1.9, L.cloth, { deep: 2.1, drop: 1.2 }), ...(pick(seed, 2, 5) ? awning(S, b.x1 + 0.6, 0.5, 7.5, F - 1.9, 'paintM', { deep: 2.1, drop: 1.2 }) : []));
  for (const f of L.iron || []) out.push(...balcony(S, b.x1, -7.8, 7.8, F + (f - 1) * FL + 0.5, { deep: 1.4 }));
  if (L.oriel) for (const c of [-3.8, 3.8]) {      // oriels rising from corbels over the shops
    const top = E + (v === 1 ? 0.6 : -0.4), fl = Array.from({ length: L.n - 1 }, (_, i) => [F + i * FL + 1.6, F + i * FL + (i === L.n - 2 ? 5 : 5.6)]);
    out.push(...bay(S, { x: b.x1, c, half: 2.3, deep: 1.7, floors: fl, top, kind: L.kind, glass: c > 0 ? 'glassL' : 'glassE', cap: 'lead' }).map((p, i) => (i ? p : { ...p, b: [p.b[0], p.b[1], F, ...p.b.slice(3)] })), P([b.x1 - 0.1, c - 2.4, F - 0.2, b.x1 + 1.7, c + 2.4, F + 0.5], () => true, 'ashlar'));
    if (v === 1) out.push(P([b.x1 - 0.9, c - 3, E - 0.2, b.x1 + 0.1, c + 3, E + 7], (X, Y, Z) => { const y = Math.abs(Y - c), z = Z - E; return y < (z < 2 ? 2.9 : z < 3.6 ? 2.2 : Math.max(0, (7 - z) * 0.6)); }, (X, Y, Z) => { const y = Math.abs(Y - c), z = Z - E, e = (z < 2 ? 2.9 : z < 3.6 ? 2.2 : (7 - z) * 0.6) - y; return y < 0.7 && z > 1.6 && z < 4 ? (S >= 2 && (y > 0.45 || z > 3.7 || z < 1.9) ? 'paintW' : 'glassD') : e < 0.45 || (S >= 2 && Math.abs(z - 1.2) < 0.2) ? 'ashlar' : 'wallR'; }, () => [1, 0, 0]), ...(S >= 2 ? [sph(b.x1 - 0.4, c, E + 7.2, 0.45, 'ashlar')] : []));
  }
  if (L.hotel) out.push(...hotelSign(S, b.x1, F + FL * 2 - 1.35), cylZ(xc, 1, 0.2, E + 7, E + 12.5, 'paintW'), P([xc, 0.8, E + 9.6, xc + 3.6, 1.2, E + 12.2], (X, Y, Z) => Z > E + 9.6 + 0.2 * Math.sin(X * 2) + 0.2, (X, Y, Z) => (Math.abs(Z - E - 11) < 0.3 ? 'paintW' : 'paintB')));
  // the top: cornice, then a mansard, gables or a parapet
  out.push(box(b.x0 - 0.4, b.x1 + 0.9, -8, 8, E, E + 0.5, 'ashlar'), box(b.x0 - 0.2, b.x1 + 0.5, -8, 8, E - 0.5, E, 'ashlar'));
  const Z = E + 0.5, sk = [[-8, 0.6], [8, -0.6]];
  if (L.cap === 'mansard') {
    const H = 6, inset = z => (z - Z) * 0.3; out.push(P([b.x0, -8, Z, b.x1, 8, Z + H], (X, Y, z) => Math.min(X - b.x0, b.x1 - X) >= inset(z), (X, Y, z) => (Math.abs(Y) > 7.6 ? (z > Z + H - 0.5 || inset(z) > Math.min(X - b.x0, b.x1 - X) - 0.5 ? 'ashlar' : skin(L.kind, X, z, S)) : cov(L.cover, Y, z - Z, S)), (X, Y, z, e) => (z > Z + H - e ? [0, 0, 1] : Math.abs(Y) > 8 - e ? [0, Math.sign(Y), 0] : [X > xc ? 0.95 : -0.95, 0, 0.3])),
      box(b.x0 + 1.6, b.x1 - 1.6, -8, 8, Z + H - 0.1, Z + H + 0.35, 'lead'), box(b.x1 - 2, b.x1 - 1.6, -8, 8, Z + H + 0.3, Z + H + 0.6, 'ashlar'));
    // up on the lead: a skylight, a tank and a hatch
    out.push(box(xc - 1.5, xc + 1.5, -3.6, -0.4, Z + H + 0.3, Z + H + 1.5, (X, Y, z) => (z > Z + H + 1 && X > xc - 1.1 && X < xc + 1.1 && S >= 2 && ((Y + 40) % 0.8) > 0.25 ? 'glassD' : 'paintW')), box(xc - 1.2, xc + 0.9, 2, 4.4, Z + H + 0.3, Z + H + 2.4, (X, Y, z) => (z > Z + H + 2 ? 'oak' : 'castI')));
    if (S >= 4) for (let y = -7.6; y < 7.8; y += 0.75) out.push(box(b.x1 - 1.95, b.x1 - 1.7, y, y + 0.25, Z + H + 0.6, Z + H + 1.4, 'castI'));
    for (const c of L.oriel ? [-3.8, 0, 3.8] : [-5.6, -1.9, 1.9, 5.6]) out.push(...lucarne(S, b.x1 - 0.2, c, Z + 0.3, L.cover, pick(seed, 2, Math.round(c + 9)) ? 'glassL' : 'glassD'));
    for (const c of [-5, 0, 5]) out.push(...lucarne(S, b.x0 + 2.2, c, Z + 0.3, L.cover, 'glassE').slice(0, 1));
    for (const [y, o] of sk) out.push(...stack(xc, y + o * 1.6, Z + 1, Z + H + 3.4, S, { hx: 1.7, hy: 0.7, n: 3, kind: L.kind === 'ashlar' ? 'ashlar' : L.kind }));
  } else if (L.cap === 'gables') out.push(...gables(b, E, E + 5.6, wall), ...roof({ c: xc, hw: 6.1, a: -8, b: 8, z0: E + 0.4, z1: E + 6, S, cover: L.cover }), ...sk.flatMap(([y, o]) => stack(xc - 0.6, y + o * 1.8, E + 3, E + 9.6, S, { hx: 1.4, hy: 0.8, n: 3 })));
  else {
    out.push(box(b.x1 - 0.7, b.x1, -8, 8, Z, Z + 1.9, (X, Y, z) => (S >= 2 && Math.abs(Y) < 7.2 && Math.abs(Y) > 2 && z > Z + 0.4 && z < Z + 1.5 && ((Y + 40) % 0.75) < 0.38 ? null : 'ashlar')), box(b.x1 - 0.9, b.x1 + 0.2, -8, 8, Z + 1.9, Z + 2.2, 'ashlar'), P([b.x1 - 0.8, -2.2, Z, b.x1 + 0.05, 2.2, Z + 4], (X, Y, z) => z - Z < 2.2 || Math.hypot(Y, z - Z - 2.2) < 1.75, (X, Y, z) => (Math.hypot(Y, z - Z - 2.1) < 1.1 ? (S >= 4 && Math.abs(Y) < 0.13 ? 'gilt' : L.arches ? 'wallR' : 'paintB') : 'ashlar'), () => [1, 0, 0]),
      ...roof({ c: xc - 0.4, hw: 5.2, a: -8, b: 8, z0: Z, z1: Z + 3.6, S, cover: 'slate' }), ...gables({ ...b, x1: b.x1 - 0.8 }, E, Z + 3.1, wall), ...sk.flatMap(([y, o]) => stack(xc - 0.8, y + o * 1.6, Z + 1, Z + 6.8, S, { hx: 1.6, hy: 0.7, n: 3, kind: L.kind === 'stucco' ? 'stucco' : 'red' })));
    if (S >= 2) for (const y of [-7, 7]) out.push(cylZ(b.x1 - 0.4, y, 0.25, Z + 2.2, Z + 2.8, 'ashlar'), sph(b.x1 - 0.4, y, Z + 3.2, 0.55, 'ashlar'));
  }
  out.push(pavement(b.x1, S)); if (d % 2) out.push(...gasLamp(7.3, -6.8, S)); else out.push(...flowerpot(7, 0, 'flowerR'));
  // behind: a service wing and pipes
  if (S >= 2) for (const y of [-4, 4]) out.push(box(b.x0 - 0.3, b.x0, y - 0.15, y + 0.15, 0, E, 'castI'));
  return out;
}
const cov = (cover, u, v, S) => { const r = Math.floor(v / 0.75), n = Math.floor(u / 1.3 + (r & 1) * 0.5) * 7 + r * 13; return cover === 'copper' ? (S >= 2 && ((u + 60) % 1.6) < 0.3 ? 'copperL' : 'copperV') : cover === 'tile' ? (S >= 4 && v - r * 0.75 < 0.25 ? 'tileVd' : n % 5 ? 'tileV' : 'tileVl') : S >= 4 && v - r * 0.75 < 0.25 ? 'slateVd' : n % 6 ? 'slateV' : 'slateVd'; };
/** HOTEL across the front, gilt on blue. */
const hotelSign = (S, x, z) => { const on = sign(S, 'HOTEL', 99, 0.5); return [box(x, x + 0.4, -6, 6, z - 0.5, z + 3, (X, Y, Z) => (Math.abs(Y) > 5.75 || Z < z - 0.25 || Z > z + 2.75 || on(-Y, Z - z - 1.25) ? 'gilt' : 'paintB'))]; };
