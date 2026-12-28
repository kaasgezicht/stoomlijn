// Making a station longer or shorter by an end (PLAN §2.3, §32): the platforms run on over straight
// level track, or over open land where new track (with its earthworks) can be laid at their height.
// The end goes as far as it can and says what stops it. Shorter: the track stays, part of the price
// comes back; not under a train. Yard stations keep the length of their yard.
import { STATION_CLASSES as C, MONEY } from '../data.js';
import { checkPlan } from '../build/plan.js';
import { laneTile, laneCell, layoutOf } from './stations.js';
import { originOf, startAt, piecesFor } from './lie.js';
import { islandFree, finish, wingStop } from './stationplan.js';
import { concTiles } from './terminus.js';
import { isYard } from './yardplan.js';

/** Why the track tile (x, y) can't become platform track of a station along `axis` at height z; or { piece } to lay there; or null. */
export function laneStop(st, x, y, axis, z) {      // axis: the piece (0, 1 along the grid, 2-5 on a slant)
  if (st.blocks(x, y)) return 'taken';
  if (!st.track.bitsAt(x, y)) return st.track.whyNot(x, y, axis, z, z) || { piece: { x, y, p: axis, za: z, zb: z } };
  if (st.straight(x, y, axis)) return st.zAt(x, y, axis) === z ? null : 'slope';
  const b = st.track.bitsAt(x, y);
  return b === (1 << axis) ? 'slope' : 'notPlain';
}

/**
 * Move one end of station s (end: -1 its start, 1 its far end) to make it n tiles long.
 * Returns { kind: 'extend' | 'shorten' | 'same', id, end, result, tiles, pieces (track to lay), before,
 * cost (the platforms, before the Costs slider), stop: null | { why, at } } or null for a yard station.
 */
export function planResize(st, s, end, n) {
  if (isYard(s.cls)) return null;
  const c = C[s.cls], z = st.railZ(s), edge = k => (end > 0 ? s.len - 1 + k : -k), least = piecesFor(s.axis, c.minLen), most = piecesFor(s.axis, c.maxLen);      // the k-th tile past the end (0: the last)
  const lanes = [...s.tracks], isls = layoutOf(s).islands;
  const sized = len => { const d = end < 0 ? s.len - len : 0; const [k0, c0] = originOf(s); return { ...s, tracks: lanes, len, ...startAt(s.axis, k0 + d, c0) }; };
  const done = (kind, len, more) => ({ ...finish(st, kind, s, sized(len), []), end, pieces: [], stop: null, ...more });
  let stop = null;
  if (s.conc === end && n !== s.len) return done('same', s.len, { stop: { why: 'concourse', at: concTiles(s)[0] } });
  if (n < s.len) {
    let len = s.len;
    while (len > n && !stop) {
      const gone = lanes.map(o => laneTile(s, o, edge(len - s.len))), at = gone.find(([x, y]) => st.world.trains?.occupied(x, y));
      if (len <= least) stop = { why: 'minLen', at: gone[0] }; else if (at) stop = { why: 'trainOn', at }; else len--;
    }
    if (len === s.len) return done('same', len, { stop });
    const r = done('shorten', len, { stop });
    return { ...r, cost: r.cost * MONEY.refund };
  }
  const steps = [];                                                             // per tile further: { tiles, pieces }
  while (s.len + steps.length < n) {
    const k = steps.length + 1, tiles = lanes.map(o => laneCell(s, o, edge(k))), pieces = [];
    if (s.len + k > most) { stop = { why: s.cls === 'halt' ? 'haltLong' : 'tooLong', at: tiles[0].slice(0, 2) }; break; }
    for (const [x, y, p] of tiles) { const w = laneStop(st, x, y, p, z); if (w?.piece) pieces.push(w.piece); else if (w) { stop = { why: w, at: [x, y] }; break; } }
    if (!stop) for (const isl of isls) { const at = laneTile(s, isl, edge(k)); if (!islandFree(st, ...at)) stop = { why: 'island', at }; }
    if (!stop) { const at = wingStop(st, s, sized(s.len + k)); if (at) stop = { why: 'slantRoom', at }; }
    if (stop) break;
    steps.push({ tiles: tiles.map(t => t.slice(0, 2)), pieces });
  }
  for (; steps.length; steps.pop()) {                                            // the earthworks must fit too
    const pieces = steps.flatMap(t => t.pieces); if (!pieces.length) break;
    const why = checkPlan(st.track, pieces).reasons[0]; if (!why) break;
    stop = { why: why.code, at: [why.x, why.y] };
  }
  if (!steps.length) return done('same', s.len, { stop });
  return done('extend', s.len + steps.length, { stop, tiles: steps.flatMap(t => t.tiles), pieces: steps.flatMap(t => t.pieces) });
}
