// Farm buildings (PLAN §75): the barn in two looks (tarred boards under tiles, stone under slate), two tiles along x with its
// great doors on +y, a cart bay, a stack of straw under thatch beside it; fences of cleft oak with a gate now and then.
import { P, box, cylZ, hash } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { wallOf, pick, shell, bargeboard, gables } from './walls.js';
import { hedge, butt } from './garden.js';
import { roof } from './parts.js';

export function barn(v, S = 1, d = 0) {
  const stone = v === 1, b = { x0: -14.5, x1: 5.5, y0: -5.4, y1: 4.8 }, E = stone ? 9.6 : 10, R = E + 7, kind = stone ? 'rubble' : 'tar', cover = stone ? 'slate' : 'tile', yc = (b.y0 + b.y1) / 2, DX = -6;
  const slit = c => ({ t: 'case', c, z0: 4.4, w: 1, h: 2.4, glass: 'glassD', paint: 'oak', sill: stone ? 'ashlar' : false }), leaf = (u, z) => {      // the great doors: ledged and braced, hinges, a wicket
    const x = Math.abs(u - DX); if (x > 3.3 || z > 9.4) return x < 3.8 && z < 9.9 ? (stone ? 'ashlar' : 'oak') : undefined;
    if (x < 0.13) return 'tarD'; if (S >= 4 && x > 1.6 && (Math.abs(z - 2) < 0.14 || Math.abs(z - 7.4) < 0.14)) return 'castI';
    return S >= 2 && ((u + 60) % 0.75) < (S >= 4 ? 0.25 : 0.38) ? 'paintGd' : 'paintGo';
  };
  const extra = (q, u, z) => {
    if (q === 'r' || q === 'l') { const m = leaf(u, z); if (m) return m; }
    if (!stone && S >= 2 && q !== 'x' && (z > E - 0.6 && z < E)) return 'oak';
    if (q === 'f' && z > 10.2 && z < 13.6 && Math.abs(u - yc) < 1.2) return Math.abs(u - yc) > 0.95 || z > 13.3 ? 'oak' : S >= 4 && Math.abs(u - yc) < 0.13 ? 'tarD' : 'paintGo';      // the loft's door
    return undefined;
  };
  const wall = wallOf(S, { ...b, kind, home: false, plinth: [stone ? 0.6 : 1.6, stone ? 'rubbleD' : 'wallR'], corner: stone ? 'ashlar' : null, extra, on: { r: [slit(-12.4), slit(-10.8), slit(0.6), slit(3)], l: [slit(-12.4), slit(0.6), slit(3)], f: [slit(-3), slit(2.4)], b: [slit(-3), slit(2.4)] } });
  const out = [...shell({ ...b, z1: E, foot: -9 }, wall), ...gables(b, E, R, wall, 'x'), ...roof({ axis: 'x', c: yc, hw: 6.1, a: b.x0 - 0.6, b: b.x1 + 0.6, z0: E - 0.6, z1: R + 0.4, S, cover, crest: true })];
  for (const s of [-1, 1]) out.push(...bargeboard('x', yc, 6.1, s > 0 ? b.x1 + 0.5 : b.x0 - 0.5, E - 0.6, R + 0.45, S, { out: s, plain: true, m: 'oak' }));
  // the porch over the doors, a hoist, a weathervane, a cart wheel, sacks
  out.push(...roof({ axis: 'y', c: DX, hw: 4.6, a: yc + 1, b: b.y1 + 1.4, z0: E - 0.2, z1: R - 1.6, S, t: 0.6, cover, crest: false }), P([DX - 4, b.y1 - 1, E - 0.4, DX + 4, b.y1, R - 2], (X, Y, Z) => Z <= R - 2.2 - Math.abs(X - DX) * 1.15, stone ? 'rubble' : 'tar', () => [0, 1, 0]), ...bargeboard('y', DX, 4.6, b.y1 + 1.3, E - 0.2, R - 1.55, S, { plain: true, m: 'oak' }));
  out.push(box(b.x1, b.x1 + 2, yc - 0.2, yc + 0.2, 14.2, 14.6, 'oak'), ...(S >= 2 ? [cylY(b.x1 + 1.7, 13.9, 0.4, yc - 0.15, yc + 0.15, 'castI'), box(b.x1 + 1.9, b.x1 + 2.05, yc - 0.07, yc + 0.07, 9, 13.9, 'ash')] : []));
  const W = b.y1 + 0.35; out.push(P([-0.6, W, 0, 3.6, W + 0.35, 4.2], (X, Y, Z) => { const r = Math.hypot(X - 1.5, Z - 2.1), a = Math.atan2(Z - 2.1, X - 1.5); return r < 2.1 && (r > 1.7 || r < 0.45 || Math.abs(((a + 9) % (Math.PI / 5)) - Math.PI / 10) * r < (S >= 4 ? 0.14 : 0.3)); }, (X, Y, Z) => (Math.hypot(X - 1.5, Z - 2.1) > 1.9 ? 'castI' : 'oxideL'), () => [0, 1, 0]));
  if (pick(v + d, 2)) out.push(...butt(4.4, b.y1 + 1)); else out.push(box(3.8, 5.2, b.y1 + 0.1, b.y1 + 1, -1, 1.3, 'blind'), box(4, 4.9, b.y1 + 0.2, b.y1 + 0.9, 1.3, 2.4, 'blind'));
  // the straw stack: square, built out to its eaves, thatched; a ladder against it
  const cx = 11, r = z => 3.3 + z * 0.09; out.push(P([cx - 4.4, -4.6, -3, cx + 4.4, 4.2, 6], (X, Y, Z) => { const q = r(Z), x = Math.abs(X - cx), y = Math.abs(Y + 0.2); return x < q && y < q && x + y < q * 1.75; }, 'straw'), P([cx - 4.6, -4.8, 5.6, cx + 4.6, 4.4, 11.4], (X, Y, Z) => { const t = 11.2 - Math.hypot(X - cx, Y + 0.2) * (Math.max(Math.abs(X - cx), Math.abs(Y + 0.2)) < 0.1 ? 1 : 1.15); return Z <= t; }, (X, Y, Z) => (S >= 2 && Math.abs(((Z + 40) % 1.6) - 0.8) < 0.14 && Math.hypot(X - cx, Y) > 1 ? 'thatchVd' : hash(Math.floor(Math.atan2(Y, X - cx) * 9), Math.floor(Z / 2)) < 0.25 ? 'thatchVd' : 'thatchVl'), (X, Y) => [(X - cx) * 0.4, (Y + 0.2) * 0.4, 0.9]), cylZ(cx, -0.2, 0.3, 10.6, 12, 'thatchVd'));
  if (S >= 2) { for (const x of [cx - 1.6, cx - 0.4]) out.push(P([x, 2.6, 0, x + 0.25, 5.2, 7.6], (X, Y, Z) => Math.abs(Y - 5 + Z * 0.23) < 0.16, 'cut')); for (let z = 0.8; z < 7; z += 0.9) out.push(box(cx - 1.6, cx - 0.2, 4.85 - z * 0.23, 5.1 - z * 0.23, z, z + 0.22, 'cut')); }
  out.push(hedge(-14, -9.8, 5.6, 6.6, 0.8, S, { seed: 3 }));
  return out;
}

/** A piece of fence one tile long along x: cleft posts, three rails (two at 1x). */
export function fencePiece(v = 0, S = 1) {
  const out = [], w = S >= 2 ? 0.35 : 0.5, rails = S >= 2 ? [1.5, 3, 4.5] : [2.4, 4.5];
  for (const x of [-5.4, 0, 5.4]) out.push(box(x - w, x + w, -w, w, -3, 5.6 + (S >= 4 ? 0.3 * Math.sin(x * 3) : 0), 'oak'));
  for (const z of rails) out.push(P([-8, w - 0.1, z - 0.4, 8, w + (S >= 2 ? 0.2 : 0.5), z + 0.4], (X, Y, Z) => Math.abs(Z - z - (S >= 4 ? 0.12 * Math.sin(X * 0.9 + z * 5) : 0)) < (S >= 2 ? 0.26 : 0.4), 'timberL', () => [0, 1, 0]));
  return out;
}
