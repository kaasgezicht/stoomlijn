// A passenger station's sprites (D1, F2a, F2c; PLAN §2.5, §33, §35): platforms, islands, canopies,
// nameboards, footbridge or subway, the building, a terminus's concourse, a grand station's train shed.
// put({ name, th, X, Y, Z, glass }) places a model of the atlas (glass: see-through, 0-256), put({ spr, X, Y, Z }) a sprite.
import { TILE } from '../sim/map.js';
import { layoutOf, laneTile } from '../sim/rail/stations.js';
import { bridgeOf } from '../sim/rail/footbridge.js';
import { concTiles, across } from '../sim/rail/terminus.js';
import { past } from '../sim/rail/stationthroat.js';
import { servedLevel } from '../sim/rail/stationnames.js';
import { landAt } from './ghost.js';
import { boardSprite, boardText } from './nameboard.js';

const Q = Math.PI / 2, GLASS = 90;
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

/** Where the nameboards stand: [{ o: offset across, along: middle of the board (tiles from the station's start), text, low (under the front of a canopy) }]. One a platform, in the middle or clear of the footbridge; at both ends of a long one. */
export function boardsOf(s) {
  const { lanes, islands } = layoutOf(s), br = bridgeOf(s), out = [], { text, w } = boardText(s.name, s.len * TILE - 6), n = w / TILE;
  const spots = s.len >= 3 * n + 2 && !br ? [n / 2 + 0.4, s.len - n / 2 - 0.4] : [s.cls === 'halt' || !br ? s.len / 2 : n / 2 + 0.2];
  for (const o of [...lanes.filter(l => !islands.includes(l.o + l.side)).map(l => l.o + (l.side > 0 ? 0.47 : -0.28)), ...islands.map(o => o + 0.33)]) for (const along of spots) out.push({ o, along, text, low: lanes.some(l => o === l.o - 0.28) });
  return out;
}

export function stationSprites(world, s, put, small = false) {
  const st = world.stations, tr = world.track, l = layoutOf(s), grand = s.cls === 'grand', big = s.cls === 'junction', lo = big ? 1 : Math.floor(s.len / 3), hi = grand ? 0 : s.len - lo, br = bridgeOf(s);
  const ends = s.cls === 'halt' ? [] : [0, s.len - 1], under = i => br && (i === br.i || (!br.subway && i === br.i + 1));
  const Z = tr.pieceZ(...laneTile(s, s.tracks[0], 0), s.axis)[0] * 2, add = (name, th, x, y, z = Z, glass = 0) => put({ name, th, ...mid(x, y), Z: z, glass });
  for (const { o, side } of l.lanes) st.tiles(s, o).forEach(([x, y], i) => {
    const isl = l.islands.includes(o + side);                            // its platform is the edge of the island beside it
    add(under(i) || (isl && (side < 0 || !ends.includes(i))) ? 'station.bare' : s.cls !== 'halt' && i >= lo && i < hi ? 'station.canopy' : 'station.platform', angle(s.axis, side), x, y);
  });
  for (const o of l.islands) st.tiles(s, o).forEach(([x, y], i) => add(under(i) ? 'station.islandBare' : i >= lo && i < hi ? 'station.islandCanopy' : 'station.island', angle(s.axis, 1), x, y));
  if (br?.subway) for (const f of br.feet) add(f.kind === 'island' ? 'station.subway' : 'station.subwaySide', angle(s.axis, f.side), ...laneTile(s, f.o, br.i));
  else if (br) {
    const first = br.feet[0].o, last = br.feet[br.feet.length - 1].o, dir = side => ((side > 0) !== !!s.axis ? 'R' : 'L');       // the stairs run on along the station whichever way the part is turned
    for (let o = first; o <= last; o++) { const f = br.feet.find(q => q.o === o), side = f?.side || 1; add(`footbridge.${f?.kind || 'deck'}.${dir(side)}`, angle(s.axis, side), ...laneTile(s, o, br.i)); }
  }
  for (const b of boardsOf(s)) put({ spr: boardSprite(b.text, s.axis, small), X: (s.x + (s.axis ? b.o + 0.5 : b.along)) * TILE, Y: (s.y + (s.axis ? b.along : b.o + 0.5)) * TILE, Z: b.low ? Z - 1.5 : Z });
  concourse(world, s, Z, add);
  if (grand) shed(s, Z, put);
  building(world, s, Z, add);
}

/** Brickwork under a tile whose floor lies a few quarter levels above the ground (after a gentle grade); the height to build at. */
function footing(world, x, y, Z, part, th, add) {
  const { X, Y } = mid(x, y), land = landAt(world.map, X, Y), up = Z - land;
  if (up <= 0 || up >= 8) return land;
  add(part, th, x, y); return Z;
}

/** The building's parts. A quarter turn that runs the model's +x against the station's direction swaps the two ends. */
function building(world, s, Z, add) {
  const b = world.stations.building(s); if (!b) return;
  const th = b.head ? headAngle(s.axis, b.head) : angle(s.axis, b.side), k = Math.round(th / Q) & 3, swap = k === 2 || k === 3;
  const grown = s.cls === 'station' ? ['', 'village.', 'town.'][Math.min(2, servedLevel(world, s))] : '';      // it follows its village (§36)
  for (const [x, y, own] of b.tiles) {
    const part = own === 'house' ? own : grown + own;
    const name = part.endsWith('endL') ? (swap ? part.replace('endL', 'endR') : part) : part.endsWith('endR') ? (swap ? part.replace('endR', 'endL') : part) : part;
    add(`station.${name}`, th, x, y, footing(world, x, y, Z, 'station.plinth', th, add));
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
