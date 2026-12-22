// The footbridge over a station's tracks (PLAN §33), one tile across per part: an iron deck with lattice
// sides, high enough for the engines' chimneys, and wooden stairs along the platform. As the other station
// parts: x along the track, the platform on +y, origin at rail height. dir: +1, the stairs run to +x (over
// the next tile); -1, to -x (the game turns some parts half round).
import { P, box } from '../../render/voxel.js';

const DECK = 22, W0 = 4, W1 = 8;                       // height of the walk; the deck lies from W0 to W1 against the stairs' way
const span = (a, b) => (a < b ? [a, b] : [b, a]);
const lattice = (u, z) => z > 26 || z < DECK + 1.4 || Math.abs(((u + z * 0.9 + 400) % 4) - 2) < 0.55 || Math.abs(((u - z * 0.9 + 400) % 4) - 2) < 0.55;

/** The deck across a tile from y0 to y1. */
export function deck(dir = 1, y0 = -8, y1 = 8) {
  const [x0, x1] = span(-dir * W1, -dir * W0);
  return [
    box(x0, x1, y0, y1, DECK - 0.6, DECK + 0.4, (X, Y) => (Math.floor((Y + 100) / 1.5) % 2 ? 'wood' : 'choc')),
    ...[x0, x1 - 0.5].map(x => P([x, y0, DECK - 1, x + 0.5, y1, 26.6], (X, Y, Z) => lattice(Y, Z), 'col')),
  ];
}
/** Stairs down from the deck to height z1, between y0 and y1, and the posts under the deck. */
function stairs(dir, y0, y1, z1, len) {
  const [x0, x1] = span(-dir * W0, dir * len - dir * W0), run = X => (X * dir + W0) / len, top = X => DECK - run(X) * (DECK - z1);
  const [p0, p1] = span(-dir * W1, -dir * W0), ym = (y0 + y1) / 2;
  return [
    P([x0, y0, z1, x1, y1, DECK + 0.4], (X, Y, Z) => { const t = top(Math.round(X)); return Z < t + 0.4 && Z > t - 1.4; }, (X, Y, Z) => (Z > top(Math.round(X)) - 0.2 ? 'wood' : 'choc')),
    ...[y0, y1 - 0.5].map(y => P([x0, y, z1, x1, y + 0.5, DECK + 4.6], (X, Y, Z) => { const d = Z - top(X); return (d > 3.4 && d < 4.2) || (d > -1.4 && d < 0.6) || (d > 0 && d < 4 && Math.abs((X + 100) % 4 - 2) < 0.4); }, 'col')),
    box(p0, p0 + 0.8, ym - 0.4, ym + 0.4, z1, DECK, 'col'), box(p1 - 0.8, p1, ym - 0.4, ym + 0.4, z1, DECK, 'col'),
  ];
}
/** On a side platform (+y edge of its track's tile), an island's middle, the ground beside the building (its tile lies on +y of the track). */
export const sideStairs = dir => [...deck(dir), ...stairs(dir, 4.8, 8, 3.4, 19)];
export const islandStairs = dir => [...deck(dir), ...stairs(dir, -1.7, 1.7, 3.4, 19)];
export const groundStairs = dir => [...deck(dir, -8, 0), ...stairs(dir, -3.2, 0, -1.5, 22)];
