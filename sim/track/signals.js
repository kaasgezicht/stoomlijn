// Signals and blocks (PLAN §5.2, §27.2). A signal stands where one piece of plain track runs into
// the next, for trains leaving the first piece that way: { x, y, p, s (the side they leave through),
// kind }. Signals cut the track into blocks, for both directions; pieces that cross or split belong
// to one block. A train passes a 'block' signal only when no other train is in the block behind it;
// from behind it takes no notice of it (it goes by sight).
import { PIECES, otherSide } from './bits.js';

export const SIGNALS = ['block'];

export class Signals {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.list = new Map();                   // end key -> signal
    this.version = 0; this.blocks = null; this.made = '';
    world.track.onChange(tiles => { if (tiles && this.list.size) this.check(); });
  }
  get size() { return this.list.size; }
  /** Key of the end where piece (x, y, p) is left through side s. */
  end(x, y, p, s) { return ((y * this.world.map.w + x) * 12 + p) * 2 + (PIECES[p].sides[1] === s ? 1 : 0); }
  /** The signal a train meets when it leaves path piece q ({ x, y, p, s: the side it came in by }), or undefined. */
  at(q) { return this.list.get(this.end(q.x, q.y, q.p, otherSide(q.p, q.s))); }

  /** Why no signal can stand there, or null. */
  whyNot(x, y, p, s) {
    if (!(this.world.track.bitsAt(x, y) & (1 << p)) || !PIECES[p].sides.includes(s)) return 'noTrack';
    const pt = this.world.graph.point(x, y, s, p);
    if (pt.ends.length < 2) return 'end';
    if (pt.ends.length > 2 || !pt.pass) return 'switch';
    return null;
  }
  /** Put a signal there (or change its kind). Returns null, or why not. */
  add(x, y, p, s, kind = 'block') {
    const why = SIGNALS.includes(kind) ? this.whyNot(x, y, p, s) : 'kind';
    if (why) return why;
    this.list.set(this.end(x, y, p, s), { x, y, p, s, kind }); this.version++;
    return null;
  }
  remove(x, y, p, s) { if (!this.list.delete(this.end(x, y, p, s))) return false; this.version++; return true; }
  /** Track changed: signals without plain track at their spot go. */
  check() { for (const [k, g] of this.list) if (this.whyNot(g.x, g.y, g.p, g.s)) { this.list.delete(k); this.version++; } }

  // ---- blocks ----
  /** Piece key -> the number of its block (worked out again after a change). */
  parts() {
    const g = this.world.graph, made = `${g.version},${this.version}`;
    if (this.made === made) return this.blocks;
    const up = new Map(), find = k => { let r = k; while (up.get(r) !== r) r = up.get(r); while (up.get(k) !== r) { const n = up.get(k); up.set(k, r); k = n; } return r; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) up.set(Math.max(a, b), Math.min(a, b)); };
    for (const k of g.pieceEdge.keys()) up.set(k, k);
    const cut = (x, y, p, s) => this.list.has(this.end(x, y, p, s));
    for (const e of g.edges.values()) for (let i = 1; i < e.pieces.length; i++) {
      const [ax, ay, ap, as] = e.pieces[i - 1], [bx, by, bp, bs] = e.pieces[i];
      if (!cut(ax, ay, ap, otherSide(ap, as)) && !cut(bx, by, bp, bs)) join(g.pieceKey(ax, ay, ap), g.pieceKey(bx, by, bp));
    }
    for (const n of g.nodes.values()) if (!n.ends.some(q => cut(q.x, q.y, q.p, q.s))) for (const q of n.ends) join(g.pieceKey(n.ends[0].x, n.ends[0].y, n.ends[0].p), g.pieceKey(q.x, q.y, q.p));
    const claims = this.world.claims, W = this.world.map.w;
    for (const k of g.pieceEdge.keys()) { const p = k % 12, t = (k - p) / 12; for (const o of claims.crossing({ x: t % W, y: (t - t % W) / W, p })) join(k, k - p + o); }
    this.blocks = new Map(); for (const k of up.keys()) this.blocks.set(k, find(k));
    this.made = made;
    return this.blocks;
  }
  /** Another train than `id` in the block of piece q (its id), or 0. */
  taken(q, id) {
    const b = this.parts(), c = this.world.claims, block = b.get(c.key(q));
    for (const tr of this.world.trains.list.values()) if (tr.id !== id && (tr.path.some(a => b.get(c.key(a)) === block) || tr.res.some(k => b.get(k) === block))) return tr.id;
    return 0;
  }

  /** Signals on these pieces ([{ x, y, p }]) and their neighbours, to put back when lifting them is undone. */
  note() { return [...this.list.values()]; }
  restore(list) { for (const g of list) this.add(g.x, g.y, g.p, g.s, g.kind); }

  export() { return [...this.list.values()].map(g => [g.x, g.y, g.p, g.s, g.kind]); }
  import(list) {
    if (!Array.isArray(list)) throw new Error('its signals are damaged');
    for (const [x, y, p, s, kind] of list) if (![x, y, p, s].every(Number.isInteger) || !PIECES[p] || this.add(x, y, p, s, kind)) throw new Error('its signals are damaged');
  }
}
