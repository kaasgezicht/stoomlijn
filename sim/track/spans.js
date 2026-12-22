// Spans (PLAN §15): a bridge or a tunnel is one straight run of layer-1 pieces between two points
// where it joins ground track. A span is plain data, saved as it is; its pieces follow from it:
//   { id, kind: 'bridge' | 'tunnel', type: 'trestle' | 'girder' | 'viaduct' | 'steel' | 'tunnel',
//     x, y, side (the first tile and the side it is entered through), h (heading 0..7),
//     n (pieces), z (quarter levels at the start point), g (quarters per piece; 0 on diagonals) }
import { PIECES, DX, DY, LAYER, opposite, otherSide, headingOut } from './bits.js';

export const KINDS = ['bridge', 'tunnel'];
export const TYPES = ['trestle', 'girder', 'viaduct', 'steel', 'tunnel'];

/** The ground piece (0..5) entered at side sIn that leaves at heading h, or -1. */
export function straightPiece(sIn, h) {
  for (let p = 0; p < LAYER; p++) if (PIECES[p].sides.includes(sIn) && headingOut(p, otherSide(p, sIn)) === h) return p;
  return -1;
}

/**
 * The layer-1 pieces of span sp, in order: [{ x, y, p, za, zb, sIn, sOut }] (za, zb in the order of
 * PIECES[p].sides, like everywhere else), and the point it ends at: { x, y, side, h, z } (the next
 * tile and the side it is entered through, as a turtle head). null if the span can't be laid out.
 */
export function spanPieces(sp) {
  let { x, y, side } = sp, z = sp.z;
  const out = [];
  for (let k = 0; k < sp.n; k++) {
    const p = straightPiece(side, sp.h);
    if (p < 0) return null;
    const so = otherSide(p, side), z2 = z + sp.g;
    const [za, zb] = PIECES[p].sides[0] === side ? [z, z2] : [z2, z];
    out.push({ x, y, p: p + LAYER, za, zb, sIn: side, sOut: so });
    x += DX[so]; y += DY[so]; side = opposite(so); z = z2;
  }
  return { pieces: out, end: { x, y, side, h: sp.h, z } };
}

/** Is span data well formed (from a save)? */
export function spanValid(sp, w, h) {
  const int = v => Number.isInteger(v);
  return !!sp && int(sp.id) && sp.id > 0 && KINDS.includes(sp.kind) && TYPES.includes(sp.type) && (sp.kind === 'tunnel') === (sp.type === 'tunnel') &&
    int(sp.x) && int(sp.y) && sp.x >= 0 && sp.y >= 0 && sp.x < w && sp.y < h && int(sp.side) && sp.side >= 0 && sp.side < 4 &&
    int(sp.h) && sp.h >= 0 && sp.h < 8 && int(sp.n) && sp.n >= 1 && sp.n <= 200 && int(sp.z) && sp.z >= 0 && sp.z < 250 &&
    int(sp.g) && Math.abs(sp.g) <= 2 && (sp.h % 2 === 0 || sp.g === 0);
}
