// A passenger station's sprites (D1, F2a, F2c; PLAN §2.5, §33, §35): platforms, islands, canopies,
// footbridge or subway, the building, a terminus's concourse, a grand station's train shed.
// put({ name, th, X, Y, Z, glass, low }) places a part of models/stations/ (glass: see-through, 0-256; low: other parts throw
// their shadow on it), drawn by render/stationparts.js.
import { TILE } from '../sim/map.js';
import { layoutOf, laneTile } from '../sim/rail/stations.js';
import { bridgeOf } from '../sim/rail/footbridge.js';
import { concTiles, across } from '../sim/rail/terminus.js';
import { past } from '../sim/rail/stationthroat.js';
import { servedLevel } from '../sim/rail/stationnames.js';
import { landAt } from './ghost.js';
import { slantSprites } from './slant.js';
import { slanting } from '../sim/rail/lie.js';
import { boardOf } from '../models/stations/index.js';
import { FLOOR } from '../models/stations/base.js';

const Q = Math.PI / 2, GLASS = 64;
/** Angle of a part whose platform (its +y, a building's -y) looks to `side` across the axis. */
const angle = (axis, side) => (axis ? (side > 0 ? 3 : 1) : (side > 0 ? 0 : 2)) * Q;
/** Angle of a building across the tracks at end e, its front to the station. */
const headAngle = (axis, e) => (axis ? (e > 0 ? 0 : 2) : (e > 0 ? 3 : 1)) * Q;
const mid = (x, y) => ({ X: (x + 0.5) * TILE, Y: (y + 0.5) * TILE });

/** The spans of a train shed across the station: { lines: [offset of each row of columns], spans: [{ o (its middle), w (tiles) }] }. Columns stand on the islands and along the outer sides. */
export function shedSpans(s) {
  const { lanes, islands } = layoutOf(s), lines = [lanes[0].o - 0.5, ...islands, lanes[lanes.length - 1].o + 0.5];
  return { lines, spans: lines.slice(1).map((b, i) => ({ o: (b + lines[i]) / 2, w: b - lines[i] })) };
}

export function stationSprites(world, s, put) {
  if (slanting(s.axis)) return slantSprites(world, s, put);
  const st = world.stations, tr = world.track, l = layoutOf(s), grand = s.cls === 'grand', big = s.cls === 'junction', lo = big ? 1 : Math.floor(s.len / 3), hi = grand || s.cls === 'halt' ? 0 : s.len - lo, br = bridgeOf(s);
  const under = i => br && (i === br.i || (!br.subway && i === br.i + 1));
  const Z = st.railZ(s) * 2, add = (name, th, x, y, z = Z, glass = 0) => put({ name, th, ...mid(x, y), Z: z, glass });
  const row = { s, put, Z, lo, hi, under, mine: new Set(world.stations.building(s)?.tiles.map(([x, y]) => `${x},${y}`)) };
  for (const { o, side } of l.lanes) platforms(row, st.tiles(s, o), angle(s.axis, side), l.islands.includes(o + side) ? 'edge' : 'side', s.axis ? [side, 0] : [0, side]);
  for (const o of l.islands) platforms(row, st.tiles(s, o), angle(s.axis, 1), 'island');
  if (br?.subway) for (const f of br.feet) add(f.kind === 'island' ? 'station.subway' : 'station.subwaySide', angle(s.axis, f.side), ...laneTile(s, f.o, br.i));
  else if (br) {
    const first = br.feet[0].o, last = br.feet[br.feet.length - 1].o, dir = side => ((side > 0) !== !!s.axis ? 'R' : 'L');       // the stairs run on along the station whichever way the part is turned
    for (let o = first; o <= last; o++) { const f = br.feet.find(q => q.o === o), side = f?.side || 1; add(`footbridge.${f?.kind || 'deck'}.${dir(side)}`, angle(s.axis, side), ...laneTile(s, o, br.i)); }
  }
  concourse(world, s, Z, add);
  if (grand) shed(s, Z, put);
  building(world, s, Z, add);
}

/** What stands on the platform tiles that have no other use, in turn: [part, along]. Under a roof: no lamps. */
const OPEN = [[['lamp', -5], ['bench', 1]], [['tubs', 0]], [['lamp', -5], ['luggage', 2]], [['bench', 0]]], ROOFED = [[['bench', 0]], [['luggage', 0]], [['bench', 0]], [['tubs', 0]]];
/**
 * One platform along the station: its tiles, closed ends, roof and furniture. kind: 'side' (its track on -y), 'edge' (it is
 * only the edge of an island), 'island' (that island); out: the step to the tile behind a side platform.
 */
function platforms({ s, put, Z, lo, hi, under, mine }, tiles, th, kind, out = null) {
  const c = Math.round(Math.cos(th)), n = Math.round(Math.sin(th)), swap = c + n < 0, isl = kind === 'island', last = tiles.length - 1, roofed = i => i >= lo && i < hi && !under(i);
  const at = (part, i, dx = 0, dy = 0, dz = 0, low = false) => { const { X, Y } = mid(...tiles[i]); put({ name: part.includes(':') ? part : `station.${part}`, th, X: X + dx * c - dy * n, Y: Y + dx * n + dy * c, Z: Z + dz, low }); };
  const side = q => ((q > 0) !== swap ? 'R' : 'L'), back = isl ? -7.2 : 0;      // an island's furniture stands along its middle
  tiles.forEach((t, i) => {
    at(isl ? 'island' : 'platform', i, 0, 0, 0, true);
    for (const q of [-1, 1]) if (i === (q < 0 ? 0 : last) && s.conc !== q) at(`${isl ? 'islandC' : 'c'}ap${side(q)}`, i, 0, 0, 0, true);
    if (kind === 'edge') return;
    if (roofed(i)) { at(isl ? 'islandRoof' : 'roof', i); for (const q of [-1, 1]) if (!roofed(i + q)) at(`${isl ? 'islandRoofC' : 'roofC'}ap${side(q)}`, i); }
    if (under(i)) return;
    const wall = out && mine.has(`${t[0] + out[0]},${t[1] + out[1]}`), first = [...tiles.keys()].find(j => !under(j) && !roofed(j)) ?? -1;
    if (!isl && !wall && !roofed(i)) at('fence', i, 0, 0, FLOOR);
    if (i === first) return at(boardOf(s.name), i, 0, back, FLOOR);
    if (roofed(i) && i === (lo + hi) >> 1) at('clock', i, 0, isl ? 0 : 6.6, FLOOR);
    for (const [part, dx] of (roofed(i) ? ROOFED : OPEN)[(i + (isl ? 1 : 0)) & 3]) if (!wall || part !== 'tubs') at(isl && part === 'bench' ? 'benches' : part, i, dx, isl && part === 'bench' ? 0 : back, FLOOR);
  });
}

/** Brickwork under a tile whose floor lies a few quarter levels above the ground (after a gentle grade); the height to build at. */
function footing(world, x, y, Z, part, th, add) {
  const { X, Y } = mid(x, y), land = landAt(world.map, X, Y), up = Z - land;
  if (up <= 0 || up >= 8) return land;
  if (part) add(part, th, x, y); return Z;
}

/** The building's parts. A quarter turn that runs the model's +x against the station's direction swaps the two ends. */
function building(world, s, Z, add) {
  const b = world.stations.building(s); if (!b) return;
  const th = b.head ? headAngle(s.axis, b.head) : angle(s.axis, b.side), k = Math.round(th / Q) & 3, swap = k === 2 || k === 3;
  const grown = s.cls === 'station' ? ['', 'village.', 'town.'][Math.min(2, servedLevel(world, s))] : '';      // it follows its village (§36)
  for (const [x, y, own] of b.tiles) {
    const part = own === 'house' ? own : grown + own;
    const name = part.endsWith('endL') ? (swap ? part.replace('endL', 'endR') : part) : part.endsWith('endR') ? (swap ? part.replace('endR', 'endL') : part) : part.endsWith('tower') ? part + (swap ? 'L' : 'R') : part;
    add(`station.${name}`, th, x, y, footing(world, x, y, Z, null, th, add));
  }
}

function concourse(world, s, Z, add) {
  const tiles = concTiles(s), th = headAngle(s.axis, s.conc || 1);
  tiles.forEach(([x, y], i) => {
    const kiosk = tiles.length > 3 && i === tiles.length >> 1; footing(world, x, y, Z, 'station.plinthWide', th, add);
    add(kiosk ? 'station.concourseKiosk' : tiles.length > 1 && i % 3 === 1 ? 'station.concourseSeat' : 'station.concourse', th, x, y);
  });
}

/** The grand station's roof over every platform, and over the concourse. */
function shed(s, Z, put) {
  const { lines, spans } = shedSpans(s), a = s.conc < 0 ? -1 : 0, b = s.len + (s.conc > 0 ? 1 : 0), th = s.axis ? Q : 0;
  const at = (o, i) => ({ X: (s.x + (s.axis ? o : i) + 0.5) * TILE, Y: (s.y + (s.axis ? i : o) + 0.5) * TILE, Z });
  for (let i = a; i < b; i++) {
    for (const o of lines) put({ name: i % 2 ? 'shed.girder' : 'shed.column', th, ...at(o, i) });
    for (const { o, w } of spans) { put({ name: `shed.rib.${w * 10}`, th, ...at(o, i) }); put({ name: `shed.glass.${w * 10}`, th, ...at(o, i), glass: GLASS }); }
  }
  for (const { o, w } of spans) for (const [i, turn] of [[a, th], [b - 1, th + 2 * Q]]) { put({ name: `shed.bars.${w * 10}`, th: turn, ...at(o, i) }); put({ name: `shed.screen.${w * 10}`, th: turn, ...at(o, i), glass: GLASS }); }
}
