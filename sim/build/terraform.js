// The Terraform tool (PLAN §4.3, C6): raise, lower, level or smooth an area of land, with costs,
// through the same builder and undo as track. The area is a set of tiles (a brush or a rectangle);
// its corners get their new levels, then the slopes around are eased outwards so no step between
// neighbouring corners grows beyond one level (or beyond what the land already had), as the
// automatic earthworks do. Land that carries track (also under a bridge or over a tunnel), a
// building, a station, an industry or a village or farm plot stays as it is: inside the area it is
// left out quietly; when the easing would have to move it, the plan is red with the reason.
// Water: raising (or levelling above it) a water tile of the area fills it; lowering land beside
// water down to the water's level digs it out, and the new water spreads through the area.
import { FLAG, GROUND, MAX_LEVEL } from '../map.js';
import { COSTS, MAX_EARTH_CORNERS } from './costs.js';
import { industryTiles } from './plan.js';

export const TERRA_MODES = ['raise', 'lower', 'level', 'smooth'];
export const BRUSHES = [1, 3, 5];
export const MAX_AREA = 32;                       // the longest side of a rectangle (tiles)
const WATER_BITS = FLAG.water | FLAG.river | FLAG.lake | FLAG.flowMask;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SMOOTH = 0.25;                              // a corner this far (levels) from its neighbours' mean moves one level

/** Tiles of a square brush of `size` round tile (x, y), on the map: tile indices. */
export function brushTiles(map, x, y, size) {
  const r = (size - 1) >> 1, out = [];
  for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (map.inside(i, j)) out.push(j * map.w + i);
  return out;
}

/** Tiles of the rectangle between tiles (x0, y0) and (x1, y1), at most MAX_AREA a side from the first. */
export function rectTiles(map, x0, y0, x1, y1) {
  x1 = Math.max(x0 - MAX_AREA + 1, Math.min(x0 + MAX_AREA - 1, x1)); y1 = Math.max(y0 - MAX_AREA + 1, Math.min(y0 + MAX_AREA - 1, y1));
  const out = [];
  for (let j = Math.min(y0, y1); j <= Math.max(y0, y1); j++) for (let i = Math.min(x0, x1); i <= Math.max(x0, x1); i++) if (map.inside(i, j)) out.push(j * map.w + i);
  return out;
}

/** The level a tile's land is levelled to: its corners' rounded middle. */
export const tileLevel = (map, x, y) => Math.round(map.tileCorners(x, y).reduce((a, b) => a + b, 0) / 4);

/** Why tile t's land can't move: 'track' | 'built' | 'station' | 'industry' | 'site' | null. */
function tileLock(world, t) {
  const m = world.map, x = t % m.w, y = (t - x) / m.w, f = m.flags[t];
  if (world.track.bitsAt(x, y)) return 'track';
  if (f & FLAG.built) return 'built';
  if (world.stations?.blocks(x, y)) return 'station';
  if (industryTiles(m).has(t)) return 'industry';
  if (f & FLAG.site) return 'site';
  return null;
}

/**
 * Plan a terraform. world: { map, track, stations? }; spec: { mode, tiles: [tile index], level? (for 'level') }.
 * Returns { status: 'green' | 'red', why: null | code ('earth-track', 'earth-water'... as in strings),  at: [x, y] | null, corners: [[index, old, new]],
 * flags: [[tile, old, new]], ground: [[tile, old, new]], clear: [tile], volume, filled, dug,
 * cost: { earth, clear, water, total } }.
 */
export function planTerraform(world, { mode, tiles, level = 0 }) {
  const m = world.map, vw = m.vw, area = new Set(tiles), orig = i => m.heights[i];
  const out = { status: 'red', why: null, at: null, corners: [], flags: [], ground: [], clear: [], volume: 0, filled: 0, dug: 0, cost: { earth: 0, clear: 0, water: 0, total: 0 } };
  if (!TERRA_MODES.includes(mode) || !area.size) return { ...out, why: 'terra-nothing' };
  const isWater = t => (m.flags[t] & FLAG.water) !== 0;
  const tilesOf = i => { const cx = i % vw, cy = (i - cx) / vw, r = []; for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (m.inside(cx + dx, cy + dy)) r.push((cy + dy) * m.w + cx + dx); return r; };
  const cornersOf = t => { const x = t % m.w, y = (t - x) / m.w; return [y * vw + x, y * vw + x + 1, (y + 1) * vw + x + 1, (y + 1) * vw + x]; };
  const waterLevel = t => Math.max(...cornersOf(t).map(orig));
  // which water tiles of the area are filled
  const fill = new Set();
  for (const t of area) if (isWater(t) && !tileLock(world, t) && (mode === 'raise' || (mode === 'level' && level > waterLevel(t)))) fill.add(t);
  const water = t => isWater(t) && !fill.has(t);
  // a corner stays when land it carries can't move (lock) or water it holds stays (water)
  const lockCache = new Map();
  const lockOf = i => {
    if (lockCache.has(i)) return lockCache.get(i);
    let why = null;
    for (const t of tilesOf(i)) { const l = tileLock(world, t); if (l) { why = l; break; } if (water(t)) why = why || 'water'; }
    lockCache.set(i, why);
    return why;
  };
  // the area's corners and their new levels
  const target = new Map();
  for (const t of area) for (const i of cornersOf(t)) {
    if (target.has(i) || lockOf(i)) continue;
    const h = orig(i), cx = i % vw, cy = (i - cx) / vw;
    let v = h;
    if (mode === 'raise') v = h + 1;
    else if (mode === 'lower') v = h - 1;
    else if (mode === 'level') v = level;
    else {                                        // smooth: one level towards the mean of the 3x3 corners round it
      let sum = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x <= m.w && y <= m.h) { sum += orig(y * vw + x); n++; } }
      const d = sum / n - h;
      v = Math.abs(d) > SMOOTH ? h + Math.sign(d) : h;
    }
    target.set(i, Math.max(0, Math.min(MAX_LEVEL, v)));
  }
  // dig: land of the area that comes down to the level of water beside it becomes water at that level
  const dug = new Map();                            // tile -> water level
  if (mode === 'lower' || mode === 'level') {
    const lvl = i => (target.has(i) ? target.get(i) : orig(i));
    const queue = [...area].filter(t => !isWater(t));
    for (let k = 0; k < queue.length; k++) {
      const t = queue[k], x = t % m.w, y = (t - x) / m.w;
      if (dug.has(t) || tileLock(world, t)) continue;
      let W = -1;
      for (const [dx, dy] of N4) { const n = (y + dy) * m.w + x + dx; if (m.inside(x + dx, y + dy)) W = Math.max(W, dug.get(n) ?? (water(n) ? waterLevel(n) : -1)); }
      if (W < 0 || cornersOf(t).some(i => lvl(i) > W)) continue;
      dug.set(t, W);
      for (const i of cornersOf(t)) if (!lockOf(i) || lockOf(i) === 'water') target.set(i, W);
      for (const [dx, dy] of N4) { const n = (y + dy) * m.w + x + dx; if (area.has(n) && !dug.has(n)) queue.push(n); }
    }
  }
  // ease the slopes outwards from every changed corner
  const now = new Map([...target].filter(([i, v]) => v !== orig(i)));
  const level_ = i => (now.has(i) ? now.get(i) : orig(i));
  const tileAt = i => [Math.min(i % vw, m.w - 1), Math.min(Math.floor(i / vw), m.h - 1)];
  const queue = [...now.keys()];
  let why = null, at = null;
  while (queue.length && !why) {
    const i = queue.shift(), x = i % vw, y = (i - x) / vw, L = level_(i);
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx > m.w || ny > m.h) continue;
      const n = ny * vw + nx;
      if (target.has(n)) continue;
      const d = Math.max(1, Math.abs(orig(n) - orig(i))), cur = level_(n);
      const want = cur > L + d ? L + d : cur < L - d ? L - d : cur;
      if (want === cur) continue;
      if (lockOf(n)) { why = `earth-${lockOf(n)}`; at = tileAt(n); break; }
      if (now.size >= MAX_EARTH_CORNERS) { why = 'earth'; at = tileAt(n); break; }
      now.set(n, want); queue.push(n);
    }
  }
  // what changes
  const moved = new Set();
  for (const [i, v] of now) {
    if (v === orig(i)) continue;
    out.corners.push([i, orig(i), v]);
    out.volume += Math.abs(v - orig(i));
    for (const t of tilesOf(i)) moved.add(t);
  }
  out.corners.sort((a, b) => a[0] - b[0]);
  for (const t of [...moved, ...fill, ...dug.keys()].filter((t, k, a) => a.indexOf(t) === k).sort((a, b) => a - b)) {
    const f = m.flags[t], g = m.ground[t];
    let f2 = f & ~(FLAG.treeMask | FLAG.rockMask), g2 = g;
    if (fill.has(t)) { f2 &= ~WATER_BITS; g2 = GROUND.earth; out.filled++; }
    else if (dug.has(t)) { f2 = (f2 & ~WATER_BITS) | FLAG.water | FLAG.lake; g2 = GROUND.water; out.dug++; }
    else if (!(f & FLAG.water)) g2 = GROUND.earth;
    if (f & (FLAG.treeMask | FLAG.rockMask)) out.clear.push(t);
    if (f2 !== f) out.flags.push([t, f, f2]);
    if (g2 !== g) out.ground.push([t, g, g2]);
  }
  const c = out.cost;
  c.earth = out.volume * COSTS.earth; c.clear = out.clear.length * COSTS.clear; c.water = (out.filled + out.dug) * COSTS.water;
  if (world.money) for (const k of ['earth', 'clear', 'water']) c[k] = world.money.cost(c[k]);
  c.total = c.earth + c.clear + c.water;
  if (!why && !out.corners.length && !out.filled && !out.dug) why = 'terra-nothing';
  if (!why && world.money && !world.money.can(c.total)) why = 'money';
  return { ...out, status: why ? 'red' : 'green', why, at };
}
