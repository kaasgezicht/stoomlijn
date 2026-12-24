// Snow and ice (PLAN §93). How much of both there is at each step of the year, where snow lies on the land, and how it lies on whatever stands
// there. A sprite is drawn once, with a byte a pixel that says from how much snow on it is white, and how light it is then: so when
// snow falls or melts nothing is made anew, only coloured. Pure JS (workers, Node tests).
import { C, hash } from './voxel.js';
import { smooth } from './terrainfx.js';

export const SNOW = ['#6f7d92', '#8e9cb0', '#b4c0d0', '#d4dde8', '#eef2f7', '#ffffff'].map(C);
export const ICE_GROUND = 13, ICE = ['#54778f', '#6d91a6', '#87abbd', '#a0c2d0', '#bbd6e0', '#dcecf1'].map(C);      // a ground of its own for the closer zooms, no ground of the map
// by step of half a month from the first of December (18): it falls, lies for weeks, and thaws
const LIES = { 18: 0.4, 19: 0.85, 20: 1, 21: 1, 22: 0.75, 23: 0.3 }, FROZEN = { 19: 0.45, 20: 1, 21: 1, 22: 1, 23: 0.4 };
/** How much snow lies (0..1), and how much of the lakes is frozen, at a step of the year (none: summer). */
export const coverAt = stage => LIES[stage] || 0;
export const iceAt = stage => FROZEN[stage] || 0;
/** A number for all that snow and ice change about a chunk's image: the same number, the same picture. */
export const snowStep = stage => Math.round(coverAt(stage) * 20) * 32 + Math.round(iceAt(stage) * 20);

/** Soft patches in world units, large with small ones in them, evenly spread over 0..1 (so a third of the land lies below 1/3), from a table that comes again after 32 tiles. */
const N = 512, CELLS = [[64, 0.42], [17.07, 0.38], [5.02, 0.2]]; let table = null;
function make() {
  const v = new Float32Array(N * N);
  CELLS.forEach(([cell, part], s) => {
    const n = Math.round(N / cell), at = (i, j) => hash((i % n) + s * 97 + 5, (j % n) + s * 31), soft = a => a * a * (3 - 2 * a);
    for (let y = 0; y < N; y++) for (let x = 0, w = y * n / N, j = Math.floor(w), b = soft(w - j); x < N; x++) { const u = x * n / N, i = Math.floor(u), a = soft(u - i); v[y * N + x] += part * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); }
  });
  const BINS = 2048, n = new Uint32Array(BINS + 2); for (const c of v) n[Math.floor(c * BINS) + 1]++; for (let i = 0; i < BINS; i++) n[i + 1] += n[i];
  for (let k = 0; k < v.length; k++) { const c = v[k] * BINS, i = Math.floor(c); v[k] = (n[i] + (n[i + 1] - n[i]) * (c - i)) / v.length; }
  return table = v;
}
export function drift(X, Y) {
  const t = table || make(), x = Math.floor(X), y = Math.floor(Y), a = X - x, b = Y - y, i = x & N - 1, j = x + 1 & N - 1, p = (y & N - 1) * N, q = (y + 1 & N - 1) * N;
  return (t[p + i] * (1 - a) + t[p + j] * a) * (1 - b) + (t[q + i] * (1 - a) + t[q + j] * a) * b;
}
/** The same, quicker and in whole units: for shades. */
export const rough = (X, Y) => (table || make())[(Math.floor(Y) & N - 1) * N + (Math.floor(X) & N - 1)];
/** How far inside the snow a point of the land lies (0 or less: none there). worn: how much is trodden or blown away there; Z: high land gets more. */
export function depthAt(cover, X, Y, Z = 0, worn = 0) {
  if (!(cover > 0)) return 0; const c = cover + (Z > 64 ? Math.min(0.35, (Z - 64) / 400) : 0) - worn; return c >= 1 ? 1 : c <= 0 ? c : c - drift(X, Y);      // all of it, or none: no need to look
}
export const snowy = (cover, X, Y, Z, worn) => depthAt(cover, X, Y, Z, worn) > 0;

/** How the top of stone, wood or iron looks at a point: a white, or 0 where it is bare. */
export const capAt = (cover, X, Y, dark, li = 1) => (cover && snowy(cover, X, Y, 0, 0.12) ? SNOW[dark ? 1 : li > 0.85 ? 4 : 3] : 0);

const NEVER = 30;
/** The byte of a pixel: from which cover (0..1, more: never) it is white, and which colour of SNOW it has then (0..5). */
export const byteOf = (from, tone) => { const n = Math.ceil(Math.max(0, from) * NEVER); return n > NEVER ? 0 : (n + 1) << 3 | Math.max(0, Math.min(5, Math.round(tone))); };
const whites = new WeakMap();
/** A sprite (with `snow`, a byte a pixel) as it looks under so much snow; without any it is itself. */
export function white(spr, cover) {
  if (!cover || !spr.snow) return spr; const had = whites.get(spr); if (had?.cover === cover) return had.spr;
  const { col, snow } = spr, out = col.slice(), n = Math.floor(cover * NEVER + 1e-6) + 1; for (let k = 0; k < out.length; k++) { const b = snow[k]; if (b && b >> 3 <= n) out[k] = SNOW[b & 7]; }
  const s = { ...spr, col: out }; whites.set(spr, { cover, spr: s }); return s;
}
const nights = new WeakMap();
/** A sprite in the shadow of the land, f(colour): kept with it. */
export function dimmed(spr, f) { let s = nights.get(spr); if (!s) nights.set(spr, s = { ...spr, col: spr.col.map(c => (c ? f(c) : 0)) }); return s; }

let live = 0;
/** The snow on what the page itself draws (stations, still machines, the track): set with the year (render/worldview.js). */
export const setSnow = stage => { live = coverAt(stage); };
export const snowNow = () => live;
/** Snow on a cell of a field (its height, colours, light): it fills the furrows, and what stands high looks out. */
export function onCell(cell, X, Y, cover) { if (!cover || !snowy(cover, X, Y, 0, Math.min(0.5, cell[0] * 0.2))) return cell; return [Math.max(0.3, cell[0] * 0.75), 14, 2.7 + (cell[2] - 2.6) * 0.45 + (smooth(X / 5, Y / 5) - 0.5) * 0.8]; }
