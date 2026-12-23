// The inn (PLAN §75): a jettied upper floor of oak and plaster over stone (or all of brick with painted signs), leaded lights that
// are always lit, a hanging sign, benches and barrels before the door, a stable arch at the side. One tile; the front faces +x.
import { P, box, cylX } from '../../render/voxel.js';
import { gauged, roof, stack } from './parts.js';
import { wallOf, shell, bargeboard, gables } from './walls.js';
import { sign, frontGable, hangingSign, bay } from './front.js';
import { beams } from './cottages.js';
import { hedge, path, gasLamp, flowerpot } from './garden.js';

const NAMES = ['CROWN', 'LION', 'PLOUGH'];
/** A dark board with a gilt edge and words, from a to b along the wall, z0 its foot; right: does u run to the reader's right? */
const named = (S, text, u, z, a, b, z0, right, px = 0.25) => { const h = 5 * px + 1.1, v = z - z0; if (v < 0 || v > h || u < a || u > b) return undefined; const e = Math.min(u - a, b - u, v, h - v); return e < 0.25 && S >= 2 ? 'gilt' : sign(S, text, b - a - 1, px)((right ? 1 : -1) * (u - (a + b) / 2), v - h / 2) ? 'gilt' : 'soot'; };
export function inn(v, S = 1, d = 0) {
  const b = { x0: -6.4, x1: 3.4, y0: -7.2, y1: 7.2 }, F = 7.6, E = 14.6, R = 20.8, seed = d + v * 7 + 80, brick = v === 1, up = { x0: b.x0, x1: b.x1 + (brick ? 0 : 1), y0: b.y0, y1: b.y1 }, xc = (up.x0 + up.x1) / 2, cover = brick ? 'tile' : 'thatch', hw = (up.x1 - up.x0) / 2 + 0.9;
  const lite = c => ({ t: 'case', c, z0: 2.4, w: 3, h: 3.2, glass: 'glass', paint: 'oak', head: 'wood', sill: 'oak' }), win = c => ({ t: 'case', c, z0: 9.4, w: 2.2, h: 2.8, paint: brick ? 'paintW' : 'oak', sill: brick ? 'ashlar' : 'oak', head: brick ? 'gauged' : null });
  const arch = (u, z) => { const x = Math.abs(u + 3), t = 4.8 + Math.sqrt(Math.max(0, 1.9 ** 2 - x * x)) * 0.9; return x < 1.9 && z < t ? (z > 0.2 && S >= 2 && ((u + 40) % 0.75) < 0.3 ? 'paintGd' : 'paintGo') : x < 2.4 && z < t + 0.55 ? 'wallR' : undefined; };
  const low = wallOf(S, { ...b, kind: brick ? 'red' : 'rubble', home: false, seed, plinth: [1, brick ? 'wallB' : 'rubbleD'], corner: brick ? 'ashlar' : null, on: { f: [lite(-4.6), lite(4.6), { t: 'door', c: 0, w: 2.6, h: 6.4, paint: 'oak', plank: !brick, light: brick, frame: brick ? 'paintW' : 'oak', head: 'stone' }], l: [lite(-1)], b: [lite(-3.6), { t: 'door', c: 1.4, w: 2.2, h: 5.8, plank: true, light: false, paint: 'oak' }] }, extra: (q, u, z) => (q === 'r' ? arch(u, z) : undefined) });
  const hi = wallOf(S, { ...up, kind: brick ? 'red' : 'lime', seed, plinth: [-9, 'oak'], corner: brick ? 'ashlar' : null, bands: brick ? [[F, F + 0.5, 'ashlar'], [E - 0.6, E, 'wallY']] : [], on: { f: brick ? [win(-4.8), win(4.8)] : [-4.6, 0, 4.6].map(win), r: [win(-2.8), win(1.4), { ...win(xc), z0: 15, h: 2.2, w: 1.6 }], l: [win(-2.4)], b: [win(-4.4), win(0.6), win(4.8)] },
    extra: (q, u, z) => (brick ? (q === 'f' ? named(S, d ? 'HOTEL' : 'INN', u, z, -3.2, 3.2, 9.6, false, d ? 0.25 : 0.5) : q === 'r' ? named(S, NAMES[d], u, z, xc - 3.1, xc + 3.1, 12.6, true) : undefined) : beams(q === 'f' || q === 'b' ? u : u - xc, z, F, z > E ? R : E, S, 2.3)) });
  const out = [...shell({ ...b, z1: F }, low), ...shell({ ...up, z0: F, z1: E }, hi), ...gables(up, E, R, hi), ...roof({ c: xc, hw, a: up.y0 - 0.6, b: up.y1 + 0.6, z0: E - (brick ? 0.6 : 0), z1: R + (brick ? 0.5 : 1.7), S, cover, t: brick ? 0.6 : 1.3 })];
  if (!brick) for (let y = up.y0 + 0.4; S >= 2 && y < up.y1; y += 1.4) out.push(box(b.x1, up.x1 + 0.2, y, y + 0.5, F - 0.55, F, 'oak'));      // the ends of the joists
  if (brick) { for (const s of [-1, 1]) out.push(...bargeboard('y', xc, hw, s > 0 ? up.y1 + 0.5 : up.y0 - 0.5, E - 0.6, R + 0.55, S, { out: s })); out.push(...bay(S, { x: b.x1, c: -4.6, half: 2.2, deep: 1.6, floors: [[2.4, 6]], top: 6.8, kind: 'red', glass: 'glass' }), ...frontGable(S, { x: up.x1, c: 0, hw: 3.4, back: 4, z0: E, z1: 19.4, m: hi, cover: 'tile' })); }
  out.push(...stack(xc, up.y0 + 1.8, 16, 25.2, S, { hx: 0.9, hy: 1.5, n: 3 }), ...stack(xc, up.y1 - 2, 16, 24.4, S, { hx: 0.9, hy: 1.1, n: 2 }), box(b.x1, b.x1 + 1, -1.6, 1.6, -2, 0.4, 'flagV'));
  // the street before it
  out.push(...hangingSign(S, up.x1, 6.6, 13, ['paintB', 'paintM'][v]), box(6.2, 7.2, 2.6, 6.2, 1.5, 1.85, 'cut'), ...[2.9, 5.6].map(y => box(6.3, 7.1, y, y + 0.35, -2, 1.5, 'oak')), path(b.x1, 7.8, -1.2, 1.2, S), ...barrel(5.6, -3.2), ...barrel(5.7, -4.9), ...(S >= 2 ? [cylX(-4, 3, 0.85, 4.8, 6.6, 'oak')] : []), ...gasLamp(7.1, 1.7, S), ...flowerpot(4.9, 1.9, 'flowerR'), ...flowerpot(4.9, 7, 'flowerW'));
  out.push(hedge(-7.8, -6.8, 2.6, 7.4, 2, S, { seed }), ...barrel(-7.3, -5.6), ...barrel(-7.2, -3.8)); return out;
}
const barrel = (x, y) => [P([x - 0.95, y - 0.95, -1, x + 0.95, y + 0.95, 2.4], (X, Y, Z) => Math.hypot(X - x, Y - y) < 0.72 + 0.2 * Math.sin(Math.max(0, Z) / 2.4 * Math.PI), (X, Y, Z) => (Math.abs(Z - 0.6) < 0.15 || Math.abs(Z - 1.8) < 0.15 ? 'castI' : Z > 2.2 ? 'cut' : 'bark'), (X, Y, Z, e) => (Z > 2.4 - e ? [0, 0, 1] : [X - x, Y - y, 0]))];
