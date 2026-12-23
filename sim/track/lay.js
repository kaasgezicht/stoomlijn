// Lay track like a turtle, for tests and the console: start at a side midpoint of a tile with a
// heading and a height, then read tokens. S = straight on, L / R = turn 45 degrees left /
// right (anticlockwise / clockwise on the map) at the point you're on. A grade suffix climbs
// or falls along the piece: + / ++ (1 / 2 quarter levels per tile), - / --. A count in front
// repeats: "4S+". Pieces already there are walked over, at their own slope (that's how switches are made).
// Example: layPath(track, { x: 10, y: 10, side: 2, h: 0, z: 8 }, '3S R S L 2S').
import { PIECES, DX, DY, LAYER, opposite, otherSide, headingOut } from './bits.js';

const TOKEN = /^(\d*)([SLR])(\+\+|\+|--|-)?$/;
const GRADE = { '': 0, '+': 1, '++': 2, '-': -1, '--': -2 };

/** The piece in a tile that starts at side sIn and leaves at heading h, or -1. */
export function pieceFor(sIn, h) {
  return PIECES.findIndex((pc, p) => pc.sides.includes(sIn) && headingOut(p, otherSide(p, sIn)) === h);
}

/**
 * Is piece p of tile (x, y) there already, on the ground or on a bridge or in a tunnel? Then the height where it leads,
 * entered through side at height z, whatever slope it has; null if it isn't there. Throws if it lies at another height.
 */
export function walkOver(track, x, y, p, side, z) {
  const bits = track.bitsAt(x, y), out = otherSide(p, side);
  for (const l of [1, 0]) if (bits & PIECES[p + l * LAYER].bit && track.sideZ(x, y, side, l) === z) return track.sideZ(x, y, out, l);
  if (bits & PIECES[p].bit) throw Object.assign(new Error(`piece at ${x},${y} is there at another height`), { code: 'height' });
  return null;
}

/**
 * Lay tokens from state { x, y, side, h, z }: tile, the side you enter it through, heading
 * (0..7, 0 = +x, 2 = +y) and height in quarter levels. Returns the state after the last piece.
 * Throws on an impossible move (a turn that has no piece from this point, or a blocked tile).
 */
export function layPath(track, start, tokens) {
  let { x, y, side, h, z } = start;
  const list = Array.isArray(tokens) ? tokens : tokens.trim().split(/\s+/).filter(Boolean);
  for (const tok of list) {
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`unknown track token "${tok}"`);
    const n = m[1] ? +m[1] : 1, dz = GRADE[m[3] || ''];
    for (let k = 0; k < n; k++) {
      const h2 = (h + (m[2] === 'L' ? 7 : m[2] === 'R' ? 1 : 0)) % 8;
      const p = pieceFor(side, h2);
      if (p < 0) throw Object.assign(new Error(`no piece at ${x},${y} from side ${side} towards heading ${h2} ("${tok}")`), { code: 'turn' });
      const out = otherSide(p, side), za = z, on = walkOver(track, x, y, p, side, z), zb = on ?? z + dz;
      if (on === null) { if (PIECES[p].sides[0] === side) track.lay(x, y, p, za, zb); else track.lay(x, y, p, zb, za); }
      x += DX[out]; y += DY[out]; side = opposite(out); h = h2; z = zb;
    }
  }
  return { x, y, side, h, z };
}

/** Start state entering tile (x, y) at heading h, at the height of its highest corner (quarters). */
export function startAt(map, x, y, h = 0) {
  const side = [2, 2, 3, 3, 0, 0, 1, 1][h], lvl = Math.max(...map.tileCorners(x, y));
  return { x, y, side, h, z: lvl * 4 };
}
