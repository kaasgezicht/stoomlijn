// Buildings in the terrain chunks (map.objects): each kind's voxel model, rendered once per
// quarter turn, with every pixel assigned to the footprint tile of the voxel it shows. A
// chunk draws only the pixels of its own tiles, so a building across a chunk edge is drawn
// exactly once, without seams, and the chunk image only needs room above its own land.
import { build, render, hash, LG } from './voxel.js';
import { GLASS, DARK_WINDOW, EVENING_WINDOW, LATE_WINDOW, inShade } from './light.js';
import { PALETTE } from '../models/palette.js';
import { cottage, farmhouse, barn, fencePiece } from '../models/sites/houses.js';
import * as TOWN from '../models/sites/town.js';
import { VILLAGES } from '../sim/data.js';
import * as IND from '../models/sites/industry.js';
import { TILE, LEVEL_Z } from '../sim/map.js';

// kind -> recipe(v) and its footprint at rot 0 (len along x, depth along y, in tiles)
export const KINDS = {
  cottage: { recipe: cottage, len: 1, depth: 1 },
  ...Object.fromEntries(['house', 'inn', 'terrace', 'shop', 'block', 'church', 'townhall'].map(k => [k, { recipe: TOWN[k], len: VILLAGES.kinds[k].len, depth: VILLAGES.kinds[k].depth }])),
  farmhouse: { recipe: farmhouse, len: 1, depth: 1 },
  barn: { recipe: barn, len: 2, depth: 1 },
  fence: { recipe: fencePiece, len: 1, depth: 1 },
  sawmill: { recipe: IND.sawmill, len: 8, depth: 4 }, workshop: { recipe: IND.workshop, len: 6, depth: 3 },
  coalmine: { recipe: IND.coalmine, len: 8, depth: 4 }, ironmine: { recipe: IND.ironmine, len: 7, depth: 4 },
  factory: { recipe: IND.factory, len: 10, depth: 4 },
};
const SX = -LG[0] / LG[2], SY = -LG[1] / LG[2];
const models = new Map(), looks = new Map();

/**
 * The look of a kind (variant v) turned rot quarter turns: { spr, dark, own, w, h, foot }.
 * Sprite origin = footprint middle on the ground; own[k] = footprint tile of pixel k (j * w + i)
 * or -1; foot = shadow cells [dx, dy, ...] (world units from the middle) on flat ground.
 */
export function objectLook(kind, v, rot) {
  const key = `${kind}/${v}/${rot}`;
  let L = looks.get(key);
  if (L) return L;
  const K = KINDS[kind];
  if (!K) throw new Error(`no building kind "${kind}"`);
  const mk = `${kind}/${v}`, m = models.get(mk) || models.set(mk, build(K.recipe(v), PALETTE)).get(mk);
  const th = rot * Math.PI / 2, spr = render(m, th, PALETTE), c = Math.cos(th), s = Math.sin(th);
  const w = rot & 1 ? K.depth : K.len, h = rot & 1 ? K.len : K.depth;
  // the footprint tile of each voxel (clamped: eaves that overhang belong to the tile under them)
  const vt = new Int16Array(m.n), cells = new Set();
  for (let q = 0; q < m.n; q++) {
    const o = q * 7, x = m.p[o], y = m.p[o + 1], z = m.p[o + 2], X = x * c - y * s, Y = x * s + y * c;
    const i = Math.min(w - 1, Math.max(0, Math.floor(X / TILE + w / 2))), j = Math.min(h - 1, Math.max(0, Math.floor(Y / TILE + h / 2)));
    vt[q] = j * w + i;
    if (z >= 0.5) cells.add((Math.floor(X + SX * z) + 512) * 1024 + Math.floor(Y + SY * z) + 512);
  }
  const own = new Int16Array(spr.w * spr.h);
  for (let k = 0; k < own.length; k++) own[k] = spr.vox[k] >= 0 ? vt[spr.vox[k]] : -1;
  const foot = [];
  for (const k of cells) foot.push(Math.floor(k / 1024) - 512, (k % 1024) - 512);
  const dark = { ...spr, col: spr.col.map(cc => (cc ? inShade(cc) : 0)) };
  windows(m, spr, dark, HOMES.has(kind), v);
  L = { spr, dark, own, w, h, foot };
  looks.set(key, L);
  return L;
}

const HOMES = new Set(['cottage', 'farmhouse', 'house', 'terrace', 'shop', 'block', 'church', 'townhall']);
/** Which windows are lit when (light.js): each window, a clump of glass, gets its own hours. Homes sleep, works and the inn do not. */
function windows(m, spr, dark, home, v) {
  const G = PALETTE.MI.glass, at = new Map(), of = new Map(), key = (x, y, z) => (Math.round(x * 2) + 256) * 262144 + (Math.round(y * 2) + 256) * 512 + Math.round(z * 2) + 64;
  for (let q = 0; q < m.n; q++) if (m.p[q * 7 + 6] === G) at.set(key(m.p[q * 7] - 0.25, m.p[q * 7 + 1] - 0.25, m.p[q * 7 + 2] - 0.25), q);
  let n = 0;
  for (const first of at.values()) {
    if (of.has(first)) continue;
    const r = hash(n * 7 + 3, v * 31 + m.n), todo = [first]; n++;
    const tag = home ? (r < 0.22 ? DARK_WINDOW : r < 0.6 ? EVENING_WINDOW : r < 0.94 ? LATE_WINDOW : 0) : (r < 0.2 ? DARK_WINDOW : 0);
    of.set(first, tag);
    while (todo.length) {
      const o = todo.pop() * 7;
      for (let dx = -1; dx <= 1; dx += 0.5) for (let dy = -1; dy <= 1; dy += 0.5) for (let dz = -1; dz <= 1; dz += 0.5) {
        const q = at.get(key(m.p[o] - 0.25 + dx, m.p[o + 1] - 0.25 + dy, m.p[o + 2] - 0.25 + dz));
        if (q !== undefined && !of.has(q)) { of.set(q, tag); todo.push(q); }
      }
    }
  }
  for (const s of [spr, dark]) for (let k = 0; k < s.col.length; k++) if (GLASS.has(s.col[k])) s.col[k] = (s.col[k] ^ (of.get(spr.vox[k]) || 0)) >>> 0;
}

/** How far (px) a kind's pixels reach above the top corner of the tile they belong to: a chunk
 *  image must have that much room above its land. */
export function kindHeight(kind, v = 0) {
  let top = 0;
  for (let rot = 0; rot < 4; rot++) {
    const L = objectLook(kind, v, rot), s = L.spr;
    for (let k = 0; k < s.dep.length; k++) {
      if (s.dep[k] === -Infinity) continue;
      const i = L.own[k] % L.w, j = Math.floor(L.own[k] / L.w), tileTop = ((i - L.w / 2) + (j - L.h / 2)) * TILE / 2;
      top = Math.max(top, tileTop - (s.oy + Math.floor(k / s.w)));
    }
  }
  return top;
}

/**
 * The things to draw for chunk data d: [{ look, X, Y, Z (world units of the look's origin),
 * fx, fy (footprint tile origin) }]. Fences become one piece per edge tile, standing on the land.
 */
export function objectsIn(d) {
  const out = [];
  for (const o of d.objs || []) {
    if (o.kind !== 'fence') {
      out.push({ look: objectLook(o.kind, o.v, o.rot), X: (o.x + o.w / 2) * TILE, Y: (o.y + o.h / 2) * TILE, Z: o.z * LEVEL_Z, fx: o.x, fy: o.y, shadow: true });
      continue;
    }
    const pieces = [];
    for (let i = 0; i < o.w; i++) pieces.push([o.x + i, o.y, 0, o.x + i + 0.5, o.y], [o.x + i, o.y + o.h - 1, 0, o.x + i + 0.5, o.y + o.h]);
    for (let j = 0; j < o.h; j++) pieces.push([o.x, o.y + j, 1, o.x, o.y + j + 0.5], [o.x + o.w - 1, o.y + j, 1, o.x + o.w, o.y + j + 0.5]);
    for (const [tx, ty, r, ex, ey] of pieces) {
      const Z = edgeHeight(d, ex, ey, r);
      if (Z !== null) out.push({ look: objectLook('fence', 0, r), X: ex * TILE, Y: ey * TILE, Z, fx: tx, fy: ty, shadow: false });
    }
  }
  return out;
}

/** Height (world units) at the middle of a tile edge from the margin heights; null off the data. */
function edgeHeight(d, ex, ey, r) {
  const { M, mh, n, x0, y0 } = d, hw = n + 2 * M + 1;
  const a = r ? [ex, Math.floor(ey)] : [Math.floor(ex), ey], b = r ? [ex, Math.floor(ey) + 1] : [Math.floor(ex) + 1, ey];
  const at = ([x, y]) => { const i = x - x0 + M, j = y - y0 + M; return i >= 0 && j >= 0 && i < hw && j < hw ? mh[j * hw + i] : null; };
  const ha = at(a), hb = at(b);
  return ha === null || hb === null ? null : (ha + hb) / 2 * LEVEL_Z;
}
