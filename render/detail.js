// The detailed style (PLAN §68, docs/style.md): the same voxel recipes, drawn finer and by other rules than render/voxel.js.
// Every pixel looks along its own ray into the voxels, so there are no holes and no stray pixels, and gets
//   - the exact direction of the surface (P's n), so round things are smooth and flat ones flat,
//   - the shadow the model casts on itself, and darker corners where things meet,
//   - flat steps of the material's ramp, without dither; a light upper edge; a chosen outline: dark below, soft on the lit side.
// Pure JS (no DOM): it runs in Node and in a worker. Sprites as in voxel.js: { w, h, ox, oy, col, dep }.
import { LG, clamp, mul, hash3, VOXEL } from './voxel.js';
import { byteOf, drift } from './snow.js';

/** No snow stays on what is warm, wet, always being moved or made of glass. */
const DRY = new Set(['glass', 'pane', 'lamp', 'fire', 'siglit', 'siggreen', 'dialV', 'stream', 'foam', 'coal', 'ore', 'soot', 'black']);
/** The three styles of the study; `rich` is the one chosen. */
export const STYLES = {
  clean: { shadow: 0, corner: 0, bevel: 1, tidy: true, outline: 'dark' },
  rich: { shadow: 0.34, corner: 0.5, bevel: 1, tidy: true, outline: 'soft' },
  bare: { shadow: 0.34, corner: 0.5, bevel: 1, tidy: true, outline: 'none' },
};
const FILL = 0.2;                       // light from the left as well, or both walls we see would be equally dim
const AROUND = [];                      // where to look for things that darken a corner: directions over the half sphere
for (let i = 0; i < 14; i++) { const z = (i + 0.5) / 14, a = i * 2.39996, r = Math.sqrt(1 - z * z); AROUND.push([Math.cos(a) * r, Math.sin(a) * r, z]); }

/** Fill a grid of voxels, S pixels a world unit (two voxels a pixel). */
export function solid(prims, pal, S) {
  const st = VOXEL / S, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of prims) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p.b[k]); b[k + 3] = Math.max(b[k + 3], p.b[k + 3]); }
  const o = [0, 1, 2].map(k => Math.floor(b[k] / st) * st - 2 * st), n = [0, 1, 2].map(k => Math.ceil((b[k + 3] - o[k]) / st) + 3);
  const [nx, ny, nz] = n, g = new Uint8Array(nx * ny * nz), who = new Uint16Array(nx * ny * nz);
  prims.forEach((p, w) => {
    const lo = [0, 1, 2].map(k => Math.max(0, Math.ceil((p.b[k] - o[k]) / st - 0.5))), hi = [0, 1, 2].map(k => Math.min(n[k] - 1, Math.floor((p.b[k + 3] - o[k]) / st - 0.5)));
    for (let k = lo[2]; k <= hi[2]; k++) { const Z = o[2] + (k + 0.5) * st;
      for (let j = lo[1]; j <= hi[1]; j++) { const Y = o[1] + (j + 0.5) * st;
        for (let i = lo[0], q = (k * ny + j) * nx + i; i <= hi[0]; i++, q++) { const X = o[0] + (i + 0.5) * st;
          if (p.f && !p.f(X, Y, Z)) continue;
          const m = typeof p.m === 'function' ? p.m(X, Y, Z) : p.m;
          if (m && pal.MI[m] === undefined) throw new Error(`unknown material "${m}"`);
          g[q] = m ? pal.MI[m] : 0; who[q] = w; } } }
  });
  return { g, who, prims, nx, ny, nz, o, st, S };
}

/** Is anything between the point (model units) and l away along a direction? */
function blocked(m, x, y, z, dx, dy, dz, l) {
  const { g, nx, ny, nz, o, st } = m, n = Math.ceil(l / st);
  let i = (x - o[0]) / st, j = (y - o[1]) / st, k = (z - o[2]) / st;
  for (let s = 0; s < n; s++) { i += dx; j += dy; k += dz; if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return false; if (g[((k | 0) * ny + (j | 0)) * nx + (i | 0)]) return true; }
  return false;
}

/** The direction the surface faces at voxel q (i, j, k): the part's own, else from the voxels around. */
function faces(m, i, j, k) {
  const { g, who, prims, nx, ny, nz, o, st } = m, q = (k * ny + j) * nx + i, p = prims[who[q]];
  if (p.n) { const v = p.n(o[0] + (i + 0.5) * st, o[1] + (j + 0.5) * st, o[2] + (k + 0.5) * st, st * 1.5), l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  let a = 0, b = 0, c = 0;
  const R = p.f ? 3 : 1;
  for (let dk = -R; dk <= R; dk++) for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    const I = i + di, J = j + dj, K = k + dk;
    if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz || !g[(K * ny + J) * nx + I]) { a += di; b += dj; c += dk; }
  }
  const A = Math.abs(a), B = Math.abs(b), C = Math.abs(c), t = Math.max(A, B, C);
  if (t < 1e-3) return [0, 0, 1];
  if (!p.f || t > 0.9 * Math.hypot(a, b, c)) return t === C ? [0, 0, Math.sign(c)] : t === A ? [Math.sign(a), 0, 0] : [0, Math.sign(b), 0];      // a flat side is flat to its very edge
  const l = Math.hypot(a, b, c); return [a / l, b / l, c / l];
}

/** Does voxel q lie at a plane where this part meets another (m.soft)? */
function meets({ nx, ny, o, st, soft }, q) {
  const i = q % nx, j = Math.floor(q / nx) % ny, near = (v, planes) => planes?.some(p => Math.abs(v - p) < st * 1.6);
  return near(o[0] + (i + 0.5) * st, soft.x) || near(o[1] + (j + 0.5) * st, soft.y);
}

/** Draw a filled grid turned th radians. m.clip [x0, x1]: what lies past them is left out (the next tile shows it); m.soft: { x, y } planes where no outline is drawn. at: the voxel (its place in the grid) each pixel shows, -1 for none.
 *  snows: say also where snow lies on it (render/snow.js): on what looks up at the open sky. */
export function draw(m, th, pal, style = STYLES.rich, snows = false) {
  if (typeof style === 'string') style = STYLES[style];
  const { g, nx, ny, nz, o, st, S } = m, MAT = pal.MAT, c = Math.cos(th), s = Math.sin(th);
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, zt = o[2] + nz * st;
  for (const x of [o[0], o[0] + nx * st]) for (const y of [o[1], o[1] + ny * st]) for (const z of [o[2], zt]) { const X = x * c - y * s, Y = x * s + y * c; a0 = Math.min(a0, X - Y); a1 = Math.max(a1, X - Y); b0 = Math.min(b0, (X + Y) / 2 - z); b1 = Math.max(b1, (X + Y) / 2 - z); }
  const ox = Math.floor(a0 * S), oy = Math.floor(b0 * S), w = Math.ceil(a1 * S) - ox, h = Math.ceil(b1 * S) - oy, N = w * h;
  const dep = new Float32Array(N).fill(-Infinity), at = new Int32Array(N).fill(-1), M = new Uint8Array(N), V = new Float32Array(N), NZ = new Float32Array(N), from = snows ? new Float32Array(N).fill(9) : null, relief = snows ? new Float32Array(N) : null, cut = m.clip && new Uint8Array(N);
  const lx = LG[0] * c + LG[1] * s, ly = -LG[0] * s + LG[1] * c, lz = LG[2];            // the light, turned back into the model
  // a step along the ray, in voxels: towards the viewer is (1, 1, 1) in the world
  const e = 0.5, di = -(c + s) * e, dj = -(c - s) * e, dk = -e;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = (ox + x + 0.5) / S, sy = (oy + y + 0.5) / S, X = sx / 2 + sy + zt, Y = sy + zt - sx / 2;
    let i = (X * c + Y * s - o[0]) / st, j = (-X * s + Y * c - o[1]) / st, k = nz - 1e-3;
    // skip to where the ray enters the grid, stop where it leaves
    let t0 = 0, t1 = nz / e;
    for (const [p, d, n] of [[i, di, nx], [j, dj, ny]]) { if (Math.abs(d) < 1e-9) { if (p < 0 || p >= n) t1 = -1; continue; } const u = (0 - p) / d, v = (n - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    t0 = Math.ceil(t0); i += di * t0; j += dj * t0; k += dk * t0;
    for (let t = t0; t < t1; t++, i += di, j += dj, k += dk) {
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
      const I = i | 0, J = j | 0, K = k | 0, mt = g[(K * ny + J) * nx + I];
      if (!mt) continue;
      if (cut && (o[0] + (I + 1.5) * st < m.clip[0] || o[0] + (I - 0.5) * st > m.clip[1])) { cut[y * w + x] = 1; break; }
      const q = y * w + x, mat = MAT[mt], [ax, ay, az] = faces(m, I, J, K), Z = o[2] + k * st, NX = ax * c - ay * s, NY = ax * s + ay * c;
      dep[q] = 2 * sy + 3 * Z; M[q] = mt; at[q] = (K * ny + J) * nx + I; NZ[q] = az;
      let li = 0.45 + 0.6 * Math.max(0, NX * LG[0] + NY * LG[1] + az * LG[2]) + FILL * Math.max(0, NY) + 0.05 * Math.max(0, NX);
      const px = o[0] + (I + 0.5 + ax * 1.6) * st, py = o[1] + (J + 0.5 + ay * 1.6) * st, pz = o[2] + (K + 0.5 + az * 1.6) * st;
      if (from && az > 0.35 && !DRY.has(mat.name) && !blocked(m, px, py, pz, 0, 0, 1, 60)) { from[q] = 0.12 + (1 - az) * 0.8 + drift(px * 5 + pz * 3 + 90, py * 5) * 0.5; relief[q] = drift(px * 4 + 31, py * 4 + pz * 9 + 7); }
      const sun = ax * lx + ay * ly + az * lz; if (style.shadow && sun > 0.02 && blocked(m, px, py, pz, lx, ly, lz, 60)) li -= Math.min(style.shadow * (0.35 + 0.65 * az * az), 0.6 * sun + 0.04);      // no more than the light it had
      if (style.corner) {                                                             // how much of the sky it sees, close by
        let hit = 0, all = 0;
        for (const [rx, ry, rz] of AROUND) { const dot = rx * ax + ry * ay + rz * az; if (dot <= 0.05) continue; all += dot; if (blocked(m, px, py, pz, rx, ry, rz, 2.2)) hit += dot; }
        if (all) li -= style.corner * 0.5 * Math.max(0, hit / all - 0.25);
      }
      if (mat.tex >= 0.3) li += (hash3(Math.floor(px * 1.6), Math.floor(py * 1.6), Math.floor(pz * 1.6)) - 0.5) * mat.tex;      // leaves and coal, in lumps
      if (mat.spec) { const r = 2 * (NX * LG[0] + NY * LG[1] + az * LG[2]), R = (r * NX - LG[0] + r * NY - LG[1] + r * az - LG[2]) / Math.sqrt(3); if (R > mat.spec) li = 2; }
      V[q] = Math.max(li, 0.3 + 0.1 * Math.max(0, az)); break;
    }
  }
  // the ramp, in flat steps
  const L = new Int8Array(N).fill(-1);
  for (let q = 0; q < N; q++) if (M[q]) { const n = MAT[M[q]].r.length; L[q] = clamp(Math.floor((V[q] - 0.24) / 0.84 * n), 0, n - 1); }
  // a pixel that no neighbour agrees with joins them
  if (style.tidy) { const was = L.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const q = y * w + x; if (!M[q]) continue; let same = 0, other = -9, n = 0;
    for (const p of [q - 1, q + 1, q - w, q + w]) if (M[p] === M[q]) { n++; if (was[p] === was[q]) same++; else other = was[p]; }
    if (n > 2 && !same) L[q] = other;
  } }
  const E = L.slice(), far = 1.4, edge = Math.max(0.5, 2 / S);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const q = y * w + x; if (!M[q]) continue;
    const d = dep[q], n = MAT[M[q]].r.length;
    if (dep[q - 1] - d > far || dep[q + 1] - d > far || dep[q - w] - d > far || (dep[q + w] - d > far)) E[q] = Math.max(0, L[q] - 1);
    else if (style.bevel && ((M[q - w] && d - dep[q - w] > edge * 1.5 + 0.5) || (NZ[q] < 0.5 && NZ[q - w] > 0.9 && Math.abs(d - dep[q - w]) < edge * 3))) E[q] = Math.min(n - 1, L[q] + 1);
  }
  const col = new Uint32Array(N), D = dep.slice(), snow = snows ? new Uint8Array(N) : undefined;
  for (let q = 0; q < N; q++) if (M[q]) { col[q] = MAT[M[q]].r[E[q]]; if (snows) snow[q] = byteOf(from[q], 1.1 + clamp((V[q] - 0.3) / 0.8, 0, 1) * 2.6 + (relief[q] - 0.5) * 1.5 + (E[q] < L[q] ? -1 : E[q] > L[q] ? 0.8 : 0)); }
  if (style.outline !== 'none') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = y * w + x; if (M[q] || cut?.[q]) continue; let best = -1, bd = -Infinity, soft = false;
    for (const [p, lit] of [[x > 0 ? q - 1 : -1, 0], [x < w - 1 ? q + 1 : -1, 1], [y > 0 ? q - w : -1, 0], [y < h - 1 ? q + w : -1, 1]]) if (p >= 0 && M[p] && dep[p] > bd) { bd = dep[p]; best = p; soft = lit; }
    if (best < 0 || (m.soft && meets(m, at[best]))) continue;
    const mt = MAT[M[best]]; col[q] = style.outline === 'soft' && soft ? mul(mt.r[Math.max(0, E[best] - 2)], 0.72, 0.72, 0.8) : mt.out; D[q] = bd - 0.05; at[q] = at[best]; if (snows && soft) snow[q] = snow[best] && (snow[best] & 0xf8 | 2);
  }
  return { w, h, ox, oy, col, dep: D, at, snow };
}

/**
 * The shadow a filled grid (turned th) throws on level ground, S pixels a unit: { w, h, ox, oy, on: Uint8Array }, its origin
 * under the model's; the ground lies at height z0 of the model.
 */
export function shadowOf(m, th, z0 = 0) {
  const { nx, ny, nz, o, st, S } = m, c = Math.cos(th), s = Math.sin(th), H = o[2] + nz * st - z0, far = [-LG[0] / LG[2] * H, -LG[1] / LG[2] * H];
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (const x of [o[0], o[0] + nx * st]) for (const y of [o[1], o[1] + ny * st]) for (const f of [0, 1]) { const X = x * c - y * s + far[0] * f, Y = x * s + y * c + far[1] * f; a0 = Math.min(a0, X - Y); a1 = Math.max(a1, X - Y); b0 = Math.min(b0, (X + Y) / 2); b1 = Math.max(b1, (X + Y) / 2); }
  const ox = Math.floor(a0 * S), oy = Math.floor(b0 * S), w = Math.ceil(a1 * S) - ox, h = Math.ceil(b1 * S) - oy, on = new Uint8Array(w * h);
  const lx = LG[0] * c + LG[1] * s, ly = -LG[0] * s + LG[1] * c, lz = LG[2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = (ox + x + 0.5) / S, sy = (oy + y + 0.5) / S, X = sy + sx / 2, Y = sy - sx / 2;
    // the ray to the light, from where it enters the grid
    let px = X * c + Y * s, py = -X * s + Y * c, t0 = 0, t1 = (H - 0.3) / lz;
    for (const [p, d, a, b] of [[px, lx, o[0], o[0] + nx * st], [py, ly, o[1], o[1] + ny * st]]) { if (Math.abs(d) < 1e-9) { if (p < a || p > b) t1 = -1; continue; } const u = (a - p) / d, v = (b - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    if (t1 > t0) { t0 += st; on[y * w + x] = blocked(m, px + lx * t0, py + ly * t0, z0 + 0.3 + lz * t0, lx, ly, lz, t1 - t0) ? 1 : 0; }
  }
  return { w, h, ox, oy, on };
}
