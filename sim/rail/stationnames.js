// Catchment and names of stations (PLAN §2.2, §19; D1). The catchment is the rectangle round a
// station's lanes and building, `reach` tiles wide (by class); the villages and industries whose
// sites overlap it are served. A station is named once, when it is built:
// - on an industry's track row it belongs to that industry: "<nearest village> Colliery";
// - in a village's catchment it takes the village's name ("Ashby"); a second one gets a direction
//   ("Ashby North"), then "Ashby Road";
// - with no village in reach: the nearest village and a word for the place: "Fenton Halt" for a
//   halt, "Coldridge Summit" well above the village, else "Fenton Road";
// - on a map with no villages: the next name of the pool.
// Names are unique on a map (a number is added if need be). The player can rename any station.
import { NAMES, RATINGS, STATION_CLASSES } from '../data.js';
import { layoutOf, laneTile } from './stations.js';

const SUMMIT = 4;                    // levels above the village that make a station a "Summit"

/** The station's own rectangle (lanes and building lane): [x0, y0, x1, y1], inclusive. */
export function stationRect(s) {
  const l = layoutOf(s), offs = [...s.tracks, l.bo];
  const [ax, ay] = laneTile(s, Math.min(...offs), 0), [bx, by] = laneTile(s, Math.max(...offs), s.len - 1);
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
}

/** The catchment rectangle, clipped to the map. */
export function catchRect(s, m) {
  const r = STATION_CLASSES[s.cls].reach, [x0, y0, x1, y1] = stationRect(s);
  return [Math.max(0, x0 - r), Math.max(0, y0 - r), Math.min(m.w - 1, x1 + r), Math.min(m.h - 1, y1 + r)];
}

const overlap = (r, x, y, w, h) => Math.max(0, Math.min(r[2], x + w - 1) - Math.max(r[0], x) + 1) * Math.max(0, Math.min(r[3], y + h - 1) - Math.max(r[1], y) + 1);

/** What a station serves: { rect, villages: [site] (most overlap first), industries: [site] }. */
export function catchment(world, s) {
  const m = world.map, rect = catchRect(s, m), sites = m.sites || {};
  const vs = (sites.villages || []).map(v => [v, overlap(rect, v.x, v.y, v.w, v.h)]).filter(a => a[1] > 0);
  vs.sort((a, b) => b[1] - a[1] || a[0].id - b[0].id);
  const is = (sites.industries || []).filter(i => overlap(rect, i.x, i.y, i.w, i.h) > 0);
  return { rect, villages: vs.map(a => a[0]), industries: is };
}

/** How far a village has grown: 0 hamlet, 1 village, 2 town, 3 city (its houses; G2 lets them grow). */
export const villageLevel = v => RATINGS.levels.findLastIndex(n => v.built >= n);
/** The level of the largest village a station serves. */
export const servedLevel = (world, s) => Math.max(0, ...catchment(world, s).villages.map(villageLevel));

/** The industry whose track row one of the station's track tiles lies on, or -1. */
export function industryOf(world, s) {
  const inds = world.map.sites?.industries || [];
  for (const i of inds) {
    const [x0, y0, x1, y1] = i.track;
    for (const o of s.tracks) for (let k = 0; k < s.len; k++) {
      const [x, y] = laneTile(s, o, k);
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return i.id;
    }
  }
  return -1;
}

const centre = s => { const [x0, y0, x1, y1] = stationRect(s); return [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2]; };
function nearestVillage(world, x, y) {
  let best = null, bd = Infinity;
  for (const v of world.map.sites?.villages || []) { const d = Math.hypot(v.cx - x, v.cy - y); if (d < bd) { bd = d; best = v; } }
  return best;
}
/** Map direction from (ax, ay) to (bx, by): north is -y, east is +x. */
const direction = (ax, ay, bx, by) => (Math.abs(bx - ax) > Math.abs(by - ay) ? (bx > ax ? 'east' : 'west') : (by > ay ? 'south' : 'north'));

/** The first of the names not taken by another station; else the last with a number. */
function free(names, stations, self) {
  const used = new Set([...stations.list.values()].filter(o => o !== self).map(o => o.name));
  for (const n of names) if (n && !used.has(n)) return n;
  const base = names[names.length - 1];
  for (let k = 2; ; k++) if (!used.has(`${base} ${k}`)) return `${base} ${k}`;
}

/** A name for station s from its place (see the top of this file). */
export function stationName(world, s, stations) {
  const P = NAMES.places, [cx, cy] = centre(s), m = world.map;
  if (s.ind >= 0) {
    const ind = m.sites.industries.find(i => i.id === s.ind), v = nearestVillage(world, ind.x + ind.w / 2, ind.y + ind.h / 2);
    const word = NAMES.industries[ind.type];
    return free([v ? `${v.name} ${word}` : word], stations, s);
  }
  const served = catchment(world, s).villages[0];
  if (served) return free([served.name, `${served.name} ${P[direction(served.cx, served.cy, cx, cy)]}`, `${served.name} ${P.road}`], stations, s);
  const v = nearestVillage(world, cx, cy);
  if (!v) return free([NAMES.pool[stations.named++ % NAMES.pool.length]], stations, s);
  const [x, y] = laneTile(s, s.tracks[0], 0), level = stations.zAt(x, y, s.axis) / 4;
  const word = s.cls === 'halt' ? P.halt : level - m.corner(Math.round(v.cx), Math.round(v.cy)) >= SUMMIT ? P.summit : P.road;
  return free([`${v.name} ${word}`, `${v.name} ${P[direction(v.cx, v.cy, cx, cy)]}`], stations, s);
}
