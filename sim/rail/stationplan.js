// Where a tap or a drag with the Halt or Station tool puts a station (PLAN §2.1, §19; D1).
// spec: { x, y (pressed tile), x2, y2 (where the drag ended; none for a tap), cls, separate, len (a tap's length) }.
// - The run: the pressed tile and the straight level track at its height along its axis, towards
//   the drag's end (a tap: the class's default length, centred). Other stations' tiles and depots
//   end the run.
// - Joining (unless `separate`): the run lengthens a station on the same line that it touches or
//   that is within 1 tile of it (the tile between joins too); else a run beside a station (its lane
//   1 or 2 tiles across) becomes that station's second track over the station's full length. The
//   Station tool on a halt makes it a station; a halt has one track.
// - Lengths are capped by the class; a drag past the cap stops there.
// Returns { kind: 'new' | 'extend' | 'track' | 'upgrade', id (joined station or 0), result (the
// station as it would be), tiles (new track tiles), cost, before (the joined station's cost) } or
// { why, at? } (the tile that stops it).
import { STATION_CLASSES as C } from '../data.js';
import { PIECES } from '../track/bits.js';
import { FLAG } from '../map.js';
import { laneTile, laneCell, layoutOf, lanesFit } from './stations.js';
import { axisOf, placeOf, alongOf, cellAt, originOf, startAt, laneStep, piecesFor, tilesLong, slanting, wingTiles } from './lie.js';
import { planYard, isYard } from './yardplan.js';
import { withoutSite } from './stationsite.js';
import { concCost, concStop } from './terminus.js';

/** The passenger classes from small to big. */
export const CLASS_ORDER = ['halt', 'station', 'junction', 'grand'];
const rank = cls => CLASS_ORDER.indexOf(cls);
const higher = (a, b) => (rank(a) >= rank(b) ? a : b);

/** Price of a station as it stands: track lanes per tile, the building once, and a terminus's concourse. */
export function stationCost(s) {
  const c = C[s.cls];
  return Math.round(tilesLong(s) * s.tracks.length * c.perTile) + (c.building || 0) + concCost(s);
}

export function planStation(st, spec) {
  if (isYard(spec.cls || 'station')) return planYard(st, spec);
  const { x, y, cls = 'station', separate = false } = spec, tr = st.track;
  const b = tr.bitsAt(x, y);
  if (!b) return { why: 'noTrack', at: [x, y] };
  const axis = axisOf(b);
  if (axis < 0) return { why: 'notStraight', at: [x, y] };
  const [k0, across, p0] = [...placeOf(axis, x, y, PIECES.findIndex(q => q.bit === b)), PIECES.findIndex(q => q.bit === b)], at = k => cellAt(axis, k, across).slice(0, 2);
  if (!st.straight(x, y, p0)) return { why: 'notLevel', at: [x, y] };
  if (st.depotAt(x, y)) return { why: 'taken', at: [x, y] };
  const z = st.zAt(x, y, p0), along = (px, py) => alongOf(axis, px, py);
  const tapped = st.stationAt(x, y);

  // a tap on a station: the Station tool makes a halt a station; else nothing to do
  if (tapped && spec.x2 === undefined) {
    if (separate || tapped.axis !== axis || rank(cls) <= rank(tapped.cls)) return { why: 'taken', at: [x, y] };
    return finish(st, 'upgrade', tapped, { ...tapped, cls }, []);
  }
  if (tapped && (separate || tapped.axis !== axis)) return { why: 'taken', at: [x, y] };
  const own = tapped?.id;
  const ok = k => { const [i, j, p] = cellAt(axis, k, across); return st.straight(i, j, p) && st.zAt(i, j, p) === z && !st.depotAt(i, j) && (!st.blocks(i, j) || (own && st.stationAt(i, j)?.id === own)); };

  // the run on the pressed line: [lo, hi] along the axis
  let lo = k0, hi = lo;
  if (spec.x2 !== undefined) {
    const end = along(spec.x2, spec.y2), step = Math.sign(end - lo);
    let k = lo;
    while (k !== end && ok(k + step)) k += step;
    if (step > 0) hi = k; else lo = k;
  } else {
    const want = Math.min(spec.len ?? piecesFor(axis, C[cls].defLen), piecesFor(axis, C[cls].maxLen));
    while (hi - lo + 1 < want) {
      const back = ok(lo - 1), fwd = ok(hi + 1);
      if (!back && !fwd) break;
      if (fwd && (hi - k0 <= k0 - lo || !back)) hi++; else lo--;
    }
  }
  const run = { axis, z, across, lo, hi, at, ok };

  if (!separate) {
    const j = own ? st.list.get(own) : joinable(st, run);
    if (j?.how === 'track') return withoutSite(st, j.s, () => addTrack(st, j.s, run, cls));                 // the building makes room
    if (j) return extend(st, j.s ?? j, run, cls);
  }
  const cap = piecesFor(axis, C[cls].maxLen), dir = spec.x2 !== undefined && along(spec.x2, spec.y2) < k0 ? -1 : 1;
  if (hi - lo + 1 > cap) { if (dir > 0) hi = lo + cap - 1; else lo = hi - cap + 1; }
  if (hi - lo + 1 < piecesFor(axis, C[cls].minLen)) return { why: 'tooShort', at: [x, y] };
  const start = startAt(axis, lo, across), len = hi - lo + 1;
  // the platform (and building) goes on the far side from the camera (-x or -y) unless that side has track
  const freeSide = sd => { if (slanting(axis)) return wingTiles({ axis, ...start, len, side: sd }).every(([i, j]) => islandFree(st, i, j)); for (let i = 0; i < len; i++) if (tr.bitsAt(...cellAt(axis, lo + i, across + sd))) return false; return true; };
  const side = freeSide(-1) ? -1 : freeSide(1) ? 1 : -1; if (slanting(axis) && !freeSide(side)) return { why: 'slantRoom', at: wingTiles({ axis, ...start, len, side }).find(([i, j]) => !islandFree(st, i, j)) };
  const result = { cls, axis, ...start, len, side, tracks: [0], conc: 0 };
  return finish(st, 'new', null, result, Array.from({ length: len }, (_, i) => at(lo + i)));
}

/** A station to join: same axis, the run on one of its lanes (touching or 1 tile apart), or beside it. */
export function joinable(st, run) {
  const { axis, across, lo, hi } = run;
  let beside = null;
  for (const s of st.list.values()) {
    if (s.axis !== axis || isYard(s.cls)) continue;
    const [a0, c0] = originOf(s), a1 = a0 + s.len - 1;
    const gap = Math.max(a0 - hi, lo - a1) - 1;                 // tiles between the run and the station
    const offs = s.tracks.map(o => (across - c0) / laneStep(axis) - o);
    if (offs.includes(0) && gap <= 1) return s;
    const near = Math.min(...offs.map(Math.abs));
    if (!beside && !slanting(axis) && gap < 0 && near >= 1 && near <= 2) beside = { how: 'track', s };
  }
  return beside;
}

/** Lengthen station s along its lanes to take in the run (and the tile between), up to the cap. */
function extend(st, s, run, cls) {
  const ncls = higher(s.cls, cls), cap = piecesFor(run.axis, C[ncls].maxLen), [a0, c0] = originOf(s), a1 = a0 + s.len - 1;
  let lo = Math.min(a0, run.lo), hi = Math.max(a1, run.hi);
  if (hi - lo + 1 > cap) { if (run.lo < a0) lo = Math.max(lo, a1 - cap + 1); else hi = Math.min(hi, a0 + cap - 1); }
  if (lo === a0 && hi === a1) return ncls !== s.cls ? finish(st, 'upgrade', s, { ...s, cls: ncls }, []) : { why: 'tooLong', at: run.at(run.lo) };
  const tiles = [];
  for (const o of s.tracks) for (let k = lo; k <= hi; k++) {
    if (k >= a0 && k <= a1) continue;
    const [px, py, p] = laneCell(s, o, k - a0);
    if (!st.straight(px, py, p) || st.zAt(px, py, p) !== run.z || st.blocks(px, py)) return { why: o === s.tracks[0] && s.tracks.length === 1 ? 'joinGap' : 'sideTrack', at: [px, py] };
    tiles.push([px, py]);
  }
  for (const isl of layoutOf(s).islands) for (let k = lo; k <= hi; k++) {
    if (k >= a0 && k <= a1) continue;
    const [px, py] = laneTile(s, isl, k - a0);
    if (!islandFree(st, px, py)) return { why: 'island', at: [px, py] };
  }
  const r = { ...s, cls: ncls, ...startAt(run.axis, lo, c0), len: hi - lo + 1 }, wing = wingStop(st, s, r); if (wing) return { why: 'slantRoom', at: wing };
  return finish(st, 'extend', s, r, tiles);
}

/** The run beside station s becomes its second track, over the station's full length. */
function addTrack(st, s, run, cls) {
  const ncls = higher(s.cls, cls);
  if (C[ncls].tracks <= s.tracks.length) return { why: ncls === 'halt' ? 'haltOneTrack' : 'tracksFull', at: run.at(run.lo) };
  const c0 = run.axis ? s.x : s.y, o = run.across - c0, tiles = [];
  for (let i = 0; i < s.len; i++) {
    const [px, py] = laneTile(s, o, i);
    if (!st.straight(px, py, run.axis) || st.blocks(px, py)) return { why: 'sideTrack', at: [px, py] };
    if (st.zAt(px, py, run.axis) !== st.zAt(...laneTile(s, s.tracks[0], 0), run.axis)) return { why: 'sideHeight', at: [px, py] };
    tiles.push([px, py]);
  }
  const r = { ...s, cls: ncls, tracks: [...s.tracks, o] };
  if (!lanesFit(r)) return { why: 'noPlatform', at: run.at(run.lo) };
  for (const isl of layoutOf(r).islands) if (!layoutOf(s).islands.includes(isl)) for (let i = 0; i < s.len; i++) { const [px, py] = laneTile(s, isl, i); if (!islandFree(st, px, py)) return { why: 'island', at: [px, py] }; }
  if (r.conc) { const [stop] = concStop(st, r, s); if (stop) return stop; }
  // the building stays on its side unless the new track took that side
  if (s.tracks.length === 1 && Math.sign(o - s.tracks[0]) === s.side) r.side = -s.side;
  return finish(st, 'track', s, r, tiles);
}

/** The first tile that keeps the platform of r (station s, longer) from reaching over beside its track, on a slant; or undefined. */
export function wingStop(st, s, r) { const own = new Set(wingTiles(s).map(String)); return wingTiles(r).find(t => !own.has(String(t)) && !withoutSite(st, s, () => islandFree(st, ...t))); }

/** An island platform tile: no track, water or building. */
export function islandFree(st, x, y) {
  const m = st.world.map;
  return m.inside(x, y) && !st.track.bitsAt(x, y) && !st.blocks(x, y) && !(m.flags[y * m.w + x] & (FLAG.water | FLAG.built));
}

export function finish(st, kind, s, result, tiles) {
  const before = s ? stationCost(s) : 0;
  return { kind, id: s?.id ?? 0, result, tiles, before, cost: stationCost(result) - before };
}
