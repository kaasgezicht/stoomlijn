// Automatic earthworks (PLAN §4.3): the land under new track is cut or filled to the track's bed,
// then the slopes around it are eased so no step between neighbouring corners grows beyond one
// level (or beyond what the land already had). Corners of water tiles, buildings and tiles with
// other track can't move: a change that needs them is refused with the reason. Only beside plain track the land may
// sink a little: that track stands on a bank there then (two lines beside each other on a slope need it). The land over a
// tunnel stays as it is (the portal is a wall), and land under a bridge may move.
import { FLAG, GROUND } from '../map.js';
import { PIECES, piecesOf } from '../track/bits.js';
import { NONE } from '../track/track.js';
import { MAX_EARTH_CORNERS } from './costs.js';

/** Where the land can't move it may end in a retaining wall this many levels high (render/terrain.js draws it); beside water only above it. */
const WALL = { water: 8, built: 4, track: 2 };
const SINK = 2;                         // levels the land beside plain track may lie below its bed (the bank drawn there reaches 2.5)

// a tile's corners [dx, dy] and the two sides that meet at each (N, E, S, W)
const CORNERS = [[0, 0, 3, 2], [1, 0, 3, 0], [1, 1, 0, 1], [0, 1, 1, 2]];

/**
 * Earthworks for new ground pieces on track view `o` (the overlay with the pieces added);
 * tunnelTiles: tiles of new tunnels (their corners stay, except where the track bed meets them).
 * Returns { corners: [[index, old, new]], clear: [tile index], bare: [tile index], volume, depth, why: null | reason, at: [x, y] where it failed,
 * from: [x, y] the track bed corner that pushed the land there }.
 * clear: tiles that lose trees or rocks; bare: tiles whose land moved, which turn to bare earth.
 */
export function earthworks(o, pieces, tunnelTiles = []) {
  const m = o.map, vw = m.vw, planTiles = new Set(pieces.map(q => q.y * m.w + q.x)), fixed = new Set();
  const fixTile = t => { const x = t % m.w, y = (t - x) / m.w; for (const [dx, dy] of CORNERS) fixed.add((y + dy) * vw + x + dx); };
  for (const t of tunnelTiles) fixTile(t);
  // locks: corners of water, built and other-track tiles
  const lockOf = new Map(), sink = new Map();              // sink: corner -> the lowest level it may go to, for corners locked by track
  const lockTile = (x, y, why) => { for (const [dx, dy] of CORNERS) { const i = (y + dy) * vw + x + dx; if (!lockOf.has(i)) lockOf.set(i, why); } };
  const lockAround = (x0, y0, r) => {
    for (let y = Math.max(0, y0 - r); y < Math.min(m.h, y0 + r + 1); y++) for (let x = Math.max(0, x0 - r); x < Math.min(m.w, x0 + r + 1); x++) {
      const t = y * m.w + x, f = m.flags[t];
      if (f & FLAG.water) lockTile(x, y, 'water');
      else if (f & FLAG.built && !o.razed?.has(t)) lockTile(x, y, 'built');
      else if (!planTiles.has(t) && o.base.bitsAt(x, y) & 63) {
        lockTile(x, y, 'track');
        const low = o.base.taken?.(x, y) ? 99 : Math.max(0, Math.floor(o.base.zRange(x, y, 0)[0] / 4) - SINK);
        for (const [dx, dy] of CORNERS) { const i = (y + dy) * vw + x + dx; sink.set(i, Math.max(sink.get(i) ?? 0, low)); }
      }
      else if (o.base.spanAt(x, y)?.kind === 'tunnel') fixTile(t);
    }
  };
  // the bed: each corner of a new tile goes to the floor of the track height beside it
  const bed = new Map();
  for (const t of planTiles) {
    const x = t % m.w, y = (t - x) / m.w, used = new Map();
    for (const p of piecesOf(o.bitsAt(x, y))) if (!PIECES[p].layer) for (const s of PIECES[p].sides) used.set(s, o.sideZ(x, y, s));
    const zs = [...used.values()].filter(z => z !== NONE), zmin = Math.min(...zs);
    for (const [dx, dy, s1, s2] of CORNERS) {
      const near = [s1, s2].filter(s => used.has(s)).map(s => used.get(s));
      const target = Math.floor((near.length ? Math.min(...near) : zmin) / 4), i = (y + dy) * vw + x + dx;
      bed.set(i, Math.min(bed.has(i) ? bed.get(i) : 99, target));
    }
    lockAround(x, y, 2);
  }
  const now = new Map();            // corner -> new level
  const orig = i => m.heights[i];
  const level = i => (now.has(i) ? now.get(i) : orig(i));
  const locked = (i, to) => (lockOf.get(i) === 'track' && to < orig(i) && to >= sink.get(i) ? undefined : lockOf.get(i));
  let why = null, at = -1, from = -1;
  const origin = new Map();          // a moved corner -> the bed corner whose change pushed it
  for (const [i, target] of bed) {
    const lk = locked(i, target);
    if (lk) { if (orig(i) > target && !why) { why = lk; at = from = i; } continue; }   // locked land above the bed would bury the track
    if (orig(i) !== target) now.set(i, target);
  }
  // ease the slopes outwards from every changed corner
  const queue = [...now.keys()];
  while (queue.length && !why) {
    const i = queue.shift(), x = i % vw, y = (i - x) / vw, L = level(i);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx > m.w || ny > m.h) continue;
      const n = ny * vw + nx;
      if (bed.has(n) || fixed.has(n)) continue;
      const d = Math.max(1, Math.abs(orig(n) - orig(i))), cur = level(n);
      const want = cur > L + d ? L + d : cur < L - d ? L - d : cur;
      if (want === cur) continue;
      if (!lockOf.has(n) && now.size < MAX_EARTH_CORNERS) lockAround(Math.min(nx, m.w - 1), Math.min(ny, m.h - 1), 1);
      const lk = locked(n, want);
      if (lk && Math.abs(cur - L) <= WALL[lk] && (lk === 'water' ? cur < L : lk !== 'track' || sink.get(n) !== 99)) continue;
      if (lk) { why = lockOf.get(n); at = n; from = origin.get(i) ?? i; break; }
      if (now.size >= MAX_EARTH_CORNERS) { why = 'earth'; at = n; from = origin.get(i) ?? i; break; }
      now.set(n, want); queue.push(n); origin.set(n, origin.get(i) ?? i);
    }
  }
  const tileOf = i => (i < 0 ? null : [Math.min(i % vw, m.w - 1), Math.min(Math.floor(i / vw), m.h - 1)]);
  const corners = [], clear = new Set(), moved = new Set();
  let volume = 0, depth = 0;
  for (const [i, v] of now) {
    if (v === orig(i)) continue;
    corners.push([i, orig(i), v]);
    volume += Math.abs(v - orig(i)); depth = Math.max(depth, Math.abs(v - orig(i)));
    const x = i % vw, y = (i - x) / vw;
    for (const [tx, ty] of [[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]]) if (m.inside(tx, ty)) { clear.add(ty * m.w + tx); moved.add(ty * m.w + tx); }
  }
  const bare = [...moved].filter(t => !(m.flags[t] & FLAG.water) && m.ground[t] !== GROUND.earth).sort((a, b) => a - b);
  for (const t of planTiles) clear.add(t);
  const scenery = [...clear].filter(t => m.flags[t] & (FLAG.treeMask | FLAG.rockMask)).sort((a, b) => a - b);
  corners.sort((a, b) => a[0] - b[0]);
  return { corners, clear: scenery, bare, volume, depth, why, at: tileOf(at), from: tileOf(from) };
}
