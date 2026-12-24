// Claims (PLAN §27.1): the rule that keeps trains apart. A train only runs over track it has claimed,
// piece by piece as far ahead as it needs to stop (and a bit), and a piece can be claimed only while
// no other train stands on it or has claimed it, or a piece it crosses or splits from (the same
// tile). Over a switch or a crossing it claims all the way across or waits before it. A signal is
// passed only when no other train is in the block behind it, a path signal when its own way to the
// next signal is free (track/signals.js). A standing train
// claims nothing but the track under it. A driver may pass one signal at red (driving.js: tr.drive.pass, its key): then it counts as
// not there, and the train claims piece by piece like on track without signals. Per train: res (claimed piece keys, saved).
import { PIECES, LAYER } from '../track/bits.js';
import { nextPiece, plen } from './path.js';

const GAP = 0.3, AT_SIGNAL = 0.1;                          // tiles kept to another train's track, and to a red signal
/** For each piece the others in its tile that it touches (two opposite corner pieces don't). */
const CROSS = PIECES.map((a, p) => PIECES.map((_, o) => o).filter(o => o !== p && PIECES[o].layer === a.layer
  && (p % LAYER < 2 || o % LAYER < 2 || PIECES[o].sides.some(s => a.sides.includes(s)))));

const NONE = new Set();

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
  release(tr) { this.was = { id: tr.id, res: tr.res }; for (const k of tr.res) if (this.res.get(k) === tr.id) this.res.delete(k); tr.res = []; }
  /** The ways over switches in what a train under way has claimed (or had, a moment ago in this step): Map facing end -> the end it takes. */
  kept(tr) {
    const res = tr.res.length || this.was?.id !== tr.id ? tr.res : this.was.res, w = this.world.map.w, end = k => { const t = Math.floor(k / 12); return `${t % w},${Math.floor(t / w)},${k % 12}`; }, out = new Map();
    let last = this.key(tr.path[tr.path.length - 1]); for (const k of res) { out.set(end(last), end(k)); last = k; }
    return out;
  }
  hold(tr, k) { this.res.set(k, tr.id); tr.res.push(k); const s = this.world.signals; if (s.use && this.world.trains.stepping) s.uses(tr, k); }

  /** Will the train's own tail still be on piece q (or one it crosses) when its head gets there, `at` tiles on? Then the loop is too short for it, and this is the end of its way. */
  tail(tr, q, at) {
    if (this.world.trains.occ.get(this.key(q)) !== tr.id && !this.crossing(q).some(p => this.world.trains.occ.get(this.key(q) - q.p + p) === tr.id)) return false;
    const hits = a => a.x === q.x && a.y === q.y && (a.p === q.p || CROSS[q.p].includes(a.p));
    let back = tr.d;                                       // from the head back to where piece i ends
    for (let i = tr.path.length - 2; i >= 0 && back + at < tr.len; i--) { if (hits(tr.path[i])) return true; back += plen(tr.path[i]); }
    return false;
  }

  /** Does tr stand at a station with a path signal for its way under it (it is longer than the platform)? Then it needs the way that signal guards before it leaves. */
  astride(tr) {
    const sig = this.world.signals; if (!sig.size || tr.v > 0 || !tr.station || tr.drive?.sight) return false;
    let back = tr.d;                                       // from the head to where piece i + 1 starts
    for (let i = tr.path.length - 2; i >= 0 && back < tr.len - 0.05; i--) { const g = sig.at(tr.path[i]); if (g) return g.kind !== 'block'; back += plen(tr.path[i]); }
    return false;
  }

  /**
   * The track ahead of the head: [{ q, at (where it starts, tiles from the head) }], the head's own
   * piece first, as far as `max` tiles, then on until it is over any switch or crossing, and past a
   * path signal it hasn't cleared yet (had: claimed keys) to the next signal; end: the distance to a
   * track end or a one-way signal seen from behind (or Infinity); back: it is such a signal.
   */
  ahead(tr, max, had = NONE) {
    const sig = this.world.signals, pass = tr.drive?.pass;
    let q = tr.path[tr.path.length - 1], at = -tr.d, way = this.astride(tr);
    const out = [{ q, at }];
    for (let n = 0; n < 4000; n++) {
      at += plen(q);
      const next = nextPiece(this.world, q, tr);
      const back = !!next && sig.size > 0 && sig.barred(next) && sig.backOf(next) !== pass;
      if (!next || back || this.tail(tr, next, at)) return { pieces: out, end: at, back };
      const g = sig.size && sig.frontOf(q) !== pass ? sig.at(q) : null;
      if (g) { if (at > max) break; way = g.kind !== 'block' && !had.has(this.key(next)); }
      else if (at > max && !way && !(at > 0 && this.crossing(next).length)) break;
      q = next; out.push({ q, at });
    }
    return { pieces: out, end: Infinity };
  }

  /**
   * Claim the pieces ahead that start before `limit`. was: the keys it had claimed before, in order
   * (it may be unable to stop short of those). Past a path signal it claims everything up to the next
   * signal, or nothing. Returns null, or what stops it: { at, v: 0, kind ('train' or 'signal'), id
   * (the other train) }.
   */
  take(tr, pieces, limit, was, had = new Set(was)) {
    const w = this.world, sig = w.signals;
    const held = this.astride(tr);
    let i = 1, stop = null, gate = held ? 1 : 0;                      // gate: the first piece past a path signal not cleared yet
    for (; i < pieces.length && pieces[i].at < limit; i++) {
      const { q, at } = pieces[i], fresh = !had.has(this.key(q)), g = sig.size && sig.frontOf(pieces[i - 1].q) !== tr.drive?.pass ? sig.at(pieces[i - 1].q) : null;
      if (g) gate = g.kind !== 'block' && fresh ? i : 0;
      const red = g && fresh && g.kind === 'block' ? sig.taken(q, tr.id) : 0, o = red || this.owner(q, tr.id);
      if (!o) continue;
      const here = held && gate === 1; if (gate) i = gate;
      stop = { at, v: 0, kind: red || gate ? 'signal' : 'train', id: o, here }; break;
    }
    if (stop) {                                            // not halfway over a switch or crossing
      if (!gate) while (i > 1 && this.crossing(pieces[i - 1].q).length && !had.has(this.key(pieces[i - 1].q))) i--;
      stop.at = stop.here ? 0 : Math.max(0, pieces[i].at - (stop.kind === 'signal' ? AT_SIGNAL : GAP));
    }
    for (let j = 1; j < i; j++) { this.hold(tr, this.key(pieces[j].q)); w.trains.setFor(tr, pieces[j - 1].q, pieces[j].q); }
    if (!stop && i === pieces.length) {                    // the rest of a way it has cleared stays its own
      const k = was.lastIndexOf(this.key(pieces[i - 1].q));
      if (k >= 0) for (const r of was.slice(k + 1)) if (!this.res.has(r)) this.hold(tr, r);
    }
    return stop;
  }

  /** After loading: the claims of every train. */
  restore() { this.res.clear(); for (const tr of this.world.trains.list.values()) for (const k of tr.res) this.res.set(k, tr.id); }
}

