// Voxel models -> shaded pixel sprites with per-pixel depth.
// Lifted from demo/ashby.html, unchanged in behaviour. Pure JS (no DOM), so the
// same code runs in Node (tools/bake-atlas.js) and in the browser.
//
// World axes: x and y on the ground, z up; 1 world unit = 1 screen pixel along x.
// Projection: sx = x - y, sy = (x + y)/2 - z; depth D = x + y + z (bigger = nearer).
// Colours are Uint32 in ImageData order (0xAABBGGRR on little-endian machines).

export const C = h => { const n = parseInt(h.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
export const mul = (c, r, g, b) => (0xff000000 | (Math.min(255, ((c >> 16) & 255) * b) << 16) | (Math.min(255, ((c >> 8) & 255) * g) << 8) | Math.min(255, (c & 255) * r)) >>> 0;
export const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const hash3 = (x, y, z) => hash((x | 0) + Math.imul(z | 0, 912931), (y | 0) - Math.imul(z | 0, 19349663));
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x, y) => (BY[((y & 3) << 2) | (x & 3)] + 0.5) / 16;   // 4x4 Bayer dither
const EVEN = [0, 13, 6, 11, 7, 10, 1, 12, 9, 4, 15, 2, 14, 3, 8, 5];
/** Dots for what lies over whole pictures (light, fog): every row and every column has the same mean, so that a half tone is no pattern of lines (PLAN §110). Bayer's rows differ. */
export const even = (x, y) => (EVEN[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const LG = nrm(-0.55, 0.25, 1);                 // light direction (see docs/style.md)
const VW = nrm(1, 1, 1), HV = nrm(LG[0] + VW[0], LG[1] + VW[1], LG[2] + VW[2]);
export const VOXEL = 0.5;                              // voxel size in world units

// ---- palette: named materials with colour ramps (dark -> light) ----
export function makePalette(defs) {
  const MAT = [null], MI = {};
  for (const [name, cols, o = {}] of defs) {
    MI[name] = MAT.length;
    const r = cols.map(C);
    MAT.push({ name, r, spec: o.spec || 0, tex: o.tex || 0, out: mul(r[0], 0.6, 0.6, 0.66) });
  }
  return { MAT, MI };
}

// ---- primitives: bounds + optional inside test + material (name or fn(X,Y,Z) -> name) ----
// (n: the exact direction its surface faces, for render/detail.js; without it that is worked out from the voxels around)
export const P = (b, f, m, n) => ({ b, f, m, n });
export const box = (x0, x1, y0, y1, z0, z1, m) => P([x0, y0, z0, x1, y1, z1], null, m);
export const cylX = (y, z, r, x0, x1, m) => P([x0, y - r, z - r, x1, y + r, z + r], (X, Y, Z) => (Y - y) ** 2 + (Z - z) ** 2 <= r * r, m, (X, Y, Z, e) => (X < x0 + e || X > x1 - e) && Math.hypot(Y - y, Z - z) < r - e ? [X < (x0 + x1) / 2 ? -1 : 1, 0, 0] : [0, Y - y, Z - z]);
export const cylZ = (x, y, r, z0, z1, m) => P([x - r, y - r, z0, x + r, y + r, z1], (X, Y, Z) => (X - x) ** 2 + (Y - y) ** 2 <= r * r, m, (X, Y, Z, e) => (Z < z0 + e || Z > z1 - e) && Math.hypot(X - x, Y - y) < r - e ? [0, 0, Z < (z0 + z1) / 2 ? -1 : 1] : [X - x, Y - y, 0]);
export const sph = (x, y, z, r, m) => P([x - r, y - r, z - r, x + r, y + r, z + r], (X, Y, Z) => (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2 <= r * r, m, (X, Y, Z) => [X - x, Y - y, Z - z]);
export const cone = (x, y, z0, z1, r0, r1, m) => { const R = Math.max(r0, r1); return P([x - R, y - R, z0, x + R, y + R, z1], (X, Y, Z) => { const r = r0 + (r1 - r0) * (Z - z0) / (z1 - z0); return (X - x) ** 2 + (Y - y) ** 2 <= r * r; }, m); };
export const prismX = (x0, x1, y0, y1, z0, z1, m) => { const yc = (y0 + y1) / 2, hw = (y1 - y0) / 2; return P([x0, y0, z0, x1, y1, z1], (X, Y, Z) => Z - z0 <= (z1 - z0) * (1 - Math.abs(Y - yc) / hw), m); };

/** Voxelize primitives; keep surface voxels with a normal from the occupancy gradient.
 *  Returns { p: Float32Array [x,y,z,nx,ny,nz,mat]*, n }. */
export function build(prims, pal, st = VOXEL) {
  const MI = pal.MI;
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of prims) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p.b[k]); b[k + 3] = Math.max(b[k + 3], p.b[k + 3]); }
  const x0 = b[0] - st, y0 = b[1] - st, z0 = b[2] - st;
  const nx = Math.ceil((b[3] - x0) / st) + 2, ny = Math.ceil((b[4] - y0) / st) + 2, nz = Math.ceil((b[5] - z0) / st) + 2;
  const g = new Uint8Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (const p of prims) {
    const [a0, b0, c0, a1, b1, c1] = p.b;
    const i0 = Math.max(0, Math.floor((a0 - x0) / st)), i1 = Math.min(nx - 1, Math.ceil((a1 - x0) / st));
    const j0 = Math.max(0, Math.floor((b0 - y0) / st)), j1 = Math.min(ny - 1, Math.ceil((b1 - y0) / st));
    const k0 = Math.max(0, Math.floor((c0 - z0) / st)), k1 = Math.min(nz - 1, Math.ceil((c1 - z0) / st));
    for (let k = k0; k <= k1; k++) { const Z = z0 + (k + 0.5) * st; if (Z < c0 || Z > c1) continue;
      for (let j = j0; j <= j1; j++) { const Y = y0 + (j + 0.5) * st; if (Y < b0 || Y > b1) continue;
        for (let i = i0; i <= i1; i++) { const X = x0 + (i + 0.5) * st; if (X < a0 || X > a1) continue;
          if (p.f && !p.f(X, Y, Z)) continue;
          const m = typeof p.m === 'function' ? p.m(X, Y, Z) : p.m;
          if (m && MI[m] === undefined) throw new Error(`unknown material "${m}"`);
          g[id(i, j, k)] = m ? MI[m] : 0; } } }
  }
  const occ = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && g[id(i, j, k)] > 0;
  const pts = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = g[id(i, j, k)]; if (!v) continue;
    if (occ(i - 1, j, k) && occ(i + 1, j, k) && occ(i, j - 1, k) && occ(i, j + 1, k) && occ(i, j, k - 1) && occ(i, j, k + 1)) continue;
    let a = 0, bb = 0, c = 0;
    for (let dk = -2; dk <= 2; dk++) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (occ(i + di, j + dj, k + dk)) { a -= di; bb -= dj; c -= dk; }
    let l = Math.hypot(a, bb, c); if (l < 1e-3) { a = 0; bb = 0; c = 1; l = 1; }
    pts.push(x0 + (i + 0.5) * st, y0 + (j + 0.5) * st, z0 + (k + 0.5) * st, a / l, bb / l, c / l, v);
  }
  return { p: new Float32Array(pts), n: pts.length / 7 };
}

/** How the double-density sprites are drawn (PLAN §59): 2 pixels a world unit, hardly any dither, crisp edges. */
export const FINE = { S: 2, dither: 0.12, step: 1.1, bevel: 1.1 };

/** Render a model turned by `th` radians about z. Returns a sprite
 *  { w, h, ox, oy, col: Uint32Array, dep: Float32Array } with dep = -Infinity where empty.
 *  Shading: lambert + texture noise + specular, quantized to the ramp with Bayer
 *  dither, edge darkening at depth steps, and a 1 px outline in the material's dark colour.
 *  o: S pixels a world unit (build with voxels of VOXEL / S), dither its strength, step the depth step that darkens an
 *  edge, bevel the one that lights an upper edge (0: none).
 *  vox: per pixel, the voxel it shows (its outline pixels: the voxel they surround), -1 if empty. */
export function render(m, th, pal, { S = 1, dither = 0.6, step = 2.5, bevel = 0 } = {}) {
  const MAT = pal.MAT;
  const c = Math.cos(th), s = Math.sin(th), p = m.p, n = m.n;
  const SX = new Float32Array(n), SY = new Float32Array(n), DD = new Float32Array(n);
  let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
  for (let q = 0; q < n; q++) { const o = q * 7, x = p[o], y = p[o + 1], z = p[o + 2], X = x * c - y * s, Y = x * s + y * c, sx = (X - Y) * S, sy = ((X + Y) / 2 - z) * S;
    SX[q] = sx; SY[q] = sy; DD[q] = X + Y + z; if (sx < a0) a0 = sx; if (sx > a1) a1 = sx; if (sy < b0) b0 = sy; if (sy > b1) b1 = sy; }
  const ox = Math.floor(a0) - 1, oy = Math.floor(b0) - 1, w = Math.ceil(a1) - ox + 2, h = Math.ceil(b1) - oy + 2;
  const dep = new Float32Array(w * h).fill(-Infinity), I = new Float32Array(w * h), M = new Uint8Array(w * h), Q = new Int32Array(w * h).fill(-1);
  for (let q = 0; q < n; q++) {
    const k = Math.floor(SY[q] - oy) * w + Math.floor(SX[q] - ox);
    if (DD[q] <= dep[k]) continue;
    const o = q * 7, nx = p[o + 3], ny = p[o + 4], nz = p[o + 5], NX = nx * c - ny * s, NY = nx * s + ny * c, mt = MAT[p[o + 6]];
    let li = 0.3 + 0.8 * Math.max(0, NX * LG[0] + NY * LG[1] + nz * LG[2]);
    if (mt.tex) li += (hash3(Math.round(p[o] * 2), Math.round(p[o + 1] * 2), Math.round(p[o + 2] * 2)) - 0.5) * mt.tex;
    if (mt.spec && NX * HV[0] + NY * HV[1] + nz * HV[2] > mt.spec) li = 2;
    dep[k] = DD[q]; I[k] = li; M[k] = p[o + 6]; Q[k] = q;
  }
  const RI = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (!M[k]) continue; const r = MAT[M[k]].r;
    RI[k] = clamp(Math.floor((I[k] - 0.28) / 0.86 * r.length + (bay(x, y) - 0.5) * dither), 0, r.length - 1); }
  const R2 = RI.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; if (RI[k] < 0) continue; const d = dep[k];
    if (dep[k - 1] - d > step || dep[k + 1] - d > step || dep[k - w] - d > step || dep[k + w] - d > step) R2[k] = Math.max(0, RI[k] - 1);
    else if (bevel && M[k - w] && d - dep[k - w] > bevel) R2[k] = Math.min(MAT[M[k]].r.length - 1, RI[k] + 1); }
  const col = new Uint32Array(w * h), D2 = dep.slice();
  for (let k = 0; k < w * h; k++) if (M[k]) col[k] = MAT[M[k]].r[R2[k]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (M[k]) continue; let best = -1, bd = -Infinity;
    for (const q of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) if (q >= 0 && M[q] && dep[q] > bd) { bd = dep[q]; best = q; }
    if (best >= 0) { col[k] = MAT[M[best]].out; D2[k] = bd - 0.05; Q[k] = Q[best]; } }
  return { w, h, ox, oy, col, dep: D2, vox: Q };
}
