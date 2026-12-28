// How a station lies on the land (PLAN §129): along the grid (axis 0: +x, 1: +y) or on straight track that slants over it
// (2: towards +x +y, down the screen; 3: towards +x -y, across the screen). A slanting line is a row of half pieces, two a
// tile, each P = 11.3 world units long. A place on a line is (k, c): the k-th piece along it, line c. On a slant c goes by half
// tiles, and lane o of a station lies 2 further, so that no two lanes share a tile. A station has x, y (the tile of its first
// piece) and, on a slant, `half`: is that piece the tile's far one? Pure maths, shared with render/ and ui/.
import { PIECES, headingOut, otherSide } from '../track/bits.js';
import { TILE } from '../map.js';

const R = Math.SQRT1_2;
/** The heading (0..7) of each axis. */
export const HEADS = [0, 2, 1, 7];
export const slanting = axis => axis > 1;
/** Pieces a tile's length, rounded: a class's lengths in data/stations.json are tiles. */
export const piecesFor = (axis, tiles) => (axis > 1 ? Math.round(tiles / R) : tiles);
/** The length of station s in tiles. */
export const tilesLong = s => (s.axis > 1 ? s.len * R : s.len);
/** The length to show and to pay for. */
export const sizeOf = s => (s.axis > 1 ? Math.round(s.len * R * 10) / 10 : s.len);
/** Lines between two lanes. */
export const laneStep = axis => (axis > 1 ? 2 : 1);

/** The axis of a tile's only piece on the ground (bits: its mask), or -1. */
export const axisOf = bits => ({ 1: 0, 2: 1, 4: 3, 8: 2, 16: 3, 32: 2 })[bits] ?? -1;
/** (k, c) of piece p of tile (x, y) along axis. */
export const placeOf = (axis, x, y, p = axis) => (axis === 0 ? [x, y] : axis === 1 ? [y, x] : axis === 2 ? [x + y, x - y + (p === 3 ? 1 : 0)] : [x - y, x + y + (p === 4 ? 1 : 0)]);
/** How far along its line a tile lies. */
export const alongOf = (axis, x, y) => placeOf(axis, x, y)[0];
/** The piece at (k, c): [x, y, p]. */
export function cellAt(axis, k, c) {
  if (axis === 0) return [k, c, 0]; if (axis === 1) return [c, k, 1];
  const far = (c - k) & 1, d = c - far;                      // the tile's other sum
  return axis === 2 ? [(k + d) / 2, (k - d) / 2, far ? 3 : 5] : [(d + k) / 2, (d - k) / 2, far ? 4 : 2];
}
/** (k, c) of station s's first piece, on its lane 0. */
export const originOf = s => (s.axis < 2 ? placeOf(s.axis, s.x, s.y) : [alongOf(s.axis, s.x, s.y), (s.axis === 2 ? s.x - s.y : s.x + s.y) + (s.half || 0)]);
/** x, y and half of a station whose first piece is at (k, c). */
export function startAt(axis, k, c) { const [x, y] = cellAt(axis, k, c); return { x, y, half: axis > 1 ? (c - k) & 1 : 0 }; }
/** A piece's sides along a line: the one it is left by towards `sg` (+1 along, -1 back) and the one it is entered by. */
export function sidesOf(axis, p, sg) { const h = (HEADS[axis] + (sg < 0 ? 4 : 0)) % 8, out = PIECES[p].sides.find(s => headingOut(p, s) === h); return { out, into: otherSide(p, out), h }; }

/**
 * The tiles that the platform on side `side` of a slanting station reaches over beside its track's own (it is a piece of a tile
 * wide, and the track fills half of one): nothing else may stand or run there. None along the grid.
 */
export function wingTiles(s) {
  if (s.axis < 2) return [];
  const [k, c] = originOf(s), own = new Set(), out = [];
  for (let i = 0; i < s.len; i++) own.add(cellAt(s.axis, k + i, c).slice(0, 2).join());
  for (let i = 0; i < s.len; i++) { const [x, y] = cellAt(s.axis, k + i, c + s.side); if (!own.has(`${x},${y}`)) out.push([x, y]); }
  return out;
}

/** World units: A along the station, C across it, P a piece's length, L all of it; at(u, v): u along from its start, v across from the middle of lane 0's track. */
export function frameOf(s) {
  const a = s.axis, P = a > 1 ? TILE * R : TILE, A = [[1, 0], [0, 1], [R, R], [R, -R]][a], C = [[0, 1], [1, 0], [R, -R], [R, R]][a], [k, c] = originOf(s);
  let o; if (a === 0) o = [k, c + 0.5]; else if (a === 1) o = [c + 0.5, k];
  else { const u = a === 2 ? k + 0.5 : k - 0.5, v = a === 2 ? c - 0.5 : c + 0.5, sum = a === 2 ? u : v, dif = a === 2 ? v : u; o = [(sum + dif) / 2, (sum - dif) / 2]; }
  return { A, C, P, L: s.len * P, at: (u, v) => [o[0] * TILE + A[0] * u + C[0] * v, o[1] * TILE + A[1] * u + C[1] * v] };
}
/** The angle of a part whose platform (its +y) looks to `side` across the station. */
export const partAngle = (axis, side) => { const [x, y] = [[0, 1], [1, 0], [1, -1], [1, 1]][axis]; const t = Math.atan2(y * side, x * side) - Math.PI / 2; return t < -1e-9 ? t + 2 * Math.PI : Math.abs(t); };
