// The iron mine (PLAN §25, §45, §77): a drift into a cliff with veins of ore, its stone portal, the incline up to the bunker, the
// crusher house and the hut of the man at the winch. Moving parts: models/bulk/, places in layout.js.
import { P, box, bar, both, cylZ, hash, hall, vent, sign, heap, barrel, wallLamp, flywheel, thin, win, tubway, bunker } from './parts.js';
import { roof, boards } from '../parts.js';
import { cylX } from '../../../render/voxel.js';
import { MINE, TUB_Z, BUNKER_Z } from '../../bulk/layout.js';

const { shaft: { x: ax, y: ay }, bunker: B } = MINE.ironmine, HX = 56, BACK = -32;

/** The cliff behind it: ledges of cracked rock falling towards the crusher, veins of ore, turf on top. */
export function cliff(S) {
  const x1 = 28, top = x => 26 - 16 * Math.max(0, Math.min(1, (x + 32) / 58)) ** 0.9 + 1.6 * Math.sin(x * 0.31) + 1.2 * (hash(Math.floor(x / 5) + 90, 2) - 0.5), ledge = 4.6;
  const block = (x, z) => { const r = Math.floor((z + 1.4 * Math.sin(x * 0.17)) / ledge), l = 5 + 4 * hash(r, 17), b = Math.floor((x + 80 + hash(r, 5) * 7) / l); return [r, b, hash(b * 7 + 1, r * 5 + 3), ((x + 80 + hash(r, 5) * 7) / l - b) * l, l]; };
  const face = (x, z) => { const [r, , n, u, l] = block(x, z); return BACK + (x < ax + 6 ? 13.4 : 10.4) - 1.7 * r + 2 * n - (Math.min(u, l - u) < 0.5 ? 0.9 : 0); };
  const vein = (x, z) => Math.abs(z - 11 - 5 * Math.sin(x * 0.07) - 0.16 * x) < 0.9 + 0.8 * hash(Math.floor(x / 2.5), 4) || Math.abs(z - 3 - 2.4 * Math.sin(x * 0.11 + 2)) < 0.7 * hash(Math.floor(x / 3), 8);
  const end = (Y, Z) => { const [r, , n, u, l] = block(Y + 200, Z); return -HX + 0.7 * r + 1.6 * n + (Math.min(u, l - u) < 0.5 ? 0.8 : 0); };          // its end is broken rock too
  return [P([-HX, BACK, -2, x1, BACK + 16, 29], (X, Y, Z) => Z <= top(X) - (Y - BACK) * 0.1 && X >= end(Y, Z) && Y <= Math.max(BACK + 2, face(X, Z)), (X, Y, Z) => {
    const t = top(X) - (Y - BACK) * 0.1; if (Z > t - 0.9 - 0.6 * hash(Math.floor(X / 1.5), 7)) return 'hedge'; if (vein(X < end(Y, Z) + 0.6 ? Y * 1.3 : X, Z)) return S >= 2 && hash(Math.floor(X / 1.5), Math.floor(Z / 1.5)) < 0.3 ? 'oreVd' : 'oreV';
    const [, , n] = X < end(Y, Z) + 0.6 ? block(Y + 200, Z) : block(X, Z); return n < 0.28 ? 'cliffD' : n > 0.76 ? 'cliffL' : 'cliff'; }),
  ...[[-20, 3], [-2, 2.2], [9, 1.6], [22, 1.4]].map(([x, r], k) => P([x - r * 1.4, BACK + 10, -1, x + r * 1.4, BACK + 10 + r * 2.4, r * 1.3], (X, Y, Z) => ((X - x) / (r * 1.4)) ** 2 + ((Y - BACK - 10 - r * 1.1) / (r * 1.2)) ** 2 + (Z / (r * 1.3)) ** 2 <= 1 && X - x + Z < r * 1.5, () => (k & 1 ? 'cliffL' : 'cliff')))];
}

/** The mouth of the drift: an arch of dressed stone in front of the rock, timber sets going in, lamps, a date. */
export function portal(S) {
  const f = ax + 3.4, rise = 7.4, half = 4.4, arch = u => rise + 4.2 * Math.sqrt(Math.max(0, 1 - (u / half) ** 2));
  const hole = (Y, Z) => Math.abs(Y - ay) < half && Z < arch(Y - ay), say = (Y, Z) => Math.abs(Z - 16.4) < 1.3 && Math.abs(Y - ay) < 3.4;
  const out = [P([f - 3, ay - 9.4, -2, f, ay + 9.4, 18.4], (X, Y, Z) => !(Z > 0 && hole(Y, Z)), (X, Y, Z) => { const u = Math.abs(Y - ay), r = Math.hypot(u / half, Math.max(0, Z - rise) / 4.2);
    if (Z > 0 && ((Z > rise && r < 1.32) || (Z <= rise && u < half + 1.2))) { const a = Z > rise ? Math.atan2(Z - rise, Y - ay) * 5 : Z; return u < 0.8 && Z > rise + 3 ? 'ashlar' : S >= 4 && ((a + 40) % 1.4) < 0.25 ? 'ashlarD' : 'ashlar'; }
    if (S >= 2 && say(Y, Z)) return 'ashlar'; const k = Math.floor((Z + 20) / 1.7), b = Math.floor((Y + 60) / 2.6 + (k & 1) * 0.5), n = hash(b, k); return S >= 4 && (((Z + 20) % 1.7) < 0.25) ? 'rubbleD' : n < 0.25 ? 'rubbleD' : n > 0.8 ? 'rubbleL' : 'rubble'; }, () => [1, 0, 0]),
  box(f - 3.4, f + 0.6, ay - 10, ay + 10, 18.4, 19.4, 'ashlar'), box(f - 3, f, ay - 1.6, ay + 1.6, 19.4, 20.6, 'ashlar'), ...both(d => [box(f - 1, f + 1.4, ay + d * 8.2 - 1.2, ay + d * 8.2 + 1.2, -2, 17, 'rubble'), box(f - 1.2, f + 1.7, ay + d * 8.2 - 1.5, ay + d * 8.2 + 1.5, 16.6, 17.4, 'ashlar')])];
  // the dark inside and the sets that hold it
  out.push(box(f - 13, f - 12, ay - 5, ay + 5, 0, 13, 'soot'), box(f - 13, f - 3, ay - 5, ay + 5, -1, 0.6, 'soilD')); for (const x of [f - 5.6, f - 9]) out.push(...both(d => [box(x - 0.5, x + 0.5, ay + d * 4 - 0.5, ay + d * 4 + 0.5, 0, 9, 'timberL')]), box(x - 0.5, x + 0.5, ay - 4.6, ay + 4.6, 9, 10, 'timberL'));
  // rock over and beside it, so that it goes into the hill
  const hump = (X, Y) => 22.4 - ((X - f + 9) / 11) ** 2 * 3 - ((Y - ay) / 12) ** 2 * 7 + 1.4 * (hash(Math.floor(X / 3), Math.floor(Y / 3)) - 0.5);
  const lump = (u, z) => { const r = Math.floor((z + Math.sin(u * 0.4)) / 3.8), l = 3.6 + 3 * hash(r, 23), q = (u + 90 + hash(r, 9) * 6) / l, b = Math.floor(q); return [hash(b * 5 + 1, r * 7 + 2), Math.min(q - b, b + 1 - q) * l, r]; };
  const cut = (u, z) => { const [n, e, r] = lump(u, z); return 0.9 * r + 1.8 * n + (e < 0.45 ? 0.8 : 0); };
  out.push(P([-HX, ay - 10.6, -2, f - 3, ay + 11, 25], (X, Y, Z) => Z < hump(X, Y) && !(X > f - 12.4 && Math.abs(Y - ay) < 5 && Z < 13) && X > -HX + cut(Y + 40, Z) && Y < ay + 11 - cut(X, Z), (X, Y, Z) => { if (Z > hump(X, Y) - 0.9 - 0.6 * hash(Math.floor(X / 1.5), Math.floor(Y / 1.5))) return 'hedge'; const side = X - (-HX + cut(Y + 40, Z)) < ay + 11 - cut(X, Z) - Y, u = side ? Y + 40 : X, [n] = lump(u, Z); if (Math.abs(Z - 9 - 3 * Math.sin(u * 0.21)) < 0.5 + 0.9 * hash(Math.floor(u / 2), 4)) return S >= 2 && hash(Math.floor(u / 1.5), Math.floor(Z / 1.5)) < 0.3 ? 'oreVd' : 'oreV'; return n < 0.28 ? 'cliffD' : n > 0.76 ? 'cliffL' : 'cliff'; }));
  for (const s of [-1.8, 1.45]) out.push(box(f - 12, ax + 5, ay + s, ay + s + 0.35, 0.5, S >= 4 ? 0.95 : 1.1, 'castI')); if (S >= 2) { const t = 0.3; for (const d of [-1, 1]) out.push(box(f, f + 1, ay + d * 6 - t, ay + d * 6 + t, 11.4, 11.9, 'castI'), box(f + 0.5, f + 1.4, ay + d * 6 - 0.45, ay + d * 6 + 0.45, 10.2, 11.4, 'lamp')); }
  return [...out, heap(S, -46, 1.4, 5.4, 4.6, 'ore', 'oreV', 2)];
}
export const way = S => tubway(S, ax + 3.6, 2, B.x0 + 2, TUB_Z, ay);
/** The crusher house: brick to the sills, ribbed iron above, its wheel turning outside, the stones let in from the bank. */
export function crusher(S) {
  const b = { x0: -7, x1: 17, y0: -25, y1: -17.6 }, H = 10.4, ribs = (q, u, z) => (z > 3 && z < H ? (z < 3.4 ? 'ashlar' : undefined) : undefined), w = c => win(c, 3.8, 2.2, 4, { head: 'stone' });
  return [...hall(S, { ...b, H, R: 4.4, kind: 'dark', extra: ribs, corner: 'ashlar', on: { r: [w(-4.4), { t: 'door', c: -0.4, w: 2.8, h: 7, paint: 'oxide', plank: true }, w(14)], f: [w(-21.3)], b: [w(-21.3)] }, bands: [[H - 1.6, H - 1.1, 'wallY'], [H - 0.5, H, 'ashlar']] }), ...flywheel(S, 7.6, b.y1 + 0.4, 4.6, 4, { m: 'paintM', w: 0.7 }), ...vent(S, 1, 9, (b.y0 + b.y1) / 2, H + 4.6, 1.1, 1.5), cylZ(13.6, -21.3, thin(S, 0.7), H + 2, 23, 'soot'), cylZ(13.6, -21.3, 1.1, 22.2, 23, 'castI'), ...wallLamp(S, 2.2, b.y1 + 0.2, 7.8), ...barrel(S, -8.6, -18.4)];
}
/** The bunker for ore, its chutes, and the winch man's hut on stilts beside it. */
export function hopper(S) {
  const out = bunker(S, B, { m: 'oxide', fill: 'ore', name: 'IRON ORE'.slice(0, 4) }), x = [B.x1 - 8, B.x1 - 1], y = [B.y0 - 7, B.y0 - 0.8], z = TUB_Z + 1;
  for (const u of [B.x0 + 5, (B.x0 + B.x1) / 2, B.x1 - 5]) out.push(bar([u, B.y1 + 0.2, BUNKER_Z + 2.4], [u, B.y1 + 3.6, BUNKER_Z - 1.6], 1.2, 'castI'), box(u - 1.6, u + 1.6, B.y1 + 0.5, B.y1 + 1, BUNKER_Z + 1, BUNKER_Z + 4, 'steelg'));
  for (const u of x) for (const v of y) out.push(box(u - 0.5, u + 0.5, v - 0.5, v + 0.5, -1, z, 'timberL'), box(u - 1, u + 1, v - 1, v + 1, -1, 0.9, 'ashlar')); for (const v of y) out.push(bar([x[0], v, 2], [x[1], v, z - 2], thin(S, 0.3), 'timberD'), bar([x[1], v, 2], [x[0], v, z - 2], thin(S, 0.3), 'timberD'));
  const pane = (u, a, b, v) => v > 2.4 && v < 5.2 && u > a + 0.7 && u < b - 0.7, bars = u => ((u + 60) % 1.75) < (S >= 4 ? 0.25 : 0.4), h = 6.6;
  out.push(box(x[0] - 0.8, x[1] + 0.8, y[0] - 0.8, y[1] + 0.8, z - 0.8, z, 'timberD'), box(x[0] - 0.4, x[1] + 0.4, y[0] - 0.4, y[1] + 0.4, z, z + h, (X, Y, Z) => { const v = Z - z, side = Math.min(y[1] + 0.4 - Y, Y - y[0] + 0.4) < Math.min(x[1] + 0.4 - X, X - x[0] + 0.4), u = side ? X : Y, [a, b] = side ? x : y; return pane(u, a, b, v) ? (S >= 2 && (bars(u) || Math.abs(v - 3.9) < 0.14) ? 'paintW' : 'glass') : boards(v, S, 'wboard', 1); }), ...roof({ axis: 'x', c: (y[0] + y[1]) / 2, hw: 4.4, a: x[0] - 1.2, b: x[1] + 1.2, z0: z + h - 0.3, z1: z + h + 2.8, S, cover: 'slate' }));
  return out;
}
