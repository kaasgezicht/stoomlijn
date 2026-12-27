// The second train's lesson (PLAN §105): with two trains on one single line it shows, step by step, a passing loop, a signal on each of
// its tracks, and what the lamps say while the trains use them. Like the guided start (guide.js) it follows from the world itself: the
// player may do things in another order or elsewhere. It starts by itself, once a game, when the second train is there and the line
// between two stations has nowhere to pass. It builds nothing. Saved: whether it is on, over, and which signals have been passed.
import { networks } from './guide.js';
import { singleLines, turning } from './rail/lockrisk.js';
import { anchorAt, planTemplate } from './build/templates.js';
import { isYard } from './rail/yardplan.js';
import { STOCK } from './data.js';
import { SIDE_FOR } from './build/pieces.js';
import { otherSide, headingOut } from './track/bits.js';

/** The trains with a route to run: a repair engine is out now and then only, and needs no lesson. */
const running = w => [...w.trains.list.values()].filter(t => !STOCK.locos[t.loco].works);

export const LESSON_STEPS = ['loop', 'signals', 'run'];
const EVERY = 10, SHORT = ['money', 'wood', 'iron'], TRIES = 60, CLEAR = 3;      // steps between looks; pieces between a signal and the switch

export class Lesson {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.on = this.over = false; this.used = []; this.seen = null; this.looked = ''; }

  stop() { this.on = false; this.over = true; }
  step() {
    const w = this.world; if (this.over || w.tick % EVERY || !w.stages.has('signals')) return;
    if (this.on) return this.watch();
    const key = `${w.graph.version},${w.stations.version},${w.trains.list.size}`; if (running(w).length !== 2 || this.looked === key) return;
    this.looked = key; const n = this.net(); if (n && !this.wide(n) && this.place(n)) this.on = true;
  }
  /** Which of the loop's signals a train has gone past. */
  watch() {
    const s = this.state(); if (s?.step !== 'run') return;
    for (const g of s.signals) { const k = this.world.signals.end(g.x, g.y, g.p, g.s); if (!this.used.includes(k) && [...this.world.trains.list.values()].some(t => t.path.some((q, i) => i && this.world.signals.frontOf(t.path[i - 1]) === k))) { this.used.push(k); this.seen = null; } }
  }

  /** The tiles of the track that two trains share, with two passenger stations on it, or null. */
  net() {
    const w = this.world, W = w.map.w, ts = running(w), st = [...w.stations.list.values()].filter(s => !isYard(s.cls));
    return networks(w).find(n => ts.filter(t => n.has(t.path.at(-1).y * W + t.path.at(-1).x)).length > 1 && st.filter(s => n.has(s.y * W + s.x)).length > 1) || null;
  }
  /** Is there track side by side anywhere on it, to pass on? A loop to turn round in is not. */
  wide(n) {
    const g = this.world.graph, { part, tracks } = singleLines(g), W = this.world.map.w;
    return [...part].some(([id, p]) => tracks.get(p) > 1 && !turning(g, p) && g.nodes.get(id).ends.some(e => n.has(e.y * W + e.x)));
  }

  /** What to do now: { step (LESSON_STEPS or 'end'), at: a loop's place or null, signals: those still wanted (step signals) or the loop's two (run) }, or null. */
  state() {
    const w = this.world, key = `${w.graph.version},${w.stations.version},${w.trains.list.size},${this.used.length}`;
    if (this.seen?.key !== key) { const n = this.net(); this.seen = { key, s: n && this.look(n) }; }
    return this.seen.s;
  }
  look(n) {
    const all = this.pairs(n).map(p => this.signalled(p)), done = all.find(s => !s.want.length);
    if (done) return { step: done.signals.every(g => this.used.includes(this.world.signals.end(g.x, g.y, g.p, g.s))) ? 'end' : 'run', at: null, signals: done.signals };
    if (all.length) return { step: 'signals', at: null, signals: all[0].want };
    return { step: 'loop', at: this.place(n), signals: [] };
  }

  /** Two tracks between the same two switches, long enough for a train: [[edge, edge]], the longest first. */
  pairs(n) {
    const by = new Map(), W = this.world.map.w, longest = Math.max(...[...this.world.trains.list.values()].map(t => t.len));
    for (const e of this.world.graph.edges.values()) if (e.a !== e.b && e.len > longest && e.pieces.length > 2 * CLEAR + 2 && n.has(e.pieces[0][1] * W + e.pieces[0][0])) { const k = `${Math.min(e.a, e.b)},${Math.max(e.a, e.b)}`; by.set(k, [...(by.get(k) || []), e]); }
    const { part } = singleLines(this.world.graph); return [...by.values()].filter(l => l.length === 2 && !turning(this.world.graph, part.get(l[0].a))).sort((p, q) => q[0].len + q[1].len - p[0].len - p[1].len);
  }
  /** The signals of such a pair, one way on each track: { signals: the two, want: those not there yet }. Trains keep left, unless a signal already says otherwise. */
  signalled(pair) {
    const w = this.world, from = pair[0].a, mid = e => e.pieces[e.pieces.length >> 1], runs = pair.map(e => (e.a === from ? 1 : 0));      // 1: its pieces are listed from the first switch on
    const [p, q] = pair.map(mid), first = pair[0].pieces[0], last = pair[0].pieces.at(-1), left = (p[0] - q[0]) * (last[1] - first[1]) - (p[1] - q[1]) * (last[0] - first[0]) > 0 ? 0 : 1;
    const have = (e, on) => { for (const g of w.signals.list.values()) { const k = e.pieces.findIndex(a => a[0] === g.x && a[1] === g.y && a[2] === g.p); if (k >= 0 && (g.s !== e.pieces[k][3]) === !!on) return g; } return null; };
    const ways = [left, 1 - left].map(out => pair.map((e, i) => { const on = (i === out) === !!runs[i], g = have(e, on); return { g: g || this.exit(e, on), there: !!g }; }));      // track `out` leads away from the first switch, the other one back
    const best = ways.reduce((a, b) => (b.filter(o => o.there).length > a.filter(o => o.there).length ? b : a));
    return { signals: best.map(o => o.g).filter(Boolean), want: best.filter(o => !o.there && o.g).map(o => o.g) };
  }
  /** Where the signal goes at the end of edge e for trains that run along its pieces (on) or against them. */
  exit(e, on) {
    const l = on ? e.pieces : [...e.pieces].reverse();
    for (let i = l.length - 1 - CLEAR; i > l.length / 2; i--) { const [x, y, p, s] = l[i], out = on ? otherSide(p, s) : s; if (!this.world.signals.whyNot(x, y, p, out)) return { x, y, p, s: out }; }
    return null;
  }

  /** Where the Junctions tool can lay a passing loop, as near to the middle between the two stations furthest apart as there is room: { x, y, name, variant, end, size }, or null. */
  place(n) {
    const w = this.world, W = w.map.w, st = [...w.stations.list.values()].filter(s => n.has(s.y * W + s.x)), { single } = singleLines(w.graph); let far = null;
    for (const a of st) for (const b of st) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (!far || d > far.d) far = { d, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    const spots = []; for (const id of single) for (const [x, y, p] of w.graph.edges.get(id).pieces) if (n.has(y * W + x)) spots.push({ x, y, p, d: Math.hypot(x - far.x, y - far.y) });
    spots.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x); let tries = 0;
    for (const { x, y, p } of spots) {
      const a = anchorAt(w.track, x, y); if (!a || !this.straight(a, p)) continue; if (++tries > TRIES) break;
      for (const variant of [0, 2]) {
        const t = planTemplate(w.track, a, 'loop', !!variant); if (t.error || t.pieces.some(q => w.stations.stationAt(q.x, q.y))) continue;
        const c = w.builder.check(t.pieces, t.spans); if (!c.houses?.length && c.reasons.every(r => r.code === 'train' || SHORT.includes(r.code))) return { x, y, name: 'loop', variant, end: null, size: 'medium' };
      }
    }
    return null;
  }
  /** Does the line already run straight on under the whole layout, from its anchor on piece p? */
  straight(a, p) {
    const g = this.world.graph, at = g.at.get(g.pieceKey(a.x, a.y, p)); if (!at) return false;
    const l = at.e.pieces, on = l[at.k][3] === (a.side ?? SIDE_FOR[a.h]), out = ([, , q, s]) => headingOut(q, on ? otherSide(q, s) : s);
    for (let i = 0; i < (a.h % 2 ? 24 : 13); i++) { const q = l[at.k + (on ? i : -i)]; if (!q || out(q) !== a.h) return false; }
    return true;
  }

  export() { return { on: this.on, over: this.over, used: [...this.used] }; }
  import(o) {
    if (!o || typeof o.on !== 'boolean' || typeof o.over !== 'boolean' || !Array.isArray(o.used) || !o.used.every(Number.isInteger)) throw new Error('its lesson is damaged');
    this.on = o.on; this.over = o.over; this.used = [...o.used];
  }
}
