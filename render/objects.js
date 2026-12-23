// Buildings in the terrain chunks (map.objects): each kind's voxel model, rendered once per
// quarter turn, with every pixel assigned to the footprint tile of the voxel it shows. A
// chunk draws only the pixels of its own tiles, so a building across a chunk edge is drawn
// exactly once, without seams, and the chunk image only needs room above its own land.
import { build, render, hash, LG } from './voxel.js';
import { solid, draw } from './detail.js';
import { GLASS, DARK_WINDOW, inShade, shaded } from './light.js';
import { PALETTE } from '../models/palette.js';
import { BUILDINGS, DRESSES } from '../models/sites/index.js';
import { VILLAGES } from '../sim/data.js';
import * as IND from '../models/sites/industry.js';
import { TILE, LEVEL_Z } from '../sim/map.js';

// kind -> recipe(v) and its footprint at rot 0 (len along x, depth along y, in tiles)
export const KINDS = {
  ...Object.fromEntries(Object.entries({ ...VILLAGES.kinds, farmhouse: { len: 1, depth: 1 }, barn: { len: 2, depth: 1 }, fence: { len: 1, depth: 1 } }).map(([k, { len, depth }]) => [k, { recipe: BUILDINGS[k], len, depth, fine: true }])),
  sawmill: { recipe: IND.sawmill, len: 8, depth: 4 }, workshop: { recipe: IND.workshop, len: 6, depth: 3 },
  coalmine: { recipe: IND.coalmine, len: 8, depth: 4 }, ironmine: { recipe: IND.ironmine, len: 7, depth: 4 },
  factory: { recipe: IND.factory, len: 10, depth: 4 },
};
const SX = -LG[0] / LG[2], SY = -LG[1] / LG[2];
const models = new Map(), looks = new Map(), grids = new Map();

/**
 * The look of a kind (variant v) turned rot quarter turns: { spr, dark, own, w, h, foot }.
 * Sprite origin = footprint middle on the ground; own[k] = footprint tile of pixel k (j * w + i)
 * or -1; foot = shadow cells [dx, dy, ...] (world units from the middle) on flat ground.
 */
export function objectLook(kind, v, rot, dress = 0) {
  const key = `${kind}/${v}/${rot}/${dress}`;
  let L = looks.get(key);
  if (L) return L;
  const K = KINDS[kind];
  if (!K) throw new Error(`no building kind "${kind}"`);
  if (K.fine) { L = fineLook(K, v, rot, dress); looks.set(key, L); return L; }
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
  windows(m, spr, dark, v);
  L = { spr, dark, own, w, h, foot };
  looks.set(key, L);
  return L;
}

/** Which of its small differences a building at tile (x, y) has: never that of its neighbours in the street. */
export const dressOf = (x, y) => (x + y) % DRESSES;
/** The same for a kind in the detailed style (models/sites/index.js): its windows know their own hours already. */
function fineLook(K, v, rot, dress) {
  const gk = `${K.recipe.name}/${v}/${dress}`, g = grids.get(gk) || grids.set(gk, solid(K.recipe(v, 1, dress), PALETTE, 1)).get(gk);
  const th = rot * Math.PI / 2, spr = draw(g, th, PALETTE), c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th)), w = rot & 1 ? K.depth : K.len, h = rot & 1 ? K.len : K.depth, { nx, ny, nz, o, st } = g;
  const own = new Int16Array(spr.w * spr.h).fill(-1), cells = new Set(), foot = [];
  const turned = q => { const x = o[0] + (q % nx + 0.5) * st, y = o[1] + (Math.floor(q / nx) % ny + 0.5) * st; return [x * c - y * s, x * s + y * c]; };
  for (let k = 0; k < own.length; k++) if (spr.at[k] >= 0) { const [X, Y] = turned(spr.at[k]); own[k] = Math.min(h - 1, Math.max(0, Math.floor(Y / TILE + h / 2))) * w + Math.min(w - 1, Math.max(0, Math.floor(X / TILE + w / 2))); }
  for (let q = 0; q < g.g.length; q++) if (g.g[q]) { const z = o[2] + (Math.floor(q / (nx * ny)) + 0.5) * st; if (z < 0.5) continue; const [X, Y] = turned(q); cells.add((Math.floor(X + SX * z) + 512) * 1024 + Math.floor(Y + SY * z) + 512); }
  for (const k of cells) foot.push(Math.floor(k / 1024) - 512, (k % 1024) - 512);
  delete spr.at; return { spr, dark: { ...spr, col: spr.col.map(cc => (cc ? shaded(cc) : 0)) }, own, w, h, foot };
}
/** Which windows of a works are lit after dark (light.js): each window, a clump of glass, is on or off. */
function windows(m, spr, dark, v) {
  const G = PALETTE.MI.glass, at = new Map(), of = new Map(), key = (x, y, z) => (Math.round(x * 2) + 256) * 262144 + (Math.round(y * 2) + 256) * 512 + Math.round(z * 2) + 64;
  for (let q = 0; q < m.n; q++) if (m.p[q * 7 + 6] === G) at.set(key(m.p[q * 7] - 0.25, m.p[q * 7 + 1] - 0.25, m.p[q * 7 + 2] - 0.25), q);
  let n = 0;
  for (const first of at.values()) {
    if (of.has(first)) continue;
    const r = hash(n * 7 + 3, v * 31 + m.n), todo = [first]; n++;
    const tag = r < 0.2 ? DARK_WINDOW : 0;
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

/** What an object of the map consists of, on land whose height (world units) at the middle of a tile edge is edge(ex, ey, r): the
 *  building itself, or a fence's pieces, one a tile edge: { kind, v, rot, dress, X, Y, Z, fx, fy (its footprint's tile), shadow }. */
export function thingsOf(o, edge) {
  if (o.kind !== 'fence') return [{ kind: o.kind, v: o.v, rot: o.rot, dress: KINDS[o.kind].fine ? dressOf(o.x, o.y) : 0, X: (o.x + o.w / 2) * TILE, Y: (o.y + o.h / 2) * TILE, Z: o.z * LEVEL_Z, fx: o.x, fy: o.y, shadow: true }];
  const out = [], put = (fx, fy, r, ex, ey) => { const Z = edge(ex, ey, r); if (Z !== null) out.push({ kind: 'fence', v: 0, rot: r, dress: 0, X: ex * TILE, Y: ey * TILE, Z, fx, fy, shadow: false }); };
  for (let i = 0; i < o.w; i++) { put(o.x + i, o.y, 0, o.x + i + 0.5, o.y); put(o.x + i, o.y + o.h - 1, 0, o.x + i + 0.5, o.y + o.h); }
  for (let j = 0; j < o.h; j++) { put(o.x, o.y + j, 1, o.x, o.y + j + 0.5); put(o.x + o.w - 1, o.y + j, 1, o.x + o.w, o.y + j + 0.5); }
  return out;
}

/**
 * The things to draw for chunk data d: [{ look, X, Y, Z (world units of the look's origin),
 * fx, fy (footprint tile origin) }]. Bare data (render/buildings.js) leaves out the kinds that have sprites of their own.
 */
export function objectsIn(d) {
  const out = [];
  for (const o of d.objs || []) if (!d.bare || !KINDS[o.kind].fine) for (const t of thingsOf(o, (ex, ey, r) => edgeHeight(d, ex, ey, r))) out.push({ ...t, look: objectLook(t.kind, t.v, t.rot, t.dress) });
  return out;
}

/** Height (world units) at the middle of a tile edge from the margin heights; null off the data. */
export function edgeHeight(d, ex, ey, r) {
  const { M, mh, n, x0, y0 } = d, hw = n + 2 * M + 1;
  const a = r ? [ex, Math.floor(ey)] : [Math.floor(ex), ey], b = r ? [ex, Math.floor(ey) + 1] : [Math.floor(ex) + 1, ey];
  const at = ([x, y]) => { const i = x - x0 + M, j = y - y0 + M; return i >= 0 && j >= 0 && i < hw && j < hw ? mh[j * hw + i] : null; };
  const ha = at(a), hb = at(b);
  return ha === null || hb === null ? null : (ha + hb) / 2 * LEVEL_Z;
}
