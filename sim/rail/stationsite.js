// Where a station's building (or a halt's shelter) stands: beside the outer platform, centred, as
// long as the free tiles allow; it shrinks, then tries the other side of a two-track station (PLAN
// §32). Its ground is levelled to the platform when that takes no more than MAX_EARTH corner steps
// (part of the station's price); where nothing can be levelled it stands on the land as it is.
// A site is s.site = { a: first tile along the station, n: tiles, side, stair, head } or null (no room). head: at a
// terminus, the end where it stands across the tracks behind the concourse (0: beside the platform, a then
// counts from the lowest track). stair:
// the track beside the building has its platform on its far side, so a footbridge comes down beside the
// building (footbridge.js), on two tiles of its lane. Its tiles carry FLAG.built, so no track, water or Land work comes there until the station goes or changes.
import { FLAG } from '../map.js';
import { STATION_CLASSES } from '../data.js';
import { planTerraform } from '../build/terraform.js';
import { laneTile, layoutOf } from './stations.js';
import { slanting, piecesFor, wingTiles } from './lie.js';
import { bridgeAt } from './footbridge.js';
import { across, concTiles, endRow } from './terminus.js';

export const MAX_EARTH = 60;
const SCENERY = FLAG.treeMask | FLAG.rockMask;

/** The building's lane offset on side `side` of station s. */
const laneOn = (s, side) => (side > 0 ? Math.max(...s.tracks) + 1 : Math.min(...s.tracks) - 1);
/** The building's tiles of site b of station s. */
export const siteTiles = (s, b) => (b?.head ? endRow(s, b.head, 1).slice(b.a, b.a + b.n) : b ? Array.from({ length: b.n }, (_, i) => laneTile(s, laneOn(s, b.side), b.a + i)) : []);

/** Those and the footbridge stairs' beside it. */
const siteOwn = (s, b) => (b?.stair ? [...siteTiles(s, b), ...siteTiles(s, { ...b, a: bridgeAt(s), n: 2 })] : siteTiles(s, b));

/** And the concourse: every tile the station levels and marks as built. */
export const siteAll = (s, b) => [...siteOwn(s, b), ...concTiles(s), ...wingTiles(s)];

/** Can a building stand on tile (x, y)? */
function free(st, x, y) {
  const m = st.world.map;
  return m.inside(x, y) && !st.track.bitsAt(x, y) && !st.blocks(x, y) && !(m.flags[y * m.w + x] & (FLAG.water | FLAG.built));
}

/** The earthworks that level `tiles` at `level`: { corners, flags, ground }, or null if they can't be. */
export function levelled(st, tiles, level) {
  const m = st.world.map, at = ([x, y]) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], off = tiles.flatMap(at).filter(([x, y]) => m.corner(x, y) !== level);
  tiles = tiles.filter(t => at(t).some(([x, y]) => m.corner(x, y) !== level));
  if (!off.length) return { corners: [], flags: [], ground: [] };
  const r = planTerraform({ map: m, track: st.track, stations: st }, { mode: 'level', tiles: tiles.map(([x, y]) => y * m.w + x), level });
  if (r.status !== 'green' || r.filled || r.dug || r.volume > MAX_EARTH) return null;
  const got = new Map(r.corners.map(([i, , v]) => [i, v]));
  return off.every(([x, y]) => got.get(y * m.vw + x) === level) ? { corners: r.corners, flags: r.flags, ground: r.ground } : null;
}

/** The best site for station s (not on the map now): { site, land } (land: the earthworks), site null when nothing fits. */
export function pickSite(st, s, level = true) {
  if (STATION_CLASSES[s.cls].industries) return { site: null, land: null };        // yard machinery instead (render/gantry.js, render/bulk.js)
  const slant = slanting(s.axis), want = slant ? (s.cls === 'halt' ? 2 : Math.min(piecesFor(s.axis, 5) + 1, Math.max(2, s.len - 2))) : s.cls === 'halt' ? 1 : Math.min({ junction: 7, grand: 9 }[s.cls] || 5, Math.max(1, s.len - 2)), side = layoutOf(s).bside, sides = s.tracks.length < 2 ? [side] : s.cls === 'grand' ? [-1, 1] : [side, -side], fits = [], lanes = layoutOf(s).lanes;
  const tryAt = (sd, n, lo, hi, stair) => { for (const sh of [0, 1, -1]) { const a = ((lo + hi - n) >> 1) + sh, site = { a, n, side: sd, stair, head: 0 }; if (a >= lo && a + n <= hi && siteOwn(s, site).every(([x, y]) => free(st, x, y))) fits.push(site); } };
  const [, wide] = across(s);
  if (s.conc && wide > 2 && (s.cls === 'junction' || s.cls === 'grand')) for (let n = Math.min(wide, s.cls === 'grand' ? 9 : 7); n > 2; n--) {      // across the tracks, behind the concourse
    const site = { a: (wide - n) >> 1, n, side, stair: false, head: s.conc }; if (siteTiles(s, site).every(([x, y]) => free(st, x, y))) fits.push(site);
  }
  for (const sd of sides) {
    const far = (sd > 0 ? lanes[lanes.length - 1] : lanes[0]).side !== sd && !s.conc && s.cls !== 'grand' && !slant, at = bridgeAt(s);      // the track there has its platform on the far side: room for the footbridge first
    if (far) for (let n = Math.min(want, at); n >= 1; n--) tryAt(sd, n, 0, at, true);
    for (let n = want; n >= (slant ? 2 : 1); n--) tryAt(sd, n, 0, s.len, false);      // on a slant one part of a building takes two pieces at least
  }
  const [x, y] = laneTile(s, s.tracks[0], 0), z = st.track.bitsAt(x, y) ? Math.floor(st.railZ(s) / 4) : -1;
  if (level && z >= 0) for (const site of fits) { const land = levelled(st, siteAll(s, site), z); if (land) return { site, land }; }
  return { site: fits[0] || null, land: level && (s.conc || slant) && z >= 0 ? levelled(st, [...concTiles(s), ...wingTiles(s)], z) : null };
}

/** The building takes its tiles (on) or leaves them. */
export function claimSite(st, s, on) {
  const m = st.world.map;
  for (const [x, y] of siteAll(s, s.site)) { const f = m.flagsAt(x, y); m.setFlags(x, y, on ? (f | FLAG.built) & ~SCENERY : f & ~FLAG.built); }
}

/** pickSite for a plan: a station that will replace `old`, whose own building is out of the way while looking. */
export function planSite(st, s, old = null) {
  return withoutSite(st, old, () => pickSite(st, s));
}
/** f() with the building of station s (null: none) out of the way, to look at the land without it. */
export function withoutSite(st, s, f) {
  const m = st.world.map, own = s ? siteAll(s, s.site).map(([x, y]) => y * m.w + x).filter(t => m.flags[t] & FLAG.built) : [];
  for (const t of own) m.flags[t] &= ~FLAG.built;
  try { return f(); } finally { for (const t of own) m.flags[t] |= FLAG.built; }
}

/** Do the earthworks of a site; returns what was there, for undo: { corners, flags, ground }. */
export function groundWork(st, s, site, land) {
  const m = st.world.map, xy = t => [t % m.w, (t - t % m.w) / m.w], had = new Map();
  for (const [t, f] of land?.flags || []) had.set(t, f);
  for (const [x, y] of siteAll(s, site)) if (!had.has(y * m.w + x)) had.set(y * m.w + x, m.flagsAt(x, y));
  for (const [i, , v] of land?.corners || []) m.setCorner(i % m.vw, Math.floor(i / m.vw), v);
  for (const [t, , g] of land?.ground || []) m.setGround(...xy(t), g);
  for (const [t, , f] of land?.flags || []) m.setFlags(...xy(t), f);
  return { corners: (land?.corners || []).map(([i, old]) => [i, old]), flags: [...had], ground: (land?.ground || []).map(([t, g]) => [t, g]) };
}
/** Undo groundWork. */
export function putBack(m, { corners, flags, ground }) {
  for (const [t, f] of flags) m.setFlags(t % m.w, Math.floor(t / m.w), f);
  for (const [t, g] of ground) m.setGround(t % m.w, Math.floor(t / m.w), g);
  for (const [i, v] of corners) m.setCorner(i % m.vw, Math.floor(i / m.vw), v);
}
