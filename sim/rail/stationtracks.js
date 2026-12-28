// More tracks at a station (PLAN §2.4, §33): new tracks on one side, over the station's whole length,
// over track that lies there already or on new track with its earthworks. Every lane has its platform:
// a new track shares an island platform with a lane that looks its way, else its own platform is on its
// far side. The building moves out of the way. And the next class up (planUpgrade).
import { STATION_CLASSES as C } from '../data.js';
import { checkPlan } from '../build/plan.js';
import { laneTile, layoutOf } from './stations.js';
import { islandFree, finish, CLASS_ORDER } from './stationplan.js';
import { laneStop } from './stationsize.js';
import { withoutSite } from './stationsite.js';
import { planThroat } from './stationthroat.js';
import { concStop } from './terminus.js';
import { UPGRADES } from './upgrades.js';
import { isYard } from './yardplan.js';
import { slanting } from './lie.js';

/** The offsets of n new lanes on side dir (+1/-1) of station s. */
export function newLanes(s, dir, n) {
  let at = s; const out = [];
  for (; n > 0; n--) {
    const l = layoutOf(at).lanes, last = dir > 0 ? l[l.length - 1] : l[0], o = last.o + dir * (last.side === dir ? 2 : 1);
    out.push(o); at = { ...at, tracks: [...at.tracks, o] };
  }
  return out;
}

/**
 * n more tracks on side dir; join: led into the line as well (stationthroat.js: throat, signals). Returns { kind: 'tracks', id, result, tiles, pieces (track to lay), before, cost,
 * islands (offsets of the new island platforms), bad: [{ why, at }] (every tile in the way), why (the first, or
 * 'tracksFull') } or null for a yard station.
 */
export function planTracks(st, s, dir, n, join = false) {
  if (isYard(s.cls)) return null;
  if (slanting(s.axis)) return { ...finish(st, 'tracks', s, s, []), pieces: [], signals: [], islands: [], throat: null, bad: [], why: s.cls === 'halt' ? 'haltOneTrack' : 'slantOneTrack' };
  const add = newLanes(s, dir, n), r = { ...s, tracks: [...s.tracks, ...add] }, l = layoutOf(r), z = st.railZ(s);
  const islands = l.islands.filter(o => !layoutOf(s).islands.includes(o)), tiles = [], pieces = [], bad = [];
  if (r.tracks.length > C[s.cls].tracks) return { ...finish(st, 'tracks', s, r, []), pieces, islands, bad, why: s.cls === 'halt' ? 'haltOneTrack' : 'tracksFull' };
  withoutSite(st, s, () => {
    for (const o of add) for (let i = 0; i < s.len; i++) {
      const [x, y] = laneTile(s, o, i), w = laneStop(st, x, y, s.axis, z);
      if (w?.piece) pieces.push(w.piece); else if (w) bad.push({ why: w, at: [x, y] });
      tiles.push([x, y]);
    }
    for (const o of islands) for (let i = 0; i < s.len; i++) { const at = laneTile(s, o, i); if (!islandFree(st, ...at)) bad.push({ why: 'island', at }); }
    if (r.conc) bad.push(...concStop(st, r, s));
    if (!bad.length && pieces.length) for (const q of checkPlan(st.track, pieces).reasons) bad.push({ why: q.code, at: [q.x, q.y] });
  });
  const throat = join && !bad.length ? withoutSite(st, s, () => planThroat(st, r, pieces)) : null;
  return { ...finish(st, 'tracks', s, r, tiles), pieces: throat ? [...pieces, ...throat.pieces] : pieces, throat, signals: throat?.signals || [], islands, bad, why: bad[0]?.why || null };
}

/** The next class up for station s: { kind: 'upgrade', result, cost, why } or null at the top. */
export function planUpgrade(st, s) {
  const cls = CLASS_ORDER[CLASS_ORDER.indexOf(s.cls) + 1]; if (isYard(s.cls) || !cls) return null;
  return { ...finish(st, 'upgrade', s, { ...s, cls }, []), why: slanting(s.axis) && cls !== 'station' ? 'slantClass' : UPGRADES.includes(cls) && !st.world.upgrades.has(cls) ? `${cls}Locked` : null };
}
