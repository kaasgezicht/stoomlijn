// Switch settings (D2, E1; the base of Trains). A switch is known by its facing end (the piece a
// train comes from when it has a choice); its setting is the end it sends trains into. Ends are
// keyed by tile and piece, so the setting does not depend on which side of the point the graph lists
// first. A train's route sets a switch once it has claimed the track (claims.js); by hand it can be
// set while no train stands on it or has claimed it.
import { PIECES, otherSide } from '../track/bits.js';
import { wallsOf } from './wayfind.js';
import { freeWay } from './passing.js';

export class Switches {
  constructor() { this.switches = new Map(); }     // facing end -> chosen end (endKey)

  static endKey(e) { return `${e.x},${e.y},${e.p}`; }
  /** The ways on from end i of point pt, in a fixed order. */
  branches(pt, i) { return pt.partners[i].map(j => pt.ends[j]).sort((a, b) => (Switches.endKey(a) < Switches.endKey(b) ? -1 : 1)); }
  /** Index of the set way among branches(pt, i); a way that a one-way signal closes further on is passed over: the switch sets itself. */
  setIndex(pt, i) {
    const k = this.switches.get(Switches.endKey(pt.ends[i])), bs = this.branches(pt, i), set = Math.max(0, bs.findIndex(e => Switches.endKey(e) === k));
    if (bs.length < 2 || !this.world.signals.size || !this.shut(bs[set])) return set;
    const open = bs.findIndex(e => !this.shut(e)); return open < 0 ? set : open;
  }
  /** Would a train that runs into end e come at a one-way signal from behind before the next switch? */
  shut(e) {
    const at = this.world.graph.at.get(this.key(e.x, e.y, e.p)); if (!at) return false;
    const dir = at.e.pieces[at.k][3] === e.s ? 0 : 1, off = dir === 0 ? at.off : at.e.len - at.off - PIECES[e.p].len;
    return !!wallsOf(this.world).get(at.e.id)?.some(([d, o]) => d === dir && o >= off - 1e-6);
  }
  /** The end a train leaving through end i of point pt runs into (null at a track end). */
  way(pt, i) { const bs = this.branches(pt, i); return bs.length ? bs[bs.length > 1 ? this.setIndex(pt, i) : 0] : null; }
  /** The same for train tr: without a route it goes round a loop rather than to an empty end of the line (facing.js), and takes a free track beside one on which another train comes towards it (passing.js). */
  wayOf(tr, pt, i) {
    const set = this.way(pt, i); if (!tr || pt.partners[i].length < 2 || tr.drive || this.world.orders.routed(tr)) return set;
    const to = this.world.facing.instead(tr, pt, i, set) || set; return freeWay(this.world, tr, pt, i, to) || to;
  }
  /** Set switch (node, facing end i) to its next way. Refused while a train stands on it or is coming over it. */
  flip(node, i) {
    if (node.ends.some(e => this.world.claims.owner(e, 0))) return false;
    const bs = this.branches(node, i), k = (this.setIndex(node, i) + 1) % bs.length;
    if (k) this.switches.set(Switches.endKey(node.ends[i]), Switches.endKey(bs[k])); else this.switches.delete(Switches.endKey(node.ends[i]));
    this.world.driving.flipped(Switches.endKey(node.ends[i])); return true;
  }
  /** Every switch on the map (or only at the nodes for which seen(node) is true): [{ node, i (facing end), n, k (set way), to (that end) }]. */
  switchList(seen = null) {
    const out = [];
    for (const node of this.world.graph.nodes.values()) {
      if ((node.kind !== 'switch' && node.kind !== 'junction') || (seen && !seen(node))) continue;
      node.partners.forEach((ps, i) => { if (ps.length > 1) { const k = this.setIndex(node, i); out.push({ node, i, n: ps.length, k, to: this.branches(node, i)[k] }); } });
    }
    return out;
  }
  /** A train has claimed n, coming from q: set the switch between them its way, if it chose that way itself. */
  setFor(tr, q, n) {
    const k = Switches.endKey(q), to = Switches.endKey(n);
    if (tr.plan?.turns.has(k)) return void this.switches.set(k, to);
    if (tr.drive || this.world.orders.routed(tr)) return;
    const pt = this.world.graph.point(q.x, q.y, otherSide(q.p, q.s), q.p), i = pt.partners.length > 2 ? pt.ends.findIndex(e => Switches.endKey(e) === k) : -1;
    if (i >= 0 && pt.partners[i].length > 1 && Switches.endKey(this.way(pt, i)) !== to) this.switches.set(k, to);
  }
}
