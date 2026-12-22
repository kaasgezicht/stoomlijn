// Trees in the terrain chunks: where each tree on a tile stands, its sprite (voxel models
// from models/scenery/trees.js, built on first use in each worker) and the shadow it
// casts on the ground. Positions depend only on the tile, so every chunk agrees.
import { build, render, hash, hash3, LG } from './voxel.js';
import { PALETTE } from '../models/palette.js';
import { tree, pine, bush } from '../models/scenery/trees.js';
import { rock } from '../models/sites/houses.js';
import { inShade } from './light.js';
import { TILE, LEVEL_Z, FLAG } from '../sim/map.js';

// kind (FLAG.kindMask): broadleaf, pine, bush, yellow broadleaf -> recipe variants; kind 4: rocks (FLAG.rockMask)
export const ROCK = 4;
const VARIANTS = [
  [() => tree(3, 0), () => tree(10, 1), () => tree(17, 0), () => tree(24, 1)],
  [() => pine(1), () => pine(2), () => pine(3)],
  [() => bush(1, 'flowerR'), () => bush(2, 'flowerY'), () => bush(3, 'flowerW')],
  [() => tree(31, 0, 'leafA'), () => tree(38, 1, 'leafA')],
  [() => rock(1, 1), () => rock(5, 1.4), () => rock(9, 2)],
];
const TURNS = [0, 2.2];                      // two headings per variant, for variety
const SX = -LG[0] / LG[2], SY = -LG[1] / LG[2];  // ground offset of a shadow per unit of height
const cache = new Map();

/** Sprite + shadow footprint of one tree look: { spr, dark (sprite in land shadow), foot: [dx, dy, ...] }. */
export function treeLook(kind, v, r) {
  const key = (kind * 8 + v) * 2 + r;
  let t = cache.get(key);
  if (t) return t;
  const mk = `m${kind},${v}`, m = cache.get(mk) || cache.set(mk, build(VARIANTS[kind][v](), PALETTE)).get(mk);
  const th = TURNS[r], spr = render(m, th, PALETTE);
  const dark = { ...spr, col: spr.col.map(c => (c ? inShade(c) : 0)) };
  // shadow on flat ground: every voxel moved along the light by its height, on a 1-unit grid
  const c = Math.cos(th), s = Math.sin(th), cells = new Set();
  for (let q = 0; q < m.n; q++) {
    const o = q * 7, x = m.p[o], y = m.p[o + 1], z = m.p[o + 2];
    if (z < 0.5) continue;
    cells.add(`${Math.floor(x * c - y * s + SX * z)},${Math.floor(x * s + y * c + SY * z)}`);
  }
  const has = (x, y) => cells.has(`${x},${y}`), foot = [];
  for (const k of [...cells]) {                    // close the small holes between voxels
    const [x, y] = k.split(',').map(Number);
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (!has(a, b) && has(a + 1, b) + has(a - 1, b) + has(a, b + 1) + has(a, b - 1) >= 3) cells.add(`${a},${b}`);
    }
  }
  for (const k of cells) foot.push(...k.split(',').map(Number));
  // each sprite row's span, so drawing skips the empty sides
  let rows = new Int16Array(2 * spr.h);
  for (let y = 0; y < spr.h; y++) {
    let a = 0, b = spr.w;
    while (a < b && spr.dep[y * spr.w + a] === -Infinity) a++;
    while (b > a && spr.dep[y * spr.w + b - 1] === -Infinity) b--;
    rows[2 * y] = a; rows[2 * y + 1] = b;
  }
  spr.rows = rows; dark.rows = rows;
  t = { spr, dark, foot };
  cache.set(key, t);
  return t;
}

/** Build every tree look now (a chunk worker does this once, before its first chunk). */
export function warmTrees() {
  VARIANTS.forEach((list, kind) => list.forEach((_, v) => TURNS.forEach((_, r) => treeLook(kind, v, r))));
}

// spots inside a tile for 1, 2 or 3 trees (then jittered)
const SPOTS = [[], [[0.5, 0.5]], [[0.32, 0.36], [0.66, 0.66]], [[0.3, 0.3], [0.72, 0.42], [0.42, 0.74]]];

/** Height (levels) on a tile's surface, split into triangles exactly as the terrain is drawn. */
export function surface(hN, hE, hS, hW, fx, fy) {
  if (hN === hS && hE !== hW) {
    return fx >= fy ? hN + (hE - hN) * fx + (hS - hE) * fy : hN + (hW - hN) * fy + (hS - hW) * fx;
  }
  return fx + fy <= 1 ? hN + (hE - hN) * fx + (hW - hN) * fy : hS + (hW - hS) * (1 - fx) + (hE - hS) * (1 - fy);
}

/**
 * The trees and rocks on tiles (i, j) of chunk data d with -pad <= i, j < n + pad (from the
 * margin flags and heights): [{ i, j, X, Y, Z (world units), kind, v, r }].
 */
export function treesIn(d, pad) {
  const out = [], { n, M, mf, mh, x0, y0 } = d;
  if (!mf || !mh) return out;
  const an = n + 2 * M, hw = an + 1;
  for (let j = -pad; j < n + pad; j++) for (let i = -pad; i < n + pad; i++) {
    const f = mf[(j + M) * an + i + M], trees = (f & FLAG.treeMask) >> FLAG.treeShift, rocks = (f & FLAG.rockMask) >> FLAG.rockShift;
    const count = trees || rocks;
    if (!count) continue;
    const kind = trees ? (f & FLAG.kindMask) >> FLAG.kindShift : ROCK, tx = x0 + i, ty = y0 + j, k = (j + M) * hw + i + M;
    const hN = mh[k], hE = mh[k + 1], hS = mh[k + hw + 1], hW = mh[k + hw];
    for (let q = 0; q < count; q++) {
      const fx = SPOTS[count][q][0] + (hash3(tx, ty, q * 2) - 0.5) * 0.16;
      const fy = SPOTS[count][q][1] + (hash3(tx, ty, q * 2 + 1) - 0.5) * 0.16;
      const h = hash(tx * 3 + q, ty * 7 - q), nv = VARIANTS[kind].length;
      out.push({ i, j, X: (tx + fx) * TILE, Y: (ty + fy) * TILE, Z: surface(hN, hE, hS, hW, fx, fy) * LEVEL_Z,
        kind, v: Math.floor(h * nv) % nv, r: Math.floor(h * nv * 2) & 1 });
    }
  }
  return out;
}
