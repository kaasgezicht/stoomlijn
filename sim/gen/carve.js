// Stage 3: rivers at tile scale, and the valleys and canyons they cut.
// River courses follow the coarse drainage, smoothed into curves through jittered cell
// centres; their water level falls along the course. Every corner then sinks towards
// the nearest river's level by a profile: a wide gentle valley, or (with the Canyons
// slider up) a narrow floor between steep walls.
import { valueNoise } from '../noise.js';
import { F } from './water.js';

const hash01 = (s, i) => { let h = Math.imul(s ^ Math.imul(i, 2246822519), 3266489917); h ^= h >>> 15; h = Math.imul(h, 668265263); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const DMAX = 48;                                   // tiles: no corner further than this from a river is changed

/**
 * Draw the rivers into per-tile arrays.
 * @returns {{ river: Uint8Array, level: Float32Array, dir: Uint8Array }}  river[t] = 1 for river tiles;
 *   level[t] its water level; dir[t] its flow direction 0..7 (k * 45 degrees from +x towards +y)
 */
export function drawRivers(dr, size, s) {
  const { n, level: filled, parent, acc, lakeOf, h, riverMin } = dr;   // filled = river water levels
  const river = new Uint8Array(size * size), level = new Float32Array(size * size).fill(Infinity), dir = new Uint8Array(size * size);
  if (!Number.isFinite(riverMin)) return { river, level, dir };
  const isRiver = c => acc[c] >= riverMin && h[c] > 0 && lakeOf[c] < 0;
  const hasChild = new Uint8Array(n * n);
  for (let c = 0; c < n * n; c++) if (isRiver(c) && parent[c] >= 0) hasChild[parent[c]] = 1;
  const pos = c => {
    const i = c % n, j = (c / n) | 0;
    if (!isRiver(c) || i === 0 || j === 0 || i === n - 1 || j === n - 1) return [i * F, j * F];
    return [i * F + (hash01(s, c) - 0.5) * F * 0.7, j * F + (hash01(s + 1, c) - 0.5) * F * 0.7];
  };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  const stamp = (px, py, r, lv, dx = 1, dy = 0) => {
    const d8 = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    const x0 = Math.max(0, Math.floor(px - r - 0.5)), x1 = Math.min(size - 1, Math.floor(px + r - 0.5));
    const y0 = Math.max(0, Math.floor(py - r - 0.5)), y1 = Math.min(size - 1, Math.floor(py + r - 0.5));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const dx = tx + 0.5 - px, dy = ty + 0.5 - py;
      if (dx * dx + dy * dy > r * r) continue;
      const t = ty * size + tx;
      river[t] = 1; if (lv <= level[t]) { level[t] = lv; dir[t] = d8; }
    }
  };
  // quadratic curve a -> b with control point k, water level la -> lb
  const curve = (a, k, b, la, lb, r) => {
    const len = Math.hypot(k[0] - a[0], k[1] - a[1]) + Math.hypot(b[0] - k[0], b[1] - k[1]);
    const steps = Math.max(1, Math.ceil(len / 0.35));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      const tx = 2 * u * (k[0] - a[0]) + 2 * t * (b[0] - k[0]), ty = 2 * u * (k[1] - a[1]) + 2 * t * (b[1] - k[1]);
      stamp(u * u * a[0] + 2 * u * t * k[0] + t * t * b[0], u * u * a[1] + 2 * u * t * k[1] + t * t * b[1], r, la + (lb - la) * t, tx, ty);
    }
  };

  for (let c = 0; c < n * n; c++) {
    if (!isRiver(c)) continue;
    const p = parent[c], r = acc[c] >= riverMin * 16 ? 1.5 : acc[c] >= riverMin * 4 ? 1.05 : 0.6;
    const pc = pos(c);
    if (p < 0) { stamp(pc[0], pc[1], r, filled[c]); continue; }
    const pp = pos(p), m1 = mid(pc, pp), l1 = (filled[c] + filled[p]) / 2;
    if (!hasChild[c]) curve(pc, mid(pc, m1), m1, filled[c], l1, r);              // the source
    const g = parent[p];
    if (isRiver(p) && g >= 0) curve(m1, pp, mid(pp, pos(g)), l1, (filled[p] + filled[g]) / 2, r);
    else curve(m1, mid(m1, pp), pp, l1, Math.min(l1, Math.max(0, filled[p])), r);  // into the sea or a lake
  }
  return { river, level, dir };
}

/**
 * Sink corners towards nearby rivers (valleys and canyons). Changes H in place.
 * @param {Float32Array} H  corner heights  @param {{river, level}} rv from drawRivers
 */
export function carveValleys(H, size, s, g, rv) {
  const vw = size + 1, V = vw * vw;
  const dist = new Float32Array(V).fill(1e9), lvl = new Float32Array(V).fill(Infinity);
  // sources: the corners of river tiles, at the lowest level of the tiles they touch
  for (let ty = 0; ty < size; ty++) for (let tx = 0; tx < size; tx++) {
    const t = ty * size + tx;
    if (!rv.river[t]) continue;
    const L = rv.level[t];
    for (const k of [ty * vw + tx, ty * vw + tx + 1, (ty + 1) * vw + tx, (ty + 1) * vw + tx + 1]) {
      dist[k] = 0; if (L < lvl[k]) lvl[k] = L;
    }
  }
  // two-pass chamfer distance transform, carrying the nearest river's level along
  const D1 = 1, D2 = Math.SQRT2;
  const relax = (k, j, d) => { const nd = dist[j] + d; if (nd < dist[k]) { dist[k] = nd; lvl[k] = lvl[j]; } };
  for (let y = 0; y < vw; y++) for (let x = 0; x < vw; x++) {
    const k = y * vw + x;
    if (x > 0) relax(k, k - 1, D1);
    if (y > 0) { relax(k, k - vw, D1); if (x > 0) relax(k, k - vw - 1, D2); if (x < vw - 1) relax(k, k - vw + 1, D2); }
  }
  for (let y = vw - 1; y >= 0; y--) for (let x = vw - 1; x >= 0; x--) {
    const k = y * vw + x;
    if (x < vw - 1) relax(k, k + 1, D1);
    if (y < vw - 1) { relax(k, k + vw, D1); if (x < vw - 1) relax(k, k + vw + 1, D2); if (x > 0) relax(k, k + vw - 1, D2); }
  }
  const kc = g.canyons / 10;
  for (let y = 0; y < vw; y++) for (let x = 0; x < vw; x++) {
    const k = y * vw + x, d = dist[k];
    if (d > DMAX) continue;
    const dd = d * (0.7 + 0.6 * valueNoise(s + 41, x / 30, y / 30));
    const valley = dd * 0.32, canyon = dd <= 1.2 ? 0 : (dd - 1.2) * 2.6;
    const top = lvl[k] + valley * (1 - kc) + canyon * kc;
    if (H[k] > top) H[k] = top;
  }
}
