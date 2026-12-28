// The end of the line (PLAN §2.2, §35): a station whose tracks all stop at one end can have a concourse
// across them there, a paved walk one tile deep that joins its platforms, so it needs no footbridge.
// s.conc: the end it lies at (-1 the station's start, 1 its far end, 0: none). At a junction or grand
// station 3 tiles wide or more the building stands across the tracks behind it, if there is room
// (stationsite.js). While it is there that end can't move and no track goes on there.
import { STATION_CLASSES as C, MONEY } from '../data.js';
import { finish, islandFree } from './stationplan.js';
import { levelled } from './stationsite.js';
import { laneTile } from './stations.js';
import { past, runsOn } from './stationthroat.js';
import { isYard } from './yardplan.js';
import { slanting } from './lie.js';

/** The station's outermost lanes: [lowest offset, tiles across]. */
export const across = s => { const lo = Math.min(...s.tracks); return [lo, Math.max(...s.tracks) - lo + 1]; };
/** Row k past end e, over all its tracks. */
export const endRow = (s, e, k) => { const [lo, n] = across(s); return Array.from({ length: n }, (_, i) => past(s, lo + i, e, k)); };
/** The concourse's tiles. */
export const concTiles = s => (s.conc ? endRow(s, s.conc, 0) : []);
/** What a concourse costs, by the class and its width. */
export const concCost = s => (s.conc ? across(s)[1] * (C[s.cls].concourse || 0) : 0);

/** What keeps the concourse of station r (as it will be) from lying there: [{ why, at }]; own: the station as it stands. */
export function concStop(st, r, own = null) {
  const mine = new Set((own ? concTiles(own) : []).map(([x, y]) => st.t(x, y))), tiles = concTiles(r), bad = [];
  for (const [x, y] of tiles) if (!mine.has(st.t(x, y))) {
    if (st.track.inside(x, y) && st.track.bitsAt(x, y)) bad.push({ why: 'terminusStub', at: [x, y] }); else if (!islandFree(st, x, y)) bad.push({ why: 'terminusRoom', at: [x, y] });
  }
  if (!bad.length && tiles.length && !levelled(st, tiles, Math.floor(st.railZ(r) / 4))) bad.push({ why: 'terminusLand', at: tiles[0] });
  return bad;
}

/** Make station s a terminus, or (off) take its concourse away: { kind: 'terminus', off, result, tiles, bad, cost, why }; null where a line goes on at both ends. */
export function planTerminus(st, s) {
  if (isYard(s.cls) || s.cls === 'halt' || slanting(s.axis)) return null;
  if (s.conc) { const p = finish(st, 'terminus', s, { ...s, conc: 0 }, []); return { ...p, off: true, cost: p.cost * MONEY.refund, islands: [], bad: [], why: null }; }
  const ends = [-1, 1].filter(e => !s.tracks.some(o => runsOn(st, st.track, s, o, e))).map(e => { const r = { ...s, conc: e }; return { r, bad: concStop(st, r, s) }; }); if (!ends.length) return null;
  const { r, bad } = ends.find(q => !q.bad.length) || ends[0];
  return { ...finish(st, 'terminus', s, r, concTiles(r)), off: false, islands: [], bad, why: bad[0]?.why || null };
}
