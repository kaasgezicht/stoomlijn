// Signals and blocks (PLAN §5.2, §27.2). A signal stands where one piece of plain track runs into
// the next, for trains leaving the first piece that way: { x, y, p, s (the side they leave through),
// kind }. Signals cut the track into blocks, for both directions; pieces that cross or split belong
// to one block. Kinds: 'block' is passed only when no other train is in the block behind it; 'path'
// when the train can claim its own way as far as the next signal (or its stop), so trains whose ways
// don't touch pass each other in one block; 'oneway' is a path signal that nothing passes from behind.
// The others are not seen from behind (the train goes by sight). sim/rail/claims.js applies them.
import { PIECES, otherSide } from './bits.js';
import { nextPiece, held } from '../rail/path.js';
import { STOCK } from '../data.js';

export const SIGNALS = ['block', 'path', 'oneway'];

export class Signals {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.list = new Map();                   // end key -> signal
    this.version = 0; this.blocks = null; this.made = '';
    this.use = null; this.useAt = ''; this.red = new Map();
    world.track.onChange(tiles => { if (tiles && this.list.size) this.check(); });
  }
  get size() { return this.list.size; }
  /** Key of the end where piece (x, y, p) is left through side s. */
  end(x, y, p, s) { return ((y * this.world.map.w + x) * 12 + p) * 2 + (PIECES[p].sides[1] === s ? 1 : 0); }
  /** The signal a train meets when it leaves path piece q ({ x, y, p, s: the side it came in by }), or undefined. */
  at(q) { return this.list.get(this.end(q.x, q.y, q.p, otherSide(q.p, q.s))); }

  /** Does a one-way signal keep trains from running onto path piece q (they would pass it from behind)? */
  barred(q) { return this.list.get(this.end(q.x, q.y, q.p, q.s))?.kind === 'oneway'; }

  /** The keys of the signal met on leaving path piece q, and of the one passed from behind on running onto it. */
  frontOf(q) { return this.end(q.x, q.y, q.p, otherSide(q.p, q.s)); }
  backOf(q) { return this.end(q.x, q.y, q.p, q.s); }
  /** The train that keeps tr from passing the signal it meets on leaving q (its id), or 0; for a train that already stands past it: from its way on to the next signal. */
  holds(tr, q, kind = this.at(q)?.kind) {
    let n = nextPiece(this.world, q, tr); if (!n) return 0; if (kind === 'block') return this.taken(n, tr.id);
    for (let i = 0; i < 4000 && n; i++) { const o = this.world.claims.owner(n, tr.id); if (o) return o; if (this.at(n) || this.barred(n)) return 0; n = nextPiece(this.world, n, tr); if (n && tr.path.includes(n)) return 0; }
    return 0;
  }

  /** Why no signal can stand there, or null. */
  whyNot(x, y, p, s) {
    if (!(this.world.track.bitsAt(x, y) & (1 << p)) || !PIECES[p].sides.includes(s)) return 'noTrack';
    if (PIECES[p].layer) return 'span';
    const pt = this.world.graph.point(x, y, s, p);
    if (pt.ends.length < 2) return 'end';
    if (pt.ends.length > 2 || !pt.pass) return 'switch';
    return null;
  }
  /** Put a signal there (or change its kind). Returns null, or why not. */
  add(x, y, p, s, kind = 'block') {
    const why = SIGNALS.includes(kind) ? this.whyNot(x, y, p, s) : 'kind';
    if (why) return why;
    this.list.set(this.end(x, y, p, s), { x, y, p, s, kind }); this.changed();
    return null;
  }
  remove(x, y, p, s) { if (!this.list.delete(this.end(x, y, p, s))) return false; this.changed(); return true; }
  get(x, y, p, s) { return this.list.get(this.end(x, y, p, s)); }
  /** Routes and blocks are worked out again. */
  changed() { this.version++; this.world.graph.version++; }
  /** Track changed: signals without plain track at their spot go. */
  check() { for (const [k, g] of this.list) if (this.whyNot(g.x, g.y, g.p, g.s)) { this.list.delete(k); this.changed(); } }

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
  /**
   * Block -> the trains that may be in it (Set). Made once per step of the trains, kept up by
   * claims.js hold(); and between steps once, for what the signals show. red: piece a train stands on
   * at a red signal -> the train it waits for.
   */
  users() {
    const T = this.world.trains, now = T.stepping ? 'step' : `${this.world.tick},${T.next},${T.list.size},${this.world.graph.version}`;
    if (this.use && this.useAt === now) return this.use;
    this.use = new Map(); this.useAt = now; this.red = new Map();
    for (const tr of T.list.values()) {
      for (const q of tr.path.slice(held(tr))) this.uses(tr, this.world.claims.key(q));
      for (const k of tr.res) this.uses(tr, k);
      if (tr.atRed && tr.behind) this.red.set(this.world.claims.key(tr.path[tr.path.length - 1]), tr.behind);
    }
    return this.use;
  }
  uses(tr, k) { const b = this.parts().get(k), u = this.use.get(b); if (u) u.add(tr); else this.use.set(b, new Set([tr])); }
  /** Another train than `id` in the block of piece q (its id), or 0. Not a repair engine that stands aside and waves it by (orders.js: any 5; PLAN §132.1); and for a repair engine that gets out of the way none that stands still: it goes past them by sight, on track nobody has. */
  taken(q, id) {
    const b = this.parts(), c = this.world.claims, block = b.get(c.key(q));
    const me = this.world.trains.list.get(id), by = !!me && !!me.any && me.any !== 5 && !!STOCK.locos[me.loco].works;
    for (const tr of this.users().get(block) || []) if (tr.id !== id && !((tr.any === 5 || by) && tr.v === 0) && (tr.path.slice(held(tr)).some(a => b.get(c.key(a)) === block) || tr.res.some(k => b.get(k) === block))) return tr.id;
    return 0;
  }

  /** The other end at a signal's point: the piece behind it, as a train enters it ({ x, y, p, s }), or null. */
  beyond(g) { const pt = this.world.graph.point(g.x, g.y, g.s, g.p); return pt.ends.find(e => e.x !== g.x || e.y !== g.y || e.p !== g.p) || null; }
  /**
   * Is there a way free from signal g to the next signal, a platform or the end of the line, for a train that would come now? Ways
   * through one block may differ: one that is free is enough. Kept until something moves.
   */
  free(g, q) {
    const c = this.world.claims, st = this.world.stations; this.users();
    if (this.freeAt !== this.useAt) { this.freeAt = this.useAt; this.ways = new Map(); }
    const key = this.end(g.x, g.y, g.p, g.s), had = this.ways.get(key); if (had !== undefined) return had;
    let ok = !this.taken(q, 0); const todo = ok ? [] : [q], seen = new Set();
    while (todo.length && !ok) {
      const n = todo.pop(), k = this.backOf(n); if (seen.has(k)) continue; seen.add(k);
      if (this.barred(n) || c.owner(n, 0)) continue;
      const pt = this.world.graph.point(n.x, n.y, otherSide(n.p, n.s), n.p), i = pt.ends.findIndex(e => e.x === n.x && e.y === n.y && e.p === n.p), on = (pt.partners[i] || []).map(j => pt.ends[j]);
      ok = !!this.at(n) || !on.length || (!!st.stationAt(n.x, n.y) && on.some(e => !st.stationAt(e.x, e.y)));
      for (const e of on) todo.push({ x: e.x, y: e.y, p: e.p, s: e.s });
    }
    this.ways.set(key, ok); return ok;
  }
  /**
   * What a signal shows: { go, id, wait }. wait: a path signal that would clear for a train, if one came (yellow). go: a train has cleared it and is about to pass, or (block) the
   * block behind it is empty; id: the train that has the block, or that keeps a waiting train from
   * going (path), or 0.
   */
  shows(g) {
    const q = this.beyond(g); if (!q) return { go: false, id: 0 };
    const c = this.world.claims, k = c.key(q), r = c.res.get(k), list = this.world.trains.list;
    if (r !== undefined && !this.world.trains.occ.has(k)) { const near = list.get(r), i = near.res.indexOf(k); if (i === 0 || near.res[i - 1] === c.key(g) || near.path.some(a => c.key(a) === c.key(g))) return { go: true, id: 0 }; }
    if (g.kind === 'block') { const id = this.taken(q, 0); return { go: !id, id }; }
    this.users(); const id = this.red.get(c.key(g)) || 0; return { go: false, id, wait: !id && this.free(g, q) };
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
