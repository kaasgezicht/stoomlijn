// Where a train is on the track (D2). A train's path is the list of pieces it covers, tail first:
// { x, y, p, s } with s the side it entered the piece through; `d` is how far the head is into the
// last piece (tiles). Moving forward picks the next piece at each point: plain track has one way
// on, a switch's facing end goes the way the train's route takes (tr.plan, orders.js), else the way
// the switch is set (world.trains.way); a trailing end has one way. A point with no way on is a track end. All lengths in tiles along the track.
import { PIECES, MID, otherSide } from '../track/bits.js';
import { TILE } from '../map.js';

export const MARGIN = 1;                       // path kept behind the tail (tiles), for drawing between steps
export const GAP = 0.3;                        // tiles kept between trains
export const plen = q => PIECES[q.p].len;
export const flipPiece = q => ({ x: q.x, y: q.y, p: q.p, s: otherSide(q.p, q.s) });

/** The piece after q (leaving it through its far side), or null at a track end. */
export function nextPiece(world, q, tr = null) {
  const out = otherSide(q.p, q.s), pt = world.graph.point(q.x, q.y, out, q.p);
  const i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p);
  if (i < 0) return null;
  if (pt.partners[i].length === 1) { const e = pt.ends[pt.partners[i][0]]; return { x: e.x, y: e.y, p: e.p, s: e.s }; }      // plain track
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
/**
 * World point `back` tiles behind the head. A train that rolls through a depot's door (tr.inside, storage.js) stands that much further on than its path says, or
 * less far while it comes out; what is past the end of the track lies on in the same direction.
 */
export function pointBack(track, tr, back) {
  if (!tr.inside) { const { i, t } = along(tr, back); return worldAt(track, tr.path[i], t); }
  let i = tr.path.length - 1, t = tr.d - back + tr.inside; while (t < 0 && i > 0) { i--; t += plen(tr.path[i]); }
  const q = tr.path[i], L = plen(q); if (t >= 0 && t <= L) return worldAt(track, q, t);
  const a = worldAt(track, q, 0), b = worldAt(track, q, L), f = t / L; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, t < 0 ? a[2] : b[2]];
}
/** The length of a train that is on the track still: less while it goes into a depot. */
export const outside = tr => (tr.inside > 0 ? tr.len - tr.inside : tr.len);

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

/** The first piece of its path that a train holds: those further back it has left, by GAP, and they are free for others (PLAN §121). */
export function held(tr) {
  let i = tr.path.length - 1, back = tr.d;                 // from the head to where piece i starts
  while (i > 0 && back < outside(tr) + GAP - 1e-9) back += plen(tr.path[--i]);
  return i;
}

export function trim(tr) {
  let c = tr.d;
  for (let i = tr.path.length - 2; i >= 0; i--) {
    if (c >= outside(tr) + MARGIN) { tr.path.splice(0, i + 1); return; }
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
