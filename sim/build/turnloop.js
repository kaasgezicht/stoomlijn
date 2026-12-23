// Turning loops (PLAN §66): a train runs in, goes round and comes out facing the other way, its engine in
// front. The loop starts and ends at one point Q of a line: at the line's end, or on straight track, where it runs
// along the line first and leaves it further on, at P. Two one-way signals stand on it, one halfway and one
// before the way out: so it is always run the same way round, and while one train waits to leave, the next can
// come in behind it. The result is a track plan with signals, for builder.check() and builder.build().
import { planPieces, SIDE_FOR } from './pieces.js';
import { overlay } from './plan.js';
import { PIECES, DX, DY, opposite, otherSide, headingOut } from '../track/bits.js';
import { pieceFor } from '../track/lay.js';

/** Straight pieces before each of the five turns and after the last, for lines along the grid and diagonal ones: found by trying them all for the roundest that closes. */
const SHAPES = {
  small: [[7, 2, 1, 2, 1, 9], [10, 1, 2, 1, 2, 6]],
  medium: [[9, 4, 2, 2, 2, 13], [12, 3, 4, 1, 2, 10]],
  large: [[13, 8, 3, 4, 3, 21], [18, 5, 6, 2, 4, 15]],
};
export const LOOP_SIZES = Object.keys(SHAPES);
const CLEAR = 1.4;                                          // tiles a waiting train keeps: to the signal, and off the switch behind it

/** The start of a loop on an anchor of templates.js (straight track; the anchor's tile is the loop's first). */
export const headAt = a => ({ g: a.g || 0, x: a.x, y: a.y, side: a.side ?? SIDE_FOR[a.h], h: a.h, z: a.z });

/**
 * The plan of a loop from head ({ x, y, side, h, z }: a ring of pieces.js openEnds, or headAt), to the right (mirror: the left).
 * Returns { pieces, spans: [], signals: [{ x, y, p, s, kind }], set (the switch where it leaves a line that goes on, [facing end, straight on], or null), ring (its length),
 * room (the longest train that can wait in it with another one behind it), head, error } like planPieces.
 */
export function planLoop(track, head, size = 'medium', mirror = false) {
  const n = SHAPES[size][head.h % 2], t = mirror ? 'L' : 'R', diag = head.h % 2 === 1;
  const lead = diag && pieceFor(head.side, (head.h + (mirror ? 6 : 2)) % 8) >= 0 ? 0 : diag ? 1 : 0;      // a diagonal line is only left to this side at every other point
  if (head.g) return { pieces: [], spans: [], signals: [], set: null, ring: 0, room: 0, head, error: 'layout-slope' };
  const before = planPieces(track, head, lead ? [['S']] : []), q = before.head; if (before.error) return { ...before, signals: [], set: null, ring: 0, room: 0 };
  const round = n.map((k, i) => [`${k}S`, ...(i < 5 ? [t] : [])]), o = overlay(track); for (const a of before.pieces) o.add(a.x, a.y, a.p, a.za, a.zb);
  const r = planPieces(o, q, round), out = { pieces: [...before.pieces, ...r.pieces], spans: [], signals: [], set: null, ring: 0, room: 0, head: r.head, error: r.error };
  if (r.error) return out;
  if (r.head.x !== q.x + DX[q.side] || r.head.y !== q.y + DY[q.side] || r.head.side !== opposite(q.side)) return { ...out, error: 'loopShape' };
  // the ways round, piece by piece, as a train enters them
  const way = []; let { x, y, side, h } = q;
  for (const [k, i] of n.map((k, i) => [k, i])) for (let j = 0; j < k + (i < 5 ? 1 : 0); j++) {
    if (j === k) h = (h + (mirror ? 7 : 1)) % 8;
    const p = pieceFor(side, h), s = otherSide(p, side); way.push({ x, y, p, s }); x += DX[s]; y += DY[s]; side = opposite(s);
  }
  const len = a => a.reduce((m, w) => m + PIECES[w.p].len, 0), sign = k => { out.signals.push({ x: way[k].x, y: way[k].y, p: way[k].p, s: way[k].s, kind: 'oneway' }); };
  out.ring = len(way);
  const exit = way.length - 2; let mid = 0; while (len(way.slice(0, mid + 1)) < out.ring / 2) mid++;
  const straight = way[n[0] - 1], on = [straight.x + DX[straight.s], straight.y + DY[straight.s]], go = pieceFor(opposite(straight.s), headingOut(straight.p, straight.s));
  if (track.bitsAt(...on) & (1 << go)) out.set = [`${straight.x},${straight.y},${straight.p}`, `${on[0]},${on[1]},${go}`];
  sign(mid); sign(exit);
  const from = out.set ? n[0] : 0;                          // beside a line only the part off it is there to wait in
  out.room = Math.max(0, Math.min(len(way.slice(from, mid + 1)), len(way.slice(mid + 1, exit + 1))) - CLEAR);
  return out;
}
