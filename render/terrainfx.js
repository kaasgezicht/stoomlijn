// Terrain effects used while drawing a chunk: shadows cast by the land, rock layers on
// steep faces, and the codes that let water pixels animate after the chunk is drawn.
// Pure JS (runs in the chunk workers and in Node tests); everything depends only on
// global positions, so neighbouring chunks agree pixel for pixel.
import { LG, hash } from './voxel.js';
import { TILE, LEVEL_Z, FLAG } from '../sim/map.js';

// Shadows: the sun comes from the same side as the light in docs/style.md, but lower
// (25 degrees up instead of 59), or the land would hardly cast any shadow at all.
const HL = Math.hypot(LG[0], LG[1]);
const DX = LG[0] / HL, DY = LG[1] / HL;               // horizontal direction towards the sun
export const SUN_UP = 25 * Math.PI / 180;
const RISE = Math.tan(SUN_UP) * TILE / LEVEL_Z;       // levels a ray towards the sun climbs per tile
const REACH = 16, STEP = 0.5;                         // tiles; MARGIN in sim/map.js covers REACH
export const FAINT = 0.45, FULL = 1.35;               // levels below the shadow's height: where it begins to show and where it is full, so a step of one level throws none
export const SHADOW_EPS = 0.9;                      // half way: what stands there counts as in shadow

export const smooth = (x, y) => {                   // cheap low-frequency variation
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** smooth(px / sx, py / sy) with the lattice values kept between calls: the same numbers,
 *  but along a row of pixels the four hashes change only every sx pixels. */
export function smoothAt(sx, sy) {
  let cx = NaN, cy = NaN, a = 0, b = 0, c = 0, d = 0;
  return (px, py) => {
    const x = px / sx, y = py / sy, xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
    if (xi !== cx || yi !== cy) { cx = xi; cy = yi; a = hash(xi, yi); b = hash(xi + 1, yi); c = hash(xi, yi + 1); d = hash(xi + 1, yi + 1); }
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/**
 * Shadow height per corner of the chunk (levels): the land at a corner is in shadow where it
 * lies below this. From the margin heights in the chunk data (TileMap.areaData).
 */
export function shadowField(d) {
  const { n, M, mh } = d, aw = n + 2 * M + 1, last = aw - 1;
  const H = (x, y) => {
    if (x < 0) x = 0; else if (x > last) x = last;
    if (y < 0) y = 0; else if (y > last) y = last;
    const i = Math.min(last - 1, Math.floor(x)), j = Math.min(last - 1, Math.floor(y)), u = x - i, v = y - j, k = j * aw + i;
    return (mh[k] * (1 - u) + mh[k + 1] * u) * (1 - v) + (mh[k + aw] * (1 - u) + mh[k + aw + 1] * u) * v;
  };
  const S = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = i + M, y = j + M;
    let s = -1;
    for (let t = STEP; t <= REACH; t += STEP) { const h = H(x + DX * t, y + DY * t) - RISE * t; if (h > s) s = h; }
    S[j * (n + 1) + i] = s;
  }
  return S;
}

/** Land height (world units) under a point, from the margin corner heights of chunk data d. */
export function landOf(d) {
  const { x0, y0, mh: H } = d, M = d.M || 0, vn = d.n + 2 * M + 1;
  if (!H) return () => -Infinity;
  return (X, Y) => {
    const u = X / TILE - x0 + M, w = Y / TILE - y0 + M, i = Math.max(0, Math.min(vn - 2, Math.floor(u))), j = Math.max(0, Math.min(vn - 2, Math.floor(w)));
    const a = Math.max(0, Math.min(1, u - i)), c = Math.max(0, Math.min(1, w - j)), k = j * vn + i;
    return ((H[k] * (1 - a) + H[k + 1] * a) * (1 - c) + (H[k + vn] * (1 - a) + H[k + vn + 1] * a) * c) * LEVEL_Z;
  };
}

/** Light change for rock layers on a steep face at world height Z (units). */
export function strata(X, Y, Z) {
  const z = Z + smooth(X / 90, Y / 90) * 9;
  const band = Math.floor(z / 5), f = z / 5 - band;
  const tone = [-0.07, 0.04, -0.01, 0.07, -0.04][((band % 5) + 5) % 5];
  return tone + (f < 0.16 ? -0.11 : 0) + (hash(Math.floor(X / 3), band) - 0.5) * 0.05;
}

// ---- water codes: one byte per pixel, 0 = not water ----
//   bits 6-7 kind (1 still, 2 flowing, 3 foam) · bits 3-5 shade (ramp index) · bits 0-2 phase
export const W_STILL = 1, W_FLOW = 2, W_FOAM = 3;
export const waterCode = (kind, shade, phase) => (kind << 6) | (shade << 3) | (phase & 7);

const FLOW_X = Array.from({ length: 8 }, (_, k) => Math.cos(k * Math.PI / 4)), FLOW_Y = FLOW_X.map((_, k) => Math.sin(k * Math.PI / 4));

/** Surf along a shore. */
export const foamAt = (X, Y) => (W_FOAM << 6) | (Math.floor(smooth(X / 13, Y / 13) * 8 + X / TILE * 2) & 7);

/**
 * What a water pixel does. tile: { f: flags, steep: hi - lo, shore: [n, e, s, w] true where
 * that edge borders land, plus shore.any }, (fx, fy): position inside the tile 0..1, (X, Y, Z): world, (px, py): screen.
 * Returns the water code without its shade: (kind << 6) | phase.
 */
export function waterKind(tile, fx, fy, X, Y, Z, px, py) {
  if (tile.f & FLAG.river) {
    if (tile.steep >= 2) return (W_FOAM << 6) | (Math.floor(Z / 3) & 7);                       // waterfall: foam falling
    const fd = (tile.f & FLAG.flowMask) >> FLAG.flowShift;
    // streaks that run with the current, in lanes across it, each at its own moment
    const lane = Math.floor((Y * FLOW_X[fd] - X * FLOW_Y[fd]) / 1.7 + smooth(X / 9, Y / 9) * 3), s = (X * FLOW_X[fd] + Y * FLOW_Y[fd]) / 5 + hash(lane, fd) * 8;
    if (tile.steep === 1 && hash(px >> 1, py) < 0.3) return (W_FOAM << 6) | (Math.floor(s) & 7);  // rapids
    return hash(lane, Math.floor(s / 8) + 9) < 0.55 ? (W_FLOW << 6) | (Math.floor(s) & 7) : (W_STILL << 6) | (Math.floor(smooth(px / 13, py / 4) * 16) & 7);
  }
  const sh = tile.shore;
  if (!sh.any) return (W_STILL << 6) | (Math.floor(smooth(px / 13, py / 4) * 16 + hash(px >> 2, py) * 2) & 7);
  const edge = 0.09 + smooth(X / 7, Y / 7) * 0.06;
  if ((sh[0] && fy < edge) || (sh[1] && fx > 1 - edge) || (sh[2] && fy > 1 - edge) || (sh[3] && fx < edge)) {
    return foamAt(X, Y);
  }
  return (W_STILL << 6) | (Math.floor(smooth(px / 13, py / 4) * 16 + hash(px >> 2, py) * 2) & 7);
}
