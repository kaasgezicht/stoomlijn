// Buildings in the terrain chunks (map.objects) at 1x and further out: each kind's voxel model, rendered once per
// quarter turn, with every pixel assigned to the footprint tile of the voxel it shows. A
// chunk draws only the pixels of its own tiles, so a building across a chunk edge is drawn
// exactly once, without seams, and the chunk image only needs room above its own land.
import { LG } from './voxel.js';
import { solid, draw } from './detail.js';
import { PALETTE } from '../models/palette.js';
import { BUILDINGS, DRESSES, SITES, PARTS } from '../models/sites/index.js';
import { VILLAGES } from '../sim/data.js';
import { TILE, LEVEL_Z } from '../sim/map.js';

// kind -> recipe(v, S, dress) and its footprint at rot 0 (len along x, depth along y, in tiles); a works has parts instead, kinds
// of their own ('factory.furnace') whose middle is (dx, dy) world units from that of the site
export const KINDS = {
  ...Object.fromEntries(Object.entries({ ...VILLAGES.kinds, farmhouse: { len: 1, depth: 1 }, barn: { len: 2, depth: 1 }, fence: { len: 1, depth: 1 } }).map(([k, { len, depth }]) => [k, { recipe: BUILDINGS[k], len, depth }])),
  ...Object.fromEntries(Object.entries(SITES).map(([k, { len, depth, parts }]) => [k, { len, depth, parts: Object.keys(parts).map(p => `${k}.${p}`) }])), ...PARTS,
};
const SX = -LG[0] / LG[2], SY = -LG[1] / LG[2];
const looks = new Map(), grids = new Map();

/**
 * The look of a kind (variant v) turned rot quarter turns: { spr, own, w, h, foot }.
 * Sprite origin = footprint middle on the ground; own[k] = footprint tile of pixel k (j * w + i)
 * or -1; foot = shadow cells [dx, dy, ...] (world units from the middle) on flat ground.
 */
export function objectLook(kind, v, rot, dress = 0) {
  const key = `${kind}/${v}/${rot}/${dress}`;
  let L = looks.get(key);
  if (L) return L;
  const K = KINDS[kind];
  if (!K?.recipe) throw new Error(`no building kind "${kind}"`);
  L = lookOf(kind, K, v, rot, dress); looks.set(key, L); return L;
}

/** The looks a map's buildings have, the most common first, as [kind, v, rot, dress]: what a chunk worker makes in its spare time, so that no chunk waits for one. */
export function looksOf(map, most = 150) {
  const n = new Map(); for (const o of map.objects || []) for (const t of thingsOf(o, () => 0)) { const k = `${t.kind}/${t.v}/${t.rot}/${t.dress}`; n.set(k, (n.get(k) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, most).map(([k]) => { const [kind, ...r] = k.split('/'); return [kind, ...r.map(Number)]; });
}

/** Which of its small differences a building at tile (x, y) has: never that of its neighbours in the street. */
export const dressOf = (x, y) => (x + y) % DRESSES;
function lookOf(kind, K, v, rot, dress) {
  const gk = `${kind}/${v}/${dress}`, g = grids.get(gk) || grids.set(gk, solid(K.recipe(v, 1, dress), PALETTE, 1)).get(gk);
  const th = rot * Math.PI / 2, spr = draw(g, th, PALETTE, undefined, true), c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th)), w = rot & 1 ? K.depth : K.len, h = rot & 1 ? K.len : K.depth, { nx, ny, nz, o, st } = g;
  const own = new Int16Array(spr.w * spr.h).fill(-1), cells = new Set(), foot = [];
  const turned = q => { const x = o[0] + (q % nx + 0.5) * st, y = o[1] + (Math.floor(q / nx) % ny + 0.5) * st; return [x * c - y * s, x * s + y * c]; };
  for (let k = 0; k < own.length; k++) if (spr.at[k] >= 0) { const [X, Y] = turned(spr.at[k]); own[k] = Math.min(h - 1, Math.max(0, Math.floor(Y / TILE + h / 2))) * w + Math.min(w - 1, Math.max(0, Math.floor(X / TILE + w / 2))); }
  for (let q = 0; q < g.g.length; q++) if (g.g[q]) { const z = o[2] + (Math.floor(q / (nx * ny)) + 0.5) * st; if (z < 0.5) continue; const [X, Y] = turned(q); cells.add((Math.floor(X + SX * z) + 512) * 1024 + Math.floor(Y + SY * z) + 512); }
  for (const k of cells) foot.push(Math.floor(k / 1024) - 512, (k % 1024) - 512);
  delete spr.at; return { spr, own, w, h, foot };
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
 *  building itself, the parts of a works, or a fence's pieces, one a tile edge: { kind, v, rot, dress, X, Y, Z, fx, fy (its footprint's tile), shadow }. */
export function thingsOf(o, edge) {
  const at = { v: o.v, rot: o.rot, dress: 0, X: (o.x + o.w / 2) * TILE, Y: (o.y + o.h / 2) * TILE, Z: o.z * LEVEL_Z, fx: o.x, fy: o.y, shadow: true }, { parts } = KINDS[o.kind];
  if (parts) return parts.map(kind => {
    const { len, depth, dx, dy } = KINDS[kind], [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][o.rot], X = at.X + dx * c - dy * s, Y = at.Y + dx * s + dy * c;
    return { ...at, kind, v: 0, X, Y, fx: Math.round(X / TILE - (o.rot & 1 ? depth : len) / 2), fy: Math.round(Y / TILE - (o.rot & 1 ? len : depth) / 2) };
  });
  if (o.kind !== 'fence') return [{ ...at, kind: o.kind, dress: dressOf(o.x, o.y) }];
  const out = [], put = (fx, fy, r, ex, ey) => { const Z = edge(ex, ey, r); if (Z !== null) out.push({ kind: 'fence', v: 0, rot: r, dress: 0, X: ex * TILE, Y: ey * TILE, Z, fx, fy, shadow: false }); };
  for (let i = 0; i < o.w; i++) { put(o.x + i, o.y, 0, o.x + i + 0.5, o.y); put(o.x + i, o.y + o.h - 1, 0, o.x + i + 0.5, o.y + o.h); }
  for (let j = 0; j < o.h; j++) { put(o.x, o.y + j, 1, o.x, o.y + j + 0.5); put(o.x + o.w - 1, o.y + j, 1, o.x + o.w, o.y + j + 0.5); }
  return out;
}

/**
 * The things to draw for chunk data d: [{ look, X, Y, Z (world units of the look's origin),
 * fx, fy (footprint tile origin) }]. Bare data has none of them: they have sprites of their own (render/buildings.js).
 */
export function objectsIn(d) {
  const out = [];
  if (!d.bare) for (const o of d.objs || []) for (const t of thingsOf(o, (ex, ey, r) => edgeHeight(d, ex, ey, r))) out.push({ ...t, look: objectLook(t.kind, t.v, t.rot, t.dress) });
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
