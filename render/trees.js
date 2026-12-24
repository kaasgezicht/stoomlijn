// Trees in the terrain chunks: where each tree on a tile stands, its sprite (models/scenery/, drawn by render/foliage.js on
// first use in each worker) and the shadow it casts on the ground; rocks: render/boulder.js. What grows where: render/woods.js.
// Positions depend only on the tile, so every chunk agrees.
import { hash, hash3 } from './voxel.js';
import { drawRock, rockShade, KINDS, ROCK } from './boulder.js';
import { LOOKS } from '../models/scenery/looks.js';
import { shapeOf } from './season.js';
import { plantAt, stepOf } from '../models/scenery/year.js';
import { drawPlant, laid, shade } from './foliage.js';
import { landAround, treeKind, undergrowth } from './woods.js';
import { inShade } from './light.js';
import { TILE, LEVEL_Z, FLAG, GROUND } from '../sim/map.js';

export { ROCK };
const cache = new Map(), G = 128;                 // the grid a shadow is made on: 64 units to every side

/** Where each row of a sprite begins and ends, so drawing skips the empty sides. */
function rowsOf({ w, h, dep }) {
  const rows = new Int16Array(2 * h);
  for (let y = 0; y < h; y++) { let a = 0, b = w; const o = y * w; while (a < b && dep[o + a] === -Infinity) a++; while (b > a && dep[o + b - 1] === -Infinity) b--; rows[2 * y] = a; rows[2 * y + 1] = b; }
  return rows;
}

const MANY = 420;                                 // looks kept: those of three or four steps of the year
/** Sprite + shadow footprint of a look at a step of the year (render/season.js; none: summer): { spr, dark (sprite in land shadow) }. */
export function treeLook(id, stage) {
  const step = stage === undefined || id >= ROCK ? undefined : stepOf(id, stage), key = step === undefined ? id : id + (step + 1) * 1000;
  let t = cache.get(key); if (t) return t; if (cache.size > MANY) for (const k of cache.keys()) { if (k >= 1000) cache.delete(k); if (cache.size < MANY * 0.7) break; }
  let spr; if (id >= ROCK) spr = drawRock(id - ROCK, 1); else { const { w, h, ox, oy, col, dep } = drawPlant(plantAt(id, step), 1, LOOKS[id].th, id); spr = { w, h, ox, oy, col, dep }; }
  spr.rows = rowsOf(spr); const dark = { ...spr, col: spr.col.map(c => (c ? inShade(c) : 0)) };
  t = { spr, dark }; cache.set(key, t); return t;
}
const feet = new Map();
/** The ground a look's shadow covers at a step of the year: [dx, dy, ...] on a 1-unit grid. */
export function treeFoot(id, stage) {
  const step = stage === undefined || id >= ROCK ? undefined : stepOf(id, stage), key = step === undefined ? id : id + (step + 1) * 1000; let foot = feet.get(key); if (foot) return foot;
  const cells = new Uint8Array(G * G), put = (x, y) => { cells[(y + G / 2) * G + x + G / 2] = 1; }; foot = [];
  if (id >= ROCK) rockShade(id - ROCK, put); else shade(laid(plantAt(id, step), 1, LOOKS[id].th), 1, put);
  for (let k = 0; k < G * G; k++) if (cells[k]) foot.push(k % G - G / 2, Math.floor(k / G) - G / 2); feet.set(key, foot); return foot;
}

/** Build every look of a step of the year now: a chunk worker at its start. */
export function warmTrees(stage) { LOOKS.forEach((_, id) => { treeLook(id, stage); treeFoot(id, shapeOf(stage).as); }); for (let k = 0; k < KINDS; k++) treeLook(ROCK + k); }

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
 * margin flags and heights): [{ i, j, X, Y, Z (world units), id: its look }].
 */
export function treesIn(d, pad, A = null) {
  const out = [], { n, M, mf, mh, x0, y0 } = d;
  if (!mf || !mh) return out;
  const an = n + 2 * M, hw = an + 1; A ||= landAround(d);
  for (let j = -pad; j < n + pad; j++) for (let i = -pad; i < n + pad; i++) {
    const f = mf[(j + M) * an + i + M], trees = (f & FLAG.treeMask) >> FLAG.treeShift, rocks = (f & FLAG.rockMask) >> FLAG.rockShift;
    const count = trees || rocks;
    if (!count) continue;
    const kind = (f & FLAG.kindMask) >> FLAG.kindShift, tx = x0 + i, ty = y0 + j, k = (j + M) * hw + i + M;
    const hN = mh[k], hE = mh[k + 1], hS = mh[k + hw + 1], hW = mh[k + hw];
    for (let q = 0; q < count; q++) {
      const fx = SPOTS[count][q][0] + (hash3(tx, ty, q * 2) - 0.5) * 0.16;
      const fy = SPOTS[count][q][1] + (hash3(tx, ty, q * 2 + 1) - 0.5) * 0.16;
      out.push({ i, j, X: (tx + fx) * TILE, Y: (ty + fy) * TILE, Z: surface(hN, hE, hS, hW, fx, fy) * LEVEL_Z,
        id: trees ? treeKind(A, tx, ty, i, j, q, count, kind, hN) : ROCK + Math.floor(hash(tx * 3 + q, ty * 7 - q) * KINDS) });
    }
  }
  return out;
}

/** The undergrowth, hedges and orchards there, in the same form. They give way to track, buildings and stations. */
export function bushesIn(d, pad, A = null) {
  const out = [], { n, M, mf, mg, mh, x0, y0, track } = d;
  if (!mf || !mh) return out;
  const an = n + 2 * M, hw = an + 1, field = (i, j) => { const g = mg[(j + M) * an + i + M]; return g === GROUND.wheat || g === GROUND.plough; }; A ||= landAround(d);
  for (let j = -pad; j < n + pad; j++) for (let i = -pad; i < n + pad; i++) {
    const tx = x0 + i, ty = y0 + j, t = (j + M) * an + i + M, k = (j + M) * hw + i + M;
    const hN = mh[k], hE = mh[k + 1], hS = mh[k + hw + 1], hW = mh[k + hw], lo = Math.min(hN, hE, hS, hW), free = !track?.bits[(j + track.pad) * track.an + i + track.pad];
    undergrowth(A, tx, ty, i, j, mg[t], mf[t], free && lo > 0, Math.max(hN, hE, hS, hW) - lo, hN, field, (fx, fy, id) => out.push({ i, j, X: (tx + fx) * TILE, Y: (ty + fy) * TILE, Z: surface(hN, hE, hS, hW, fx, fy) * LEVEL_Z, id }));
  }
  return out;
}

/** All of them. */
export function plantsIn(d, pad) { if (!d.mf || !d.mh) return []; const A = landAround(d); return [...treesIn(d, pad, A), ...bushesIn(d, pad, A)]; }
