// Stage 1 of the generator: the raw height field at every tile corner, in levels
// (float; 0 is the coast, below 0 is sea). Land shape and mountain-range masks vary
// slowly, so they are computed on a coarse grid and interpolated; hills, ridges and
// detail are computed per corner.
import { fbm, ridged, valueNoise } from '../noise.js';

const COARSE = 8;                                  // tiles per coarse cell for slow fields
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How much land (>0) or sea (<0) at map fraction (u, v): the map shape. */
function landAt(shape, s, u, v, water) {
  const wu = u + (fbm(s + 11, u * 3, v * 3, 3) - 0.5) * 0.3, wv = v + (fbm(s + 12, u * 3, v * 3, 3) - 0.5) * 0.3;
  const r = Math.hypot(wu - 0.5, wv - 0.5) * 2;               // 0 at the centre, 1 at the edge's middle
  if (shape === 'continent') {
    const n = fbm(s + 13, u * 2.5, v * 2.5, 4);
    let m = 0.8 * (1 - r * r * 1.1) + (n - 0.5) * 1.2 - (water - 5) * 0.07;
    // islands off the coast, but not right at the map edge
    const isl = (fbm(s + 14, u * 10, v * 10, 3) - 0.64 - water * 0.006) * 2.4 * smoothstep(0.55, 0.9, r) * (1 - smoothstep(1.15, 1.35, r));
    return Math.max(m, isl);
  }
  if (shape === 'islands') {
    const n = fbm(s + 15, u * 6, v * 6, 4);
    return (n - 0.52 - (water - 5) * 0.02) * 2.6 - Math.max(0, r - 0.85) * 2;
  }
  // inland: land to every edge; sea only as inland seas when water is high
  const n = fbm(s + 16, u * 3, v * 3, 4);
  return 0.45 + (n - 0.5) * 1.4 - water * 0.045;
}

const hash01 = (s, i) => { let h = Math.imul(s ^ Math.imul(i, 2654435761), 1103515245); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/**
 * Lake basins: on a grid of sites (one per ~72 tiles, more often with the Lakes slider),
 * a bowl is dug below the ground's average there and a low rim raised around it, so the
 * basin holds water even on sloping land. The drainage stage then finds it as a lake.
 */
function digBasins(H, size, s, g, cLand, cw, C) {
  if (!g.lakes) return;
  const vw = size + 1, cell = 72, nc = Math.ceil(size / cell), chance = g.lakes * 0.07 - 0.05;
  for (let cj = 0; cj < nc; cj++) for (let ci = 0; ci < nc; ci++) {
    const id = cj * 4096 + ci;
    if (hash01(s + 71, id) >= chance) continue;
    const R = 5 + hash01(s + 72, id) * (6 + g.lakes * 0.9), rim = 4 + R * 0.4;
    const cx = (ci + 0.2 + 0.6 * hash01(s + 73, id)) * cell, cy = (cj + 0.2 + 0.6 * hash01(s + 74, id)) * cell;
    if (cx - 2 * R - rim < 2 || cy - 2 * R - rim < 2 || cx + 2 * R + rim > size - 2 || cy + 2 * R + rim > size - 2) continue;
    if (cLand[Math.round(cy / C) * cw + Math.round(cx / C)] < 0.15) continue;      // not in or near the sea
    // the ground's average height over the bowl
    let sum = 0, cnt = 0;
    for (let y = Math.ceil(cy - R); y <= cy + R; y += 2) for (let x = Math.ceil(cx - R); x <= cx + R; x += 2) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) { sum += H[y * vw + x]; cnt++; }
    }
    if (!cnt) continue;
    const base = sum / cnt, depth = 1.5 + hash01(s + 75, id) * 2;
    if (base < 1.5) continue;
    // an irregular, stretched outline: a turned ellipse with a wobbly edge
    const ang = hash01(s + 76, id) * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), stretch = 1 + hash01(s + 77, id) * 0.8;
    for (let y = Math.floor(cy - 2 * R - rim); y <= cy + 2 * R + rim; y++) for (let x = Math.floor(cx - 2 * R - rim); x <= cx + 2 * R + rim; x++) {
      const dx = x - cx, dy = y - cy, u = (dx * ca + dy * sa) / stretch, v = (dy * ca - dx * sa) * Math.sqrt(stretch);
      const wob = 0.75 + 0.5 * valueNoise(s + 78 + id, x / (R * 0.45), y / (R * 0.45));
      const k = y * vw + x, d = Math.hypot(u, v) / (R * wob);
      if (d <= 1) H[k] = Math.min(H[k], base - depth * (1 - d * d * 0.6));            // the bowl
      else {
        const t = (d - 1) * R / rim;                                                  // 0 at the shore .. 1 outside
        if (t < 1) H[k] = Math.max(H[k], base + 0.9 + (H[k] - base - 0.9) * t * t);    // the rim, fading into the land
      }
    }
  }
}

/**
 * Raw corner heights for a size x size map.
 * @param {number} size  @param {number} s integer seed  @param {object} g generator settings
 * @param {(f: number) => void} progress  called with 0..1
 * @returns {{ H: Float32Array, land: Float32Array, mtn: Float32Array }}  per corner (size+1)^2;
 *          land = the shape value, mtn = the mountain-range mask (for ground types later)
 */
export function heightField(size, s, g, progress = () => {}) {
  const vw = size + 1, cw = Math.ceil(size / COARSE) + 2;
  // coarse slow fields
  const cLand = new Float32Array(cw * cw), cMtn = new Float32Array(cw * cw);
  const mThresh = 0.62 - g.mountains * 0.032;      // 0 -> rare ranges, 10 -> ranges everywhere
  for (let j = 0; j < cw; j++) for (let i = 0; i < cw; i++) {
    const x = i * COARSE, y = j * COARSE, k = j * cw + i;
    const m = landAt(g.shape, s, x / size, y / size, g.water);
    cLand[k] = m;
    const rangeN = fbm(s + 21, x / 380, y / 380, 3);
    cMtn[k] = g.mountains ? smoothstep(mThresh, mThresh + 0.16, rangeN) * smoothstep(-0.05, 0.3, m) : 0;
  }
  const lerp2 = (arr, x, y) => {
    const fx = x / COARSE, fy = y / COARSE, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, k = j * cw + i;
    return (arr[k] * (1 - a) + arr[k + 1] * a) * (1 - b) + (arr[k + cw] * (1 - a) + arr[k + cw + 1] * a) * b;
  };

  const H = new Float32Array(vw * vw), land = new Float32Array(vw * vw), mtn = new Float32Array(vw * vw);
  const hillAmp = 0.2 + g.hills * 0.4;              // levels
  const mtnAmp = 9 + g.mountains * 2.3;             // levels on top of the land
  const terr = Math.max(0, g.canyons - 5) / 5 * 0.8;  // how much plateaus step into terraces
  for (let y = 0; y < vw; y++) {
    for (let x = 0; x < vw; x++) {
      const k = y * vw + x, m = lerp2(cLand, x, y), mm = lerp2(cMtn, x, y);
      let h = m * 11;                                                       // coastal plain rising inland
      const onLand = smoothstep(-0.15, 0.1, m);
      h += ((fbm(s + 31, x / 30, y / 30, 4) - 0.5) * 2 * hillAmp + (valueNoise(s + 32, x / 9, y / 9) - 0.5) * (0.3 + g.hills * 0.09)) * (0.3 + 0.7 * onLand);
      if (mm > 0.001) {
        const wx = x + (valueNoise(s + 33, x / 70, y / 70) - 0.5) * 60, wy = y + (valueNoise(s + 34, x / 70, y / 70) - 0.5) * 60;
        const r = ridged(s + 35, wx / 95, wy / 95, 5);
        h += mm * (2.5 + Math.pow(r, 1.6) * mtnAmp);
      }
      if (terr > 0 && h > 2) {                                               // mesas: steps of 3 levels
        const st = Math.floor(h / 3) * 3 + smoothstep(0.7, 1, (h / 3) % 1) * 3;
        h += (st - h) * terr * (1 - mm);
      }
      if (h > 25) h = 25 + (h - 25) * 0.45;                                // peaks flatten near the top level
      H[k] = h; land[k] = m; mtn[k] = mm;
    }
    if ((y & 63) === 0) progress(y / vw);
  }
  digBasins(H, size, s, g, cLand, cw, COARSE);
  progress(1);
  return { H, land, mtn };
}
