// The footbridge over a station's tracks (PLAN §33, §76), one tile across per part: an iron deck with lattice sides, high
// enough for the engines' chimneys, and stairs along the platform. x along the track, the platform on +y, origin at rail
// height. dir: +1, the stairs run to +x (over the next tile); -1, to -x (the game turns some parts half round).
import { P, box, sph } from '../../render/voxel.js';
import { bracket, column, FLOOR as F } from './base.js';

const DECK = 22, W0 = 4, W1 = 8, RAIL = 26.4;          // height of the walk; the deck lies from W0 to W1 against the stairs' way
const span = (a, b) => (a < b ? [a, b] : [b, a]);
const thin = S => (S >= 4 ? 0.13 : S >= 2 ? 0.25 : 0.3);
/** The lattice of a side at u along it, v above its foot, h high. */
const lattice = (u, v, h, S) => { if (S < 2) return v > h - 0.6 || v < 0.6 || ((u + 80) % 4) < 0.6; const t = S >= 4 ? 0.2 : S >= 2 ? 0.36 : 0.55, p = S >= 4 ? 1.6 : 2.4; return v > h - (S >= 4 ? 0.35 : 0.5) || v < 0.7 || Math.abs(((u + v + 80) % p) - p / 2) < t || Math.abs(((u - v + 80) % p) - p / 2) < t; };

/** The deck across a tile from y0 to y1. */
export function deck(S, dir = 1, y0 = -8, y1 = 8) {
  const [x0, x1] = span(-dir * W1, -dir * W0), w = thin(S), a = y0 <= -8 ? y0 - 0.5 : y0, b = y1 >= 8 ? y1 + 0.5 : y1;
  return [box(x0, x1, a, b, DECK - 0.3, DECK + 0.1, (X, Y) => (S >= 2 && ((Y + 40) % 1) < (S >= 4 ? 0.2 : 0.4) ? 'soot' : 'oak')), ...[x0 + 0.5, x1 - 0.5].map(x => box(x - 0.3, x + 0.3, a, b, DECK - 1.3, DECK - 0.3, 'paintG')),
    ...[x0 + 0.2, x1 - 0.2].map(x => P([x - w, a, DECK - 0.2, x + w, b, RAIL], (X, Y, Z) => lattice(Y, Z - DECK + 0.2, RAIL - DECK + 0.2, S), 'paintG', () => [1, 0, 0])), ...(S >= 2 ? [x0 + 0.2, x1 - 0.2].map(x => box(x - 0.3, x + 0.3, a, b, RAIL, RAIL + 0.26, 'paintG')) : [])];
}
/** Stairs down from the deck to height z1, between y0 and y1, and the columns under the deck. */
function stairs(S, dir, y0, y1, z1, len) {
  const [x0, x1] = span(-dir * W0, dir * len - dir * W0), run = X => (X * dir + W0) / len, top = X => DECK - run(X) * (DECK - z1), n = Math.round((DECK - z1) / (S >= 2 ? 0.95 : 1.4)), tread = X => { const i = Math.floor(run(X) * n); return DECK - i * (DECK - z1) / n; };
  const [p0, p1] = span(-dir * W1, -dir * W0), ym = (y0 + y1) / 2, w = thin(S);
  return [P([x0, y0, z1 - 1.2, x1, y1, DECK + 0.2], (X, Y, Z) => Z < tread(X) && Z > top(X) - 1.3, (X, Y, Z) => (Z > tread(X) - 0.3 ? 'oak' : 'soot'), (X, Y, Z) => (Z > tread(X) - 0.35 ? [0, 0, 1] : [dir, 0, 0])),
    ...[y0 + 0.15, y1 - 0.15].flatMap(y => [P([x0, y - 0.25, z1 - 1.4, x1, y + 0.25, DECK + 0.4], (X, Y, Z) => { const d = Z - top(X); return d > -1.4 && d < 0.4; }, 'paintG', () => [0, 1, 0]), P([x0, y - w, z1, x1, y + w, RAIL + 0.3], (X, Y, Z) => { const d = Z - top(X); return d > 0 && d < 4.3 && (d > 3.8 || (S >= 4 && Math.abs(d - 2.2) < 0.15) || ((X + 40) % (S >= 4 ? 1 : S >= 2 ? 2 : 4)) < (S >= 4 ? 0.3 : 0.5)); }, 'paintG', () => [0, 1, 0])]),
    ...[p0 + 0.6, p1 - 0.6].flatMap(x => column(S, x, ym, z1, DECK - 1, 'paintG')), ...(S >= 2 ? [bracket(S, 'y', ym, p0 + 0.6, DECK - 1.2, 2.6, -1), bracket(S, 'y', ym, p1 - 0.6, DECK - 1.2, 2.6, -1)] : []),
    ...(S >= 2 ? [y0 + 0.15, y1 - 0.15].flatMap(y => [box(dir * len - dir * W0 - 0.35, dir * len - dir * W0 + 0.35, y - 0.35, y + 0.35, z1 - 1, z1 + 4.8, 'paintG'), sph(dir * len - dir * W0, y, z1 + 5.2, 0.45, 'brass')]) : [])];
}
/** On a side platform (+y edge of its track's tile), an island's middle, the ground beside the building (its tile lies on +y of the track). */
export const sideStairs = (S, dir) => [...deck(S, dir), ...stairs(S, dir, 4.8, 8, F, 19)];
export const islandStairs = (S, dir) => [...deck(S, dir), ...stairs(S, dir, -1.7, 1.7, F, 19)];
export const groundStairs = (S, dir) => [...deck(S, dir, -8, 0), ...stairs(S, dir, -3.2, 0, -1.5, 22)];
