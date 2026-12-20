// Lay track like a turtle, for tests and the console: start at a side midpoint of a tile with a
// heading and a height, then read tokens. S = straight on, L / R = turn 45 degrees left /
// right (anticlockwise / clockwise on the map) at the point you're on. A grade suffix climbs
// or falls along the piece: + / ++ (1 / 2 quarter levels per tile), - / --. A count in front
// repeats: "4S+". Pieces already there are walked over (that's how switches are made).
// Example: layPath(track, { x: 10, y: 10, side: 2, h: 0, z: 8 }, '3S R S L 2S').
import { PIECES, DX, DY, opposite, otherSide, headingOut, piecesOf } from './bits.js';

const TOKEN = /^(\d*)([SLR])(\+\+|\+|--|-)?$/;
const GRADE = { '': 0, '+': 1, '++': 2, '-': -1, '--': -2 };

/** The piece in a tile that starts at side sIn and leaves at heading h, or -1. */
export function pieceFor(sIn, h) {
  return PIECES.findIndex((pc, p) => pc.sides.includes(sIn) && headingOut(p, otherSide(p, sIn)) === h);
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
      if (p < 0) throw new Error(`no piece at ${x},${y} from side ${side} towards heading ${h2} ("${tok}")`);
      const out = otherSide(p, side), [za, zb] = [z, z + dz];
      const there = piecesOf(track.bitsAt(x, y)).includes(p);
      if (there) {
        const [a, b] = PIECES[p].sides[0] === side ? track.pieceZ(x, y, p) : track.pieceZ(x, y, p).reverse();
        if (a !== za || b !== zb) throw new Error(`piece at ${x},${y} is there at another height`);
      } else if (PIECES[p].sides[0] === side) track.lay(x, y, p, za, zb);
      else track.lay(x, y, p, zb, za);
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
