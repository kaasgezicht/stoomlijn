// Where a train is on the track (D2). A train's path is the list of pieces it covers, tail first:
// { x, y, p, s } with s the side it entered the piece through; `d` is how far the head is into the
// last piece (tiles). Moving forward picks the next piece at each point: plain track has one way
// on, a switch's facing end goes the way the train's route takes (tr.plan, orders.js), else the way
// the switch is set (world.trains.way); a trailing end has one way. A point with no way on is a track end. All lengths in tiles along the track.
import { PIECES, MID, otherSide } from '../track/bits.js';
import { TILE } from '../map.js';

export const MARGIN = 1;                       // path kept behind the tail (tiles), for drawing between steps
export const plen = q => PIECES[q.p].len;
export const flipPiece = q => ({ x: q.x, y: q.y, p: q.p, s: otherSide(q.p, q.s) });

/** The piece after q (leaving it through its far side), or null at a track end. */
export function nextPiece(world, q, tr = null) {
  const out = otherSide(q.p, q.s), pt = world.graph.point(q.x, q.y, out, q.p);
  const i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p);
  if (i < 0) return null;
  const k = tr?.plan?.turns.get(`${q.x},${q.y},${q.p}`), j = k ? pt.partners[i].find(j => `${pt.ends[j].x},${pt.ends[j].y},${pt.ends[j].p}` === k) : undefined;
  const e = j === undefined ? world.trains.way(pt, i) : pt.ends[j];
  return e && { x: e.x, y: e.y, p: e.p, s: e.s };
}

/** World point (units) t tiles into piece q from its entry side: [X, Y, Z]. */
export function worldAt(track, q, t) {
  const out = otherSide(q.p, q.s), A = MID[q.s], B = MID[out], f = Math.max(0, Math.min(1, t / plen(q))), l = PIECES[q.p].layer;
  const za = track.sideZ(q.x, q.y, q.s, l), zb = track.sideZ(q.x, q.y, out, l);
  return [(q.x + A[0] + (B[0] - A[0]) * f) * TILE, (q.y + A[1] + (B[1] - A[1]) * f) * TILE, (za + (zb - za) * f) * 2];
}

/** The piece and offset `back` tiles behind the head: { i, t }. */
export function along(tr, back) {
  let i = tr.path.length - 1, t = tr.d - back;
  while (t < 0 && i > 0) { i--; t += plen(tr.path[i]); }
  return { i, t: Math.max(0, t) };
}
/** World point `back` tiles behind the head. */
export function pointBack(track, tr, back) { const { i, t } = along(tr, back); return worldAt(track, tr.path[i], t); }

/**
 * Move the head `dist` tiles forward. Stops at a track end (returns { moved, end: true }).
 * The path is trimmed to the train's length plus MARGIN.
 */
export function advance(world, tr, dist) {
  let moved = dist, end = false;
  tr.d += dist;
  for (;;) {
    const head = tr.path[tr.path.length - 1], L = plen(head);
    if (tr.d <= L) break;
    const n = nextPiece(world, head, tr);
    if (!n) { moved -= tr.d - L; tr.d = L; end = true; break; }
    tr.d -= L; tr.path.push(n);
  }
  trim(tr);
  return { moved, end };
}

export function trim(tr) {
  let c = tr.d;
  for (let i = tr.path.length - 2; i >= 0; i--) {
    if (c >= tr.len + MARGIN) { tr.path.splice(0, i + 1); return; }
    c += plen(tr.path[i]);
  }
}

/** Turn the train round: the tail becomes the head (the path behind the tail is dropped). */
export function reverse(tr) {
  const { i, t } = along(tr, tr.len);
  const rev = tr.path.slice(i).reverse().map(flipPiece);
  tr.d = plen(tr.path[i]) - t;
  tr.path = rev;
  tr.flip = !tr.flip;
}

/**
 * The track ahead of the head, as far as `max` tiles: [{ q, at }] where `at` is where the piece
 * starts, measured from the head (the head's own piece first, at -d), and end: the distance to a
 * track end (Infinity if none within max).
 */
export function ahead(world, tr, max) {
  let q = tr.path[tr.path.length - 1], at = -tr.d;
  const out = [{ q, at }];
  for (;;) {
    at += plen(q);
    if (at > max) return { pieces: out, end: Infinity };
    const n = nextPiece(world, q, tr);
    if (!n) return { pieces: out, end: at };
    q = n; out.push({ q, at });
  }
}
