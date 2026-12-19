// Draws one render chunk of terrain into an image with per-pixel depth.
// Pure JS (no DOM): runs in the chunk workers and in Node tests.
//
// Each tile is two flat-shaded triangles between its corner heights; pixels are
// tested at their centres in global screen coordinates with a top-left fill rule,
// and dither/noise use global coordinates too, so chunks join without seams.
// Screen: sx = X - Y, sy = (X + Y)/2 - Z; depth D = X + Y + Z (world units).
import { C, hash, bay, clamp, LG } from './voxel.js';
import { TILE, LEVEL_Z, GROUND } from '../sim/map.js';

const ramp = a => a.map(C);
const RAMPS = {
  [GROUND.grass]: ramp(['#2f5a2e', '#3e7434', '#52903d', '#6aa846', '#87c055', '#a7d36a']),
  [GROUND.rock]: ramp(['#45403b', '#5d5650', '#736b62', '#8a8176', '#a39a8c', '#bdb4a5']),
  [GROUND.sand]: ramp(['#6e6040', '#8a7a52', '#a8966a', '#c4b083', '#d9c79c', '#e8d9b4']),
  [GROUND.snow]: ramp(['#6f7d92', '#8e9cb0', '#b4c0d0', '#d4dde8', '#eef2f7', '#ffffff']),
  [GROUND.water]: ramp(['#2e5f8a', '#3b78a6', '#4f92c0', '#5d9dc8', '#79b5dc', '#b8e0f2']),
  [GROUND.earth]: ramp(['#43291d', '#5a3826', '#6e4630', '#80553a', '#93623f', '#a8774f']),
};
const TEX = { [GROUND.grass]: 0.1, [GROUND.rock]: 0.16, [GROUND.sand]: 0.08, [GROUND.snow]: 0.05, [GROUND.water]: 0, [GROUND.earth]: 0.2 };
const SHIFT = 1.2;                          // flat ground sits mid-ramp, so slopes have room both ways
export const SKIRT = 2;                     // map edge: earth sides go this many levels below 0

const smooth = (x, y) => {                  // cheap low-frequency variation for grass patches
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** Screen bounds of a chunk, aligned to 4 px so the half/quarter images line up. */
function bounds(d) {
  const { x0, y0, n, heights } = d;
  let lo = 255, hi = 0;
  for (const h of heights) { if (h < lo) lo = h; if (h > hi) hi = h; }
  const X0 = x0 * TILE, Y0 = y0 * TILE, S = n * TILE;
  const sx0 = X0 - (Y0 + S), sx1 = X0 + S - Y0;
  const sy0 = (X0 + Y0) / 2 - hi * LEVEL_Z, sy1 = (X0 + Y0 + 2 * S) / 2 + SKIRT * LEVEL_Z;
  const bx = Math.floor(sx0 / 4) * 4, by = Math.floor(sy0 / 4) * 4;
  return { x: bx, y: by, w: Math.ceil((sx1 - bx) / 4) * 4, h: Math.ceil((sy1 - by) / 4) * 4 };
}

/** Render chunk data (from TileMap.chunkData) -> { x, y, w, h, col: Uint32Array, dep: Float32Array }. */
export function renderChunk(d) {
  const b = bounds(d), { w, h } = b;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity);
  const { x0, y0, n, heights, ground } = d, vn = n + 1;
  const pt = (i, j, lvl) => { const X = (x0 + i) * TILE, Y = (y0 + j) * TILE, Z = lvl * LEVEL_Z; return [X - Y, (X + Y) / 2 - Z, X + Y + Z, X, Y, Z]; };

  function tri(A, B, Cc, g, flat) {
    // flat-shade from the world normal
    const ux = B[3] - A[3], uy = B[4] - A[4], uz = B[5] - A[5], vx = Cc[3] - A[3], vy = Cc[4] - A[4], vz = Cc[5] - A[5];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nz < 0 || (nz === 0 && nx + ny < 0)) { nx = -nx; ny = -ny; nz = -nz; }
    const li0 = 0.3 + 0.8 * Math.max(0, nx * LG[0] + ny * LG[1] + nz * LG[2]);
    // screen triangle, counter-clockwise in screen space (y down)
    let [ax, ay, ad] = A, [bx2, by2, bd] = B, [cx, cy, cd] = Cc;
    let area = (bx2 - ax) * (cy - ay) - (by2 - ay) * (cx - ax);
    if (area === 0) return;
    if (area < 0) { [bx2, by2, bd, cx, cy, cd] = [cx, cy, cd, bx2, by2, bd]; area = -area; }
    const r = RAMPS[g], tex = TEX[g];
    const minX = Math.max(b.x, Math.floor(Math.min(ax, bx2, cx))), maxX = Math.min(b.x + w - 1, Math.ceil(Math.max(ax, bx2, cx)));
    const minY = Math.max(b.y, Math.floor(Math.min(ay, by2, cy))), maxY = Math.min(b.y + h - 1, Math.ceil(Math.max(ay, by2, cy)));
    // top-left rule: an edge owns its pixels if it is a top or left edge
    const owns = (ex, ey) => (ey < 0 || (ey === 0 && ex > 0));
    const e0 = owns(cx - bx2, cy - by2), e1 = owns(ax - cx, ay - cy), e2 = owns(bx2 - ax, by2 - ay);
    for (let py = minY; py <= maxY; py++) {
      const Py = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const Px = px + 0.5;
        const w0 = (cx - bx2) * (Py - by2) - (cy - by2) * (Px - bx2);
        const w1 = (ax - cx) * (Py - cy) - (ay - cy) * (Px - cx);
        const w2 = (bx2 - ax) * (Py - ay) - (by2 - ay) * (Px - ax);
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        if ((w0 === 0 && !e0) || (w1 === 0 && !e1) || (w2 === 0 && !e2)) continue;
        const D = (w0 * ad + w1 * bd + w2 * cd) / area;
        const k = (py - b.y) * w + (px - b.x);
        if (D <= dep[k]) continue;
        // texture: clumps of 2x1 px plus soft patches, all in global pixels
        let li = (flat !== undefined ? flat : li0) + (hash(px >> 1, py) - 0.5) * tex;
        if (g === GROUND.grass) li += (smooth(px / 29, py / 15) - 0.5) * 0.22 + (smooth(px / 7, py / 4) - 0.5) * 0.08;
        else if (g === GROUND.water) li += (smooth(px / 40, py / 3) - 0.5) * 0.16;
        dep[k] = D;
        col[k] = r[clamp(Math.floor((li - 0.28) / 0.86 * r.length - SHIFT + (bay(px, py) - 0.5) * 0.6), 0, r.length - 1)];
      }
    }
  }

  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const hN = heights[j * vn + i], hE = heights[j * vn + i + 1], hS = heights[(j + 1) * vn + i + 1], hW = heights[(j + 1) * vn + i];
    const N = pt(i, j, hN), E = pt(i + 1, j, hE), S = pt(i + 1, j + 1, hS), Wc = pt(i, j + 1, hW);
    const g = ground[j * n + i];
    // split along N-S when that diagonal is level and E-W is not; otherwise along E-W
    if (hN === hS && hE !== hW) { tri(N, E, S, g); tri(N, S, Wc, g); }
    else { tri(N, E, Wc, g); tri(E, S, Wc, g); }
    // earth sides at the map's south-east edges (the visible ones)
    if (d.edgeE && i === n - 1) {
      const Eb = pt(i + 1, j, -SKIRT), Sb = pt(i + 1, j + 1, -SKIRT);
      tri(E, S, Sb, GROUND.earth, 0.42); tri(E, Sb, Eb, GROUND.earth, 0.42);
    }
    if (d.edgeS && j === n - 1) {
      const Sb = pt(i + 1, j + 1, -SKIRT), Wb = pt(i, j + 1, -SKIRT);
      tri(S, Wc, Wb, GROUND.earth, 0.62); tri(S, Wb, Sb, GROUND.earth, 0.62);
    }
  }
  return { x: b.x, y: b.y, w, h, col, dep };
}

/** Half (level 1) or quarter (level 2) size copy: of each f x f block keep the nearest pixel. */
export function downsample(img, level) {
  const f = 1 << level, w = img.w / f, h = img.h / f;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let bd = -Infinity, bc = 0;
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) {
      const k = (y * f + j) * img.w + x * f + i;
      if (img.dep[k] > bd) { bd = img.dep[k]; bc = img.col[k]; }
    }
    col[y * w + x] = bc; dep[y * w + x] = bd;
  }
  return { x: img.x / f, y: img.y / f, w, h, col, dep };
}
