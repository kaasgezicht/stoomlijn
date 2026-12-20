// Stage 2: where water goes, on a coarse grid (one cell per F tiles).
// A priority flood from the sea and the map edges gives every cell a downstream
// neighbour. Hollows in the land either stay as lakes or get an outlet carved through
// their rim (that cut becomes a canyon once the river is drawn). Flow is summed
// downstream; cells with enough flow are rivers.
import { fbm } from '../noise.js';

export const F = 4;                                // tiles per drainage cell
const EPS = 1e-3;                                  // minimum drop per cell along a flow path

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const hash01 = (s, i) => { let h = Math.imul(s ^ Math.imul(i, 2654435761), 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** Binary min-heap of cell indices ordered by key[i], ties by index (deterministic). */
class Heap {
  constructor(cap, key) { this.a = new Int32Array(cap); this.n = 0; this.key = key; }
  less(i, j) { const k = this.key, a = k[i], b = k[j]; return a < b || (a === b && i < j); }
  push(v) {
    const a = this.a; let i = this.n++;
    while (i > 0) { const p = (i - 1) >> 1; if (!this.less(v, a[p])) break; a[i] = a[p]; i = p; }
    a[i] = v;
  }
  pop() {
    const a = this.a, top = a[0], v = a[--this.n]; let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= this.n) break;
      if (c + 1 < this.n && this.less(a[c + 1], a[c])) c++;
      if (!this.less(a[c], v)) break;
      a[i] = a[c]; i = c;
    }
    a[i] = v; return top;
  }
}

/** Priority flood: filled water level per cell, its downstream cell, and the processing order. */
function flood(h, n, s) {
  const N = n * n, filled = new Float64Array(N), parent = new Int32Array(N).fill(-1), seen = new Uint8Array(N), order = new Int32Array(N);
  const heap = new Heap(N, filled);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = j * n + i;
    if (h[c] <= 0 || i === 0 || j === 0 || i === n - 1 || j === n - 1) { filled[c] = h[c]; seen[c] = 1; heap.push(c); }
  }
  let oi = 0;
  while (heap.n) {
    const c = heap.pop(); order[oi++] = c;
    const ci = c % n, cj = (c / n) | 0;
    for (const [dx, dy] of N8) {
      const x = ci + dx, y = cj + dy;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const k = y * n + x;
      if (seen[k]) continue;
      // irregular steps across flats, so paths there branch like real streams instead of running straight
      seen[k] = 1; filled[k] = Math.max(h[k], filled[c] + EPS * (0.2 + 4 * hash01(s, k))); parent[k] = c; heap.push(k);
    }
  }
  return { filled, parent, order };
}

/** Connected groups (4-neighbour) of cells where test(c) holds. Returns arrays of cells. */
function groups(n, test) {
  const N = n * n, mark = new Uint8Array(N), out = [];
  for (let c0 = 0; c0 < N; c0++) {
    if (mark[c0] || !test(c0)) continue;
    const cells = [c0]; mark[c0] = 1;
    for (let q = 0; q < cells.length; q++) {
      const c = cells[q], i = c % n;
      for (const k of [c - 1, c + 1, c - n, c + n]) {
        if (k < 0 || k >= N || mark[k] || (k === c - 1 && i === 0) || (k === c + 1 && i === n - 1) || !test(k)) continue;
        mark[k] = 1; cells.push(k);
      }
    }
    out.push(cells);
  }
  return out;
}

/**
 * Drainage for a map whose raw corner heights are H.
 * @returns {{ n, h, filled, parent, acc, lakeOf: Int32Array, lakes: {level:number, cells:number[]}[], riverMin: number }}
 */
export function drainage(H, size, s, g) {
  const vw = size + 1, n = size / F + 1, N = n * n;
  const h = new Float32Array(N);
  // the routing sees a little extra unevenness, so rivers on smooth slopes wander and join
  // instead of running side by side in straight lines
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = H[j * F * vw + i * F];
    h[j * n + i] = v > 0 ? v + (fbm(s + 61, i / 9, j / 9, 3) - 0.5) * 2.4 : v;
  }

  // 1. find hollows; keep some as lakes, carve an outlet for the rest
  let f = flood(h, n, s);
  const hollows = groups(n, c => h[c] > 0 && f.filled[c] - h[c] > 0.3);
  const lakeChance = g.lakes / 10;
  for (const cells of hollows) {
    let bottom = cells[0];
    for (const c of cells) if (h[c] < h[bottom]) bottom = c;
    let deep = 0;
    for (const c of cells) deep = Math.max(deep, f.filled[c] - h[c]);
    // deep hollows (the dug lake basins, mountain tarns) always hold water; shallow ones by chance
    const keep = g.lakes > 0 && (deep > 1.2 || hash01(s, bottom) < lakeChance * (cells.length >= 2 ? 1 : 0.4));
    if (keep) continue;
    let c = bottom, lvl = h[bottom];
    for (;;) {                                     // lower the path to the outlet until it runs downhill
      const p = f.parent[c];
      if (p < 0) break;
      lvl -= EPS;
      if (h[p] <= lvl) break;
      h[p] = lvl; c = p;
    }
  }

  // 2. final flow over the carved heights
  f = flood(h, n, s + 1);
  const acc = new Float32Array(N).fill(1);
  for (let oi = N - 1; oi >= 0; oi--) { const c = f.order[oi], p = f.parent[c]; if (p >= 0) acc[p] += acc[c]; }

  // 3. lakes: what the flood still fills
  const lakeOf = new Int32Array(N).fill(-1), lakes = [];
  for (const cells of groups(n, c => h[c] > 0 && f.filled[c] - h[c] > 0.4)) {
    let level = 0, deep = 0;
    for (const c of cells) { level = Math.max(level, f.filled[c]); deep = Math.max(deep, f.filled[c] - h[c]); }
    if (cells.length < 2 && deep < 1.5) continue;
    for (const c of cells) lakeOf[c] = lakes.length;
    lakes.push({ level, cells });
  }

  const riverMin = g.rivers ? 70 * Math.pow(1.32, 5 - g.rivers) : Infinity;

  // 4. river water levels: rivers cut down into the land (deeper in high ground, more with the
  //    Canyons slider), but always run downhill: never above what lies upstream of them
  const level = Float64Array.from(f.filled), kc = g.canyons / 10;
  for (let oi = 0; oi < N; oi++) {                 // outlets first, so a cell's downstream is done
    const c = f.order[oi], p = f.parent[c];
    if (acc[c] >= riverMin && h[c] > 0 && lakeOf[c] < 0) {
      const size = acc[c] >= riverMin * 4 ? 1 : 0.6;
      level[c] = f.filled[c] - kc * size * Math.min(12, f.filled[c] * 0.55);
    }
    if (p >= 0 && level[c] < level[p] + 1e-4) level[c] = level[p] + 1e-4;
  }
  return { n, h, filled: f.filled, level, parent: f.parent, acc, lakeOf, lakes, riverMin };
}
