// Draws one render chunk of terrain into an image with per-pixel depth.
// Pure JS (no DOM): runs in the chunk workers and in Node tests.
//
// Each tile is two flat-shaded triangles between its corner heights; pixels are
// tested at their centres in global screen coordinates with a top-left fill rule,
// and dither/noise use global coordinates too, so chunks join without seams.
// Screen: sx = X - Y, sy = (X + Y)/2 - Z; depth D = X + Y + Z (world units).
// Effects (terrainfx.js): shadows cast by the land, rock layers on steep faces, and a water
// code per pixel (img.wat) that the compositor animates.
import { C, hash, bay, LG } from './voxel.js';
import { TILE, LEVEL_Z, GROUND, FLAG } from '../sim/map.js';
import { smoothAt, shadowField, SHADOW_EPS, strata, waterKind } from './terrainfx.js';
import { treesIn, treeLook } from './trees.js';
export { warmTrees } from './trees.js';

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

export const ABOVE = 40, SIDE = 12;         // px a chunk image reaches above its land and to the sides (trees)
const SHADE = 0.4;                          // how much direct light is left in shadow

/** Screen bounds of a chunk, aligned to 4 px so the half/quarter images line up. */
function bounds(d) {
  const { x0, y0, n, heights } = d;
  let lo = 255, hi = 0;
  for (const h of heights) { if (h < lo) lo = h; if (h > hi) hi = h; }
  const X0 = x0 * TILE, Y0 = y0 * TILE, S = n * TILE;
  const sx0 = X0 - (Y0 + S), sx1 = X0 + S - Y0;
  const sy0 = (X0 + Y0) / 2 - hi * LEVEL_Z - ABOVE, sy1 = (X0 + Y0 + 2 * S) / 2 + SKIRT * LEVEL_Z;
  const bx = Math.floor((sx0 - SIDE) / 4) * 4, by = Math.floor(sy0 / 4) * 4;
  return { x: bx, y: by, w: Math.ceil((sx1 + SIDE - bx) / 4) * 4, h: Math.ceil((sy1 - by) / 4) * 4 };
}

/**
 * Render chunk data (TileMap.chunkData / areaData) ->
 * { x, y, w, h, col: Uint32Array, dep: Float32Array, wat: Uint8Array (water codes), water: bool }.
 */
export function renderChunk(d) {
  const b = bounds(d), { w, h } = b;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity), wat = new Uint8Array(w * h);
  const { x0, y0, n, heights, ground } = d, vn = n + 1;
  const SF = d.mh ? shadowField(d) : null;        // shadow height per corner
  let water = false;
  const patch = smoothAt(29, 15), clump = smoothAt(7, 4), ripple = smoothAt(40, 3);   // texture noise
  // tree shadows on a 1-unit ground grid over this chunk (trees up to 2 tiles outside cast in)
  const trees = treesIn(d, 2), gw = n * TILE, GX = x0 * TILE, GY = y0 * TILE;
  const tsh = trees.length ? new Uint8Array(gw * gw) : null, tshTile = new Uint8Array(n * n);
  for (const t of trees) {
    const foot = treeLook(t.kind, t.v, t.r).foot, bx = Math.floor(t.X) - GX, by = Math.floor(t.Y) - GY;
    for (let q = 0; q < foot.length; q += 2) {
      const x = bx + foot[q], y = by + foot[q + 1];
      if (x >= 0 && y >= 0 && x < gw && y < gw) { tsh[y * gw + x] = 1; tshTile[(y >> 4) * n + (x >> 4)] = 1; }
    }
  }
  // corner point: screen x, y, depth, world X, Y, Z, and how deep it lies in shadow (levels)
  const pt = (i, j, lvl) => {
    const X = (x0 + i) * TILE, Y = (y0 + j) * TILE, Z = lvl * LEVEL_Z;
    return [X - Y, (X + Y) / 2 - Z, X + Y + Z, X, Y, Z, SF ? SF[j * vn + i] - lvl : -1];
  };

  // tile: { f flags, steep, shore[4], tx, ty } for land and water tiles; null for the map-edge sides
  function tri(A, B, Cc, g, flat, tile) {
    // flat-shade from the world normal
    const ux = B[3] - A[3], uy = B[4] - A[4], uz = B[5] - A[5], vx = Cc[3] - A[3], vy = Cc[4] - A[4], vz = Cc[5] - A[5];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nz < 0 || (nz === 0 && nx + ny < 0)) { nx = -nx; ny = -ny; nz = -nz; }
    const li0 = 0.3 + 0.8 * Math.max(0, nx * LG[0] + ny * LG[1] + nz * LG[2]);
    const steepFace = nz < 0.8, isWater = g === GROUND.water && tile;
    // screen triangle, counter-clockwise in screen space (y down)
    let [ax, ay, ad] = A, [bx2, by2, bd] = B, [cx, cy, cd] = Cc, qa = A[6], qb = B[6], qc = Cc[6];
    let area = (bx2 - ax) * (cy - ay) - (by2 - ay) * (cx - ax);
    if (area === 0) return;
    if (area < 0) { [bx2, by2, bd, cx, cy, cd, qb, qc] = [cx, cy, cd, bx2, by2, bd, qc, qb]; area = -area; }
    const r = RAMPS[g], tex = TEX[g];
    const minX = Math.max(b.x, Math.floor(Math.min(ax, bx2, cx))), maxX = Math.min(b.x + w - 1, Math.ceil(Math.max(ax, bx2, cx)));
    const minY = Math.max(b.y, Math.floor(Math.min(ay, by2, cy))), maxY = Math.min(b.y + h - 1, Math.ceil(Math.max(ay, by2, cy)));
    // top-left rule: an edge owns its pixels if it is a top or left edge
    const owns = (ex, ey) => (ey < 0 || (ey === 0 && ex > 0));
    const e0 = owns(cx - bx2, cy - by2), e1 = owns(ax - cx, ay - cy), e2 = owns(bx2 - ax, by2 - ay);
    // edge functions w = a*Px + b*Py + c (exact: all coordinates are multiples of 0.5)
    const a0 = by2 - cy, b0 = cx - bx2, c0 = -(a0 * bx2 + b0 * by2);
    const a1 = cy - ay, b1 = ax - cx, c1 = -(a1 * cx + b1 * cy);
    const a2 = ay - by2, b2 = bx2 - ax, c2 = -(a2 * ax + b2 * ay);
    // depth is linear in the pixel centre: D = dA*Px + dB*Py + dC
    const dA = (a0 * ad + a1 * bd + a2 * cd) / area, dB = (b0 * ad + b1 * bd + b2 * cd) / area;
    const dC = (c0 * ad + c1 * bd + c2 * cd) / area;
    // shadow depth (levels below the shadow height) is linear across the triangle too
    const qA = (a0 * qa + a1 * qb + a2 * qc) / area, qB = (b0 * qa + b1 * qb + b2 * qc) / area, qC = (c0 * qa + c1 * qb + c2 * qc) / area;
    const shadeAll = tile && tile.sh === 1, shadePix = tile && tile.sh === 2, treeSh = tile && tile.ts;
    const rock = (g === GROUND.rock || g === GROUND.earth) && steepFace, grass = g === GROUND.grass;
    const base = flat !== undefined ? flat : li0, rl = r.length;
    for (let py = minY; py <= maxY; py++) {
      const Py = py + 0.5;
      // the span of this row inside all three edges (rounded outwards; the exact test follows)
      let lo = minX, hi = maxX;
      const s0 = b0 * Py + c0, s1 = b1 * Py + c1, s2 = b2 * Py + c2;
      if (a0 > 0) lo = Math.max(lo, Math.floor(-s0 / a0 - 0.5) - 1); else if (a0 < 0) hi = Math.min(hi, Math.ceil(-s0 / a0 - 0.5) + 1); else if (s0 < 0) continue;
      if (a1 > 0) lo = Math.max(lo, Math.floor(-s1 / a1 - 0.5) - 1); else if (a1 < 0) hi = Math.min(hi, Math.ceil(-s1 / a1 - 0.5) + 1); else if (s1 < 0) continue;
      if (a2 > 0) lo = Math.max(lo, Math.floor(-s2 / a2 - 0.5) - 1); else if (a2 < 0) hi = Math.min(hi, Math.ceil(-s2 / a2 - 0.5) + 1); else if (s2 < 0) continue;
      const row = (py - b.y) * w - b.x;
      for (let px = lo; px <= hi; px++) {
        const Px = px + 0.5;
        const w0 = a0 * Px + s0, w1 = a1 * Px + s1, w2 = a2 * Px + s2;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        if ((w0 === 0 && !e0) || (w1 === 0 && !e1) || (w2 === 0 && !e2)) continue;
        const D = dA * Px + dB * Py + dC, k = row + px;
        if (D <= dep[k]) continue;
        dep[k] = D;
        // the world point under this pixel
        const Z = (D - 2 * Py) / 3, X = (D - Z + Px) / 2, Y = (D - Z - Px) / 2;
        let li = base;
        if (shadeAll || (shadePix && qA * Px + qB * Py + qC > SHADOW_EPS) || (treeSh && underTree(X, Y))) li = 0.3 + (li - 0.3) * SHADE;
        // texture: clumps of 2x1 px plus soft patches, all in global pixels
        li += (hash(px >> 1, py) - 0.5) * tex;
        if (grass) li += (patch(px, py) - 0.5) * 0.22 + (clump(px, py) - 0.5) * 0.08;
        else if (isWater) li += (ripple(px, py) - 0.5) * 0.16;
        else if (rock) li += strata(X, Y, Z);
        let shade = Math.floor((li - 0.28) / 0.86 * rl - SHIFT + (bay(px, py) - 0.5) * 0.6);
        shade = shade < 0 ? 0 : shade >= rl ? rl - 1 : shade;
        col[k] = r[shade];
        if (isWater) { wat[k] = waterKind(tile, X / TILE - tile.tx, Y / TILE - tile.ty, X, Y, Z, px, py) | ((shade < 5 ? shade : 5) << 3); water = true; }
        else wat[k] = 0;
      }
    }
  }

  const underTree = (X, Y) => {
    let x = Math.floor(X) - GX, y = Math.floor(Y) - GY;
    x = x < 0 ? 0 : x >= gw ? gw - 1 : x; y = y < 0 ? 0 : y >= gw ? gw - 1 : y;
    return tsh[y * gw + x] === 1;
  };

  // the trees standing on this chunk's own tiles (darker where the land shades them); drawn first,
  // so the ground they hide fails the depth test before it is shaded
  for (const t of trees) {
    if (t.i < 0 || t.j < 0 || t.i >= n || t.j >= n) continue;
    const look = treeLook(t.kind, t.v, t.r);
    const inShade = SF && shadowAt(SF, n, t.X / TILE - x0, t.Y / TILE - y0) - t.Z / LEVEL_Z > SHADOW_EPS;
    const s = inShade ? look.dark : look.spr;
    const sx = Math.round(t.X - t.Y) + s.ox - b.x, sy = Math.round((t.X + t.Y) / 2 - t.Z) + s.oy - b.y, D0 = t.X + t.Y + t.Z;
    for (let y = 0; y < s.h; y++) {
      const py = sy + y;
      if (py < 0 || py >= h) continue;
      for (let x = s.rows[2 * y], xe = s.rows[2 * y + 1]; x < xe; x++) {
        const px = sx + x, sd = s.dep[y * s.w + x];
        if (px < 0 || px >= w || sd === -Infinity) continue;
        const k = py * w + px, D = D0 + sd;
        if (D > dep[k]) { dep[k] = D; col[k] = s.col[y * s.w + x]; wat[k] = 0; }
      }
    }
  }

  // flags and neighbours from the margin data (when present)
  const M = d.M || 0, an = n + 2 * M;
  const flagsAt = (i, j) => (d.mf ? d.mf[(j + M) * an + i + M] : 0);
  const wet = (i, j) => (d.mg ? d.mg[(j + M) * an + i + M] === GROUND.water : true);

  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const hN = heights[j * vn + i], hE = heights[j * vn + i + 1], hS = heights[(j + 1) * vn + i + 1], hW = heights[(j + 1) * vn + i];
    const N = pt(i, j, hN), E = pt(i + 1, j, hE), S = pt(i + 1, j + 1, hS), Wc = pt(i, j + 1, hW);
    const g = ground[j * n + i];
    const lo = Math.min(hN, hE, hS, hW), hi = Math.max(hN, hE, hS, hW);
    // shadow per tile: 0 lit, 1 all in shadow, 2 decide per pixel
    let sh = 0;
    if (SF) {
      const s0 = SF[j * vn + i], s1 = SF[j * vn + i + 1], s2 = SF[(j + 1) * vn + i + 1], s3 = SF[(j + 1) * vn + i];
      const sLo = Math.min(s0, s1, s2, s3) - SHADOW_EPS, sHi = Math.max(s0, s1, s2, s3) - SHADOW_EPS;
      sh = lo >= sHi ? 0 : hi < sLo ? 1 : 2;
    }
    let shore = null;
    if (g === GROUND.water) { shore = [!wet(i, j - 1), !wet(i + 1, j), !wet(i, j + 1), !wet(i - 1, j)]; shore.any = shore.includes(true); }
    const tile = { f: flagsAt(i, j), steep: hi - lo, tx: x0 + i, ty: y0 + j, sh, shore, ts: tshTile[j * n + i] };
    // split along N-S when that diagonal is level and E-W is not; otherwise along E-W
    if (hN === hS && hE !== hW) { tri(N, E, S, g, undefined, tile); tri(N, S, Wc, g, undefined, tile); }
    else { tri(N, E, Wc, g, undefined, tile); tri(E, S, Wc, g, undefined, tile); }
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
  return crop({ x: b.x, y: b.y, w, h, col, dep, wat, water });
}

/** Shadow height (levels) at a point (u, v in tiles from the chunk corner) from the corner field. */
function shadowAt(SF, n, u, v) {
  u = u < 0 ? 0 : u > n ? n : u; v = v < 0 ? 0 : v > n ? n : v;
  const i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, Math.floor(v)), a = u - i, c = v - j, w = n + 1, k = j * w + i;
  return (SF[k] * (1 - a) + SF[k + 1] * a) * (1 - c) + (SF[k + w] * (1 - a) + SF[k + w + 1] * a) * c;
}

/** Where each row's pixels are: rows[2y] = first x, rows[2y + 1] = last x + 1 (0, 0 if none). */
function spans(w, h, dep) {
  const rows = new Int16Array(2 * h);
  for (let y = 0; y < h; y++) {
    const r = y * w;
    let a = 0, b = w;
    while (a < w && dep[r + a] === -Infinity) a++;
    while (b > a && dep[r + b - 1] === -Infinity) b--;
    if (a < b) { rows[2 * y] = a; rows[2 * y + 1] = b; }
  }
  return rows;
}

/** Cut away empty rows and columns (most of a chunk's box is empty), keeping 4 px alignment,
 *  and note each row's span so the compositor can skip the empty corners of the diamond. */
function crop(im) {
  const out = cropBox(im);
  out.rows = spans(out.w, out.h, out.dep);
  return out;
}

function cropBox(im) {
  const { w, h, dep } = im;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0; x < w; x++) if (dep[r + x] !== -Infinity) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  }
  if (x1 < 0) return { ...im, w: 4, h: 4, col: new Uint32Array(16), dep: new Float32Array(16).fill(-Infinity), wat: new Uint8Array(16) };
  x0 &= ~3; y0 &= ~3; x1 = Math.min(w, (x1 + 4) & ~3); y1 = Math.min(h, (y1 + 4) & ~3);
  if (x0 === 0 && y0 === 0 && x1 === w && y1 === h) return im;
  const cw = x1 - x0, ch = y1 - y0, col = new Uint32Array(cw * ch), dp = new Float32Array(cw * ch), wat = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const a = (y0 + y) * w + x0, b = y * cw;
    col.set(im.col.subarray(a, a + cw), b); dp.set(dep.subarray(a, a + cw), b); wat.set(im.wat.subarray(a, a + cw), b);
  }
  return { x: im.x + x0, y: im.y + y0, w: cw, h: ch, col, dep: dp, wat, water: im.water };
}

/** Half (level 1) or quarter (level 2) size copy: of each f x f block keep the nearest pixel. */
export function downsample(img, level) {
  const f = 1 << level, w = img.w / f, h = img.h / f;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity), wat = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let bd = -Infinity, bk = -1;
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) {
      const k = (y * f + j) * img.w + x * f + i;
      if (img.dep[k] > bd) { bd = img.dep[k]; bk = k; }
    }
    if (bk >= 0) { col[y * w + x] = img.col[bk]; wat[y * w + x] = img.wat ? img.wat[bk] : 0; }
    dep[y * w + x] = bd;
  }
  return { x: img.x / f, y: img.y / f, w, h, col, dep, wat, water: !!img.water, rows: spans(w, h, dep) };
}
