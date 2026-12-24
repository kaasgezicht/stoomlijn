// Draws rocks as pixel art (PLAN §88): each a few blocks with flat faces (what is left between a dozen planes), so light falls on it a face at a
// time, with moss on top, a crack or two and grass at its foot. One recipe for every number S of pixels a unit, like the trees (foliage.js).
// Pure JS. Sprites as in voxel.js: { w, h, ox, oy, col, dep }.
import { LG, hash, C, mul } from './voxel.js';
import { byteOf } from './snow.js';
import { PALETTE } from '../models/palette.js';

export const ROCK = 1000, KINDS = 6;               // looks of what grows from here on are rocks
const SIZE = [1, 1, 1.4, 1.4, 2, 2], STONE = PALETTE.MAT[PALETTE.MI.rock].r, MOSS = ['#3f5a2c', '#547537', '#6d9145', '#8aac58'].map(C);
const blocks = new Map();

/** The blocks of rock k: [{ planes: [nx, ny, nz, d, tone], ... }] and how far it reaches. */
function blocksOf(k) {
  let b = blocks.get(k); if (b) return b;
  const r = i => hash(k * 31 + 7, i * 17 + 3), big = SIZE[k], out = [];
  const add = (x, y, rx, ry, h, seed) => {
    const planes = [], n = 7, a0 = r(seed) * 6.28;
    const cut = (nx, ny, nz, f, tone) => { const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; const d = f * Math.hypot(nx * rx, ny * ry, nz * h); planes.push([nx, ny, nz, d + nx * x + ny * y, tone]); };
    for (let i = 0; i < n; i++) { const a = a0 + (i + (r(seed + i + 1) - 0.5) * 0.6) / n * 6.28; cut(Math.cos(a), Math.sin(a), 0.12 + r(seed + i + 20) * 0.35, 0.86 + r(seed + i + 30) * 0.14, r(seed + i + 40) - 0.5); }
    for (let i = 0; i < 4; i++) { const a = a0 + 1 + (i + (r(seed + i + 50) - 0.5) * 0.5) / 4 * 6.28; cut(Math.cos(a), Math.sin(a), 0.9 + r(seed + i + 60) * 0.7, 0.86 + r(seed + i + 70) * 0.1, r(seed + i + 80) - 0.5); }
    cut((r(seed + 90) - 0.5) * 0.4, (r(seed + 91) - 0.5) * 0.4, 1, 0.9, 0.1); out.push(planes);
  };
  const a = r(0) * 6.28, c = Math.cos(a), s = Math.sin(a);
  add(0, 0, 3 * big, 2.5 * big, 2.7 * big, 100); add(2.9 * big * c, 2.9 * big * s, 1.7 * big, 1.4 * big, 1.5 * big, 200);
  if (k & 1) add(-2.6 * big * c + 1.2 * s, -2.6 * big * s - 1.2 * c, 1.1 * big, 1.2 * big, 0.9 * big, 300);
  blocks.set(k, b = { list: out, reach: 5.2 * big, high: 3 * big }); return b;
}

/** Where a line p + e * (dx, dy, dz) is inside a block: [from, to, the plane it leaves by] or null. */
function through(planes, x, y, z, dx, dy, dz) {
  let lo = -1e9, hi = 1e9, by = 0;
  for (let i = 0; i < planes.length; i++) { const p = planes[i], q = p[0] * dx + p[1] * dy + p[2] * dz, d = p[3] - p[0] * x - p[1] * y - p[2] * z; if (Math.abs(q) < 1e-9) { if (d < 0) return null; } else if (q > 0) { if (d / q < hi) { hi = d / q; by = i; } } else if (d / q > lo) lo = d / q; }
  return hi > lo ? [lo, hi, by] : null;
}

/** Draw rock k at S pixels a unit. */
export function drawRock(k, S) {
  const { list, reach, high } = blocksOf(k), ox = -Math.ceil(reach * 1.5 * S), oy = -Math.ceil((reach * 0.8 + high) * S), w = -2 * ox, h = Math.ceil((reach * 0.8 + 1) * S) - oy, N = w * h, [lx, ly, lz] = LG;
  const col = new Uint32Array(N), dep = new Float32Array(N).fill(-Infinity), face = new Int16Array(N), lev = new Float32Array(N), moss = new Uint8Array(N), up = new Float32Array(N), snow = new Uint8Array(N);
  for (let Y = 1; Y < h - 1; Y++) for (let X = 1; X < w - 1; X++) {
    const u = (ox + X + 0.5) / S, v = (oy + Y + 0.5) / S, x0 = v + u / 2, y0 = v - u / 2; let e = 0, best = null, bi = 0;      // e: height; below 0 it is in the ground
    list.forEach((b, i) => { const t = through(b, x0, y0, 0, 1, 1, 1); if (t && t[1] > e) { e = t[1]; best = b[t[2]]; bi = i * 32 + t[2] + 1; } }); if (!best) continue;
    const q = Y * w + X, x = x0 + e, y = y0 + e, [nx, ny, nz, , tone] = best, sun = nx * lx + ny * ly + nz * lz;
    const over = sun > 0 && list.some(b => { const t = through(b, x + nx * 0.05, y + ny * 0.05, e + nz * 0.05, lx, ly, lz); return t && t[1] > 0.15 && t[0] > -0.1; });
    dep[q] = x + y + e; face[q] = bi; up[q] = nz < 0.3 ? 9 : 1.15 - nz * 0.75 + (hash(Math.floor(x * 1.3 + 9), Math.floor(y * 1.3 + 9)) - 0.5) * 0.3; lev[q] = 0.2 + 0.68 * Math.max(0, over ? 0.1 : sun) + 0.12 * Math.max(0, nz) + tone * 0.1 - (e < 0.5 ? 0.12 : 0);
    const patch = hash(Math.floor(x * 0.9 + 40), Math.floor(y * 0.9 + 40) + k * 9) * 0.6 + hash(Math.floor(x * 2.2 + 90), Math.floor(y * 2.2 + 90)) * 0.4;
    if (nz > 0.6 && patch > 0.62) moss[q] = 1;
    else if (S > 1) { const c = Math.abs((x * 0.8 + y * 0.35 + e * 0.9 + k) % 3.1 - 1.5 + Math.sin(y * 2.3 + e * 1.7) * 0.22); if (c < 0.5 / S && hash(bi, k) < 0.5) lev[q] -= 0.2; else if (hash(Math.floor(X / 3), Math.floor((Y + oy) / 2) + k * 7) > 0.94) lev[q] -= 0.13; }
  }
  for (let q = w; q < N - w; q++) if (face[q]) {
    // a light edge where two faces meet on the lit side, a dark one where a block stands before another
    let l = lev[q]; const over = q - w, left = q - 1; if (dep[q + w] - dep[q] > 1.2 || dep[q + 1] - dep[q] > 1.2 || dep[left] - dep[q] > 1.2) l -= 0.2; else if (S > 1 && ((face[over] && face[over] !== face[q]) || (face[left] && face[left] !== face[q]))) l += 0.11;
    const r = moss[q] ? MOSS : STONE; col[q] = r[Math.max(0, Math.min(r.length - 1, Math.floor((moss[q] ? l * 0.95 : l) * r.length)))]; snow[q] = byteOf(up[q], 1 + l * 4.6);
  }
  const D = dep.slice(); for (let q = w; q < N - w; q++) if (!face[q]) {
    let bd = -Infinity, b = -1, lit = false; for (const [p, on] of [[q - 1, 0], [q + 1, 1], [q - w, 0], [q + w, 1]]) if (face[p] && dep[p] > bd) { bd = dep[p]; b = p; lit = on; }
    if (b >= 0) { col[q] = lit ? mul(STONE[1], 0.78, 0.78, 0.86) : mul(STONE[0], 0.72, 0.72, 0.8); D[q] = bd - 0.05; }
  }
  return { w, h, ox, oy, col, dep: D, snow };
}

/** Its shadow on level ground: at(x, y) for each unit it covers. */
export function rockShade(k, at) {
  const { list, reach, high } = blocksOf(k), R = Math.ceil(reach + high * 2.4), [lx, ly, lz] = LG;
  for (let y = -R; y < R; y++) for (let x = -R; x < R; x++) if (list.some(b => { const t = through(b, x + 0.5, y + 0.5, 0, lx, ly, lz); return t && t[1] > 0.2; })) at(x, y);
}
