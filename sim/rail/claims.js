// Claims (PLAN §27.1): the rule that keeps trains apart. A train only runs over track it has claimed,
// piece by piece as far ahead as it needs to stop (and a bit), and a piece can be claimed only while
// no other train stands on it or has claimed it, or a piece it crosses or splits from (the same
// tile). Over a switch or a crossing it claims all the way across or waits before it. A signal is
// passed only when no other train is in the block behind it (track/signals.js). A standing train
// claims nothing but the track under it. Per train: res (claimed piece keys, saved).
import { PIECES, LAYER } from '../track/bits.js';
import { nextPiece, plen } from './path.js';

const GAP = 0.3, AT_SIGNAL = 0.1;                          // tiles kept to another train's track, and to a red signal
/** For each piece the others in its tile that it touches (two opposite corner pieces don't). */
const CROSS = PIECES.map((a, p) => PIECES.map((_, o) => o).filter(o => o !== p && PIECES[o].layer === a.layer
  && (p % LAYER < 2 || o % LAYER < 2 || PIECES[o].sides.some(s => a.sides.includes(s)))));

export class Claims {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.res = new Map(); }      // piece key -> train id

  key(q) { return (q.y * this.world.map.w + q.x) * 12 + q.p; }
  /** Pieces that can't be used together with q: [p]. */
  crossing(q) { const b = this.world.track.bitsAt(q.x, q.y); return CROSS[q.p].filter(o => b & (1 << o)); }
  /** Another train than `id` that stands on or has claimed piece q or one it touches (its id), or 0. */
  owner(q, id) {
    const occ = this.world.trains.occ, k = this.key(q), at = k => { const o = occ.get(k), r = this.res.get(k); return o !== undefined && o !== id ? o : r !== undefined && r !== id ? r : 0; };
    let o = at(k); if (o) return o;
    for (const p of this.crossing(q)) if ((o = at(k - q.p + p))) return o;
    return 0;
  }
  /** Let go of what train tr has claimed ahead. */
  release(tr) { for (const k of tr.res) if (this.res.get(k) === tr.id) this.res.delete(k); tr.res = []; }
  hold(tr, k) { this.res.set(k, tr.id); tr.res.push(k); }

  /**
   * The track ahead of the head: [{ q, at (where it starts, tiles from the head) }], the head's own
   * piece first, as far as `max` tiles and then on until it is over any switch or crossing; end: the
   * distance to a track end (or Infinity).
   */
  ahead(tr, max) {
    let q = tr.path[tr.path.length - 1], at = -tr.d;
    const out = [{ q, at }];
    for (let n = 0; n < 400; n++) {
      at += plen(q);
      const next = nextPiece(this.world, q, tr);
      if (!next) return { pieces: out, end: at };
      if (at > max && !(at > 0 && this.crossing(next).length)) break;
      q = next; out.push({ q, at });
    }
    return { pieces: out, end: Infinity };
  }

  /**
   * Claim the pieces ahead that start before `limit`. had: the keys it had claimed before (it may be
   * unable to stop short of those). Returns null, or what stops it: { at, v: 0, kind ('train' or
   * 'signal'), id (the other train) }.
   */
  take(tr, pieces, limit, had) {
    const w = this.world, sig = w.signals;
    let i = 1, stop = null;
    for (; i < pieces.length && pieces[i].at < limit; i++) {
      const { q, at } = pieces[i], prev = pieces[i - 1].q;
      const red = sig.size && !had.has(this.key(q)) && sig.at(prev) ? sig.taken(q, tr.id) : 0;
      const o = red || this.owner(q, tr.id);
      if (o) { stop = { at, v: 0, kind: red ? 'signal' : 'train', id: o }; break; }
    }
    if (stop) {                                            // not halfway over a switch or crossing
      while (i > 1 && this.crossing(pieces[i - 1].q).length && !had.has(this.key(pieces[i - 1].q))) i--;
      stop.at = Math.max(0, pieces[i].at - (stop.kind === 'signal' ? AT_SIGNAL : GAP));
    }
    for (let j = 1; j < i; j++) { this.hold(tr, this.key(pieces[j].q)); w.trains.setFor(tr, pieces[j - 1].q, pieces[j].q); }
    return stop;
  }

  /** After loading: the claims of every train. */
  restore() { this.res.clear(); for (const tr of this.world.trains.list.values()) for (const k of tr.res) this.res.set(k, tr.id); }
}

