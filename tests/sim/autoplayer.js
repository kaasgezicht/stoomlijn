// The automatic player for balance tests (PLAN §22.6): it plays a generated world through the same
// calls as the tools and panels. It joins two villages with the Route tool, builds a station at each
// and a depot, buys a train and gives it a route; once track is worn it buys a repair engine, with a depot of its own at the line's other end; every month it pays back the
// loan, buys iron or wood when short, sends worn track to be mended, and with cash to spare builds
// the next line; `wood()` joins a sawmill to a wood workshop, `works()` a coal and an iron mine to a factory, one at each end of its track. `grow`: once a line pays, both its stations get a second track, joined to the line by
// itself, and it a second train (used: the platforms trains stopped at, by station). `cheap`: the shortest line, without a repair engine. Deterministic.
import { headOnGround, planPieces } from '../../sim/build/pieces.js';
import { chainTo } from '../../sim/build/signalplan.js';
import { routeSteps } from '../../sim/build/routesteps.js';
import { PIECES } from '../../sim/track/bits.js';
import { FLAG } from '../../sim/map.js';
import { catchment } from '../../sim/rail/stationnames.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH, TICKS_PER_YEAR } from '../../sim/clock.js';
import { World } from '../../sim/world.js';
import { KINDS, runningOf } from '../../sim/money.js';
import assert from 'node:assert/strict';
import { hasCrane } from '../../sim/rail/repair.js';
import { MONEY, STOCK } from '../../sim/data.js';

const SMALL = [9, 4, 4], ROOM = [20, 8, 7];     // a terminus: straight track, platform, the tile it is put at; ROOM: with space for more tracks
export const TRAIN = ['tank', ['coach', 'coach']];

export class AutoPlayer {
  constructor(world, { near = 50, far = 170, lines = 1, reserve = 15000, cheap = false, grow = false } = {}) {
    Object.assign(this, { w: world, near, far, max: lines, reserve, cheap, grow, used: new Map(), size: grow ? ROOM : SMALL, lines: [], tried: new Set(), log: [] });
  }

  /** Pairs of villages it may join, the ones nearest to `near`..`far` apart, big ones first. */
  pairs() {
    const vs = this.w.map.sites.villages, used = new Set(this.lines.flatMap(l => l.villages)), out = [];
    for (const a of vs) for (const b of vs) {
      const d = Math.hypot(a.cx - b.cx, a.cy - b.cy), key = `${a.id}-${b.id}`;
      if (a.id < b.id && d >= this.near && d <= this.far && !used.has(a.id) && !used.has(b.id) && !this.tried.has(key)) out.push({ a, b, d, key });
    }
    return out.sort((p, q) => (this.cheap ? p.d - q.d : 0) || (q.a.built + q.b.built) - (p.a.built + p.b.built) || p.d - q.d);
  }
  /** Places beside village v for a straight terminus whose open end looks towards `to`: flattest first. */
  spots(v, to) {
    const LONG = this.size[0], m = this.w.map, out = [], sx = to.cx > v.cx ? 1 : -1, sy = to.cy > v.cy ? 1 : -1;
    for (const h of [sx > 0 ? 0 : 4, sy > 0 ? 2 : 6]) for (const side of [-1, 1]) for (let off = 1; off <= 2; off++) for (let sh = -4; sh <= 4; sh += 2) {
      const ax = h % 4 === 0, dir = h === 0 || h === 2 ? 1 : -1;
      const c0 = (ax ? v.cx : v.cy) + sh - dir * Math.floor(LONG / 2), row = ax ? (side < 0 ? v.y - off : v.y + v.h - 1 + off) : (side < 0 ? v.x - off : v.x + v.w - 1 + off);
      let lo = 99, hi = 0, ok = true;
      for (let k = 0; k < LONG + 3 && ok; k++) {
        const x = ax ? c0 + dir * k : row, y = ax ? row : c0 + dir * k;
        if (!m.inside(x, y) || m.flagsAt(x, y) & (FLAG.water | FLAG.built | FLAG.site) || this.w.track.bitsAt(x, y)) { ok = false; break; }
        const c = m.corner(x, y); lo = Math.min(lo, c); hi = Math.max(hi, c);
      }
      if (ok) out.push({ x: ax ? c0 : row, y: ax ? row : c0, h, dir, ax, rough: hi - lo });
    }
    return out.sort((p, q) => p.rough - q.rough || Math.abs(p.x - v.cx) + Math.abs(p.y - v.cy) - Math.abs(q.x - v.cx) - Math.abs(q.y - v.cy)).slice(0, 3);
  }
  /** Buy what a bill lacks on the market, on the loan if need be. */
  stock(bill) { for (const k in bill) while (this.w.stores.have[k] < bill[k]) if (this.w.stores.buy(k, 10) && !this.w.money.borrow()) return false; return true; }
  borrowFor(sum) { while (this.w.money.cash < sum && this.w.money.borrow()); return this.w.money.cash >= sum; }
  build(p) {
    const w = this.w; if (p.pieces.some(q => w.trains.occupied(q.x, q.y))) { this.busy = true; return { why: 'busy' }; }             // a crossing under a train: it couldn't be undone
    let c = w.builder.check(p.pieces, p.spans);
    this.borrowFor(c.cost.total); this.stock(c.bill); c = w.builder.build(p.pieces, p.spans);
    return c.status === 'red' ? { why: c.reasons.map(r => r.code).join() || 'red' } : { cost: c.cost.total };
  }
  /** Take back everything since undo step n. */
  back(n) { while (this.w.builder.undoList.length > n) { const was = this.w.builder.undoList.length, why = this.w.builder.undo(); if (this.w.builder.undoList.length === was) throw new Error(`cannot undo: ${why}`); } return null; }

  /** A line between two villages with a train on it, or null (nothing left behind). */
  join({ a, b }) {
    const w = this.w, u = w.builder.undoList.length, ends = [];
    for (const [v, to] of [[a, b], [b, a]]) {
      let done = null;
      for (const s of this.spots(v, to)) {
        const p = planPieces(w.track, headOnGround(w.map, s.x, s.y, s.h), [Array(this.size[0]).fill('S')]);
        if (!p.error && !this.build(p).why) { done = { ...s, head: p.head }; break; }
      }
      if (!done) return this.back(u);
      ends.push(done);
    }
    const [A, B] = ends, r = routeSteps(w.track, A.head, { x: B.head.x, y: B.head.y, track: true });
    if (r.error || !r.joined) return this.back(u);
    const p = planPieces(w.track, r.head, r.steps);
    if (p.error || this.build(p).why) return this.back(u);
    const at = (e, k) => (e.ax ? [e.x + e.dir * k, e.y] : [e.x, e.y + e.dir * k]);
    const c = m => m * w.money.costs;
    if (!this.borrowFor(c(20000)) || !this.stock({ wood: c(60), iron: c(80) }) || !this.borrowFor(c(14000))) return this.back(u);
    const st = ends.map(e => w.stations.add(...at(e, this.size[2]), this.size[1], 'station', true)), d = w.stations.addDepot(A.x, A.y), tr = d.id && w.trains.buy(d.id, ...TRAIN);
    if (!tr?.id || st.some(s => s.why)) throw new Error(`line not finished: ${JSON.stringify([st.map(s => s.why), d.why, tr?.why])}`);
    w.orders.set(tr, st.map(s => ({ id: s.id })));
    const line = { villages: [a.id, b.id], stations: st.map(s => s.id), depot: d.id, train: tr.id, back: [B.x, B.y], serves: st.map((s, i) => catchment(w, s).villages.some(v => v.id === [a, b][i].id)) };
    this.lines.push(line);
    return line;
  }
  /** A wood line, once its stage is open: sawmill to workshop with a timber train, or null (nothing left behind). */
  wood() {
    const I = this.w.map.sites.industries, saw = I.find(i => i.type === 'sawmill'), shop = I.find(i => i.type === 'workshop'), l = saw && shop && this.goods(saw, shop, 'wood', ['longTimber', 'longTimber']);
    if (l) Object.assign(l, { wood: true, mill: saw.id, shop: shop.id }); return l || null;
  }
  /** A coal line and an iron line to one factory, the next of the two that isn't there yet; null if locked, or no way is found. */
  works() {
    const I = this.w.map.sites.industries, had = this.lines.find(l => l.works), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (const f of had ? [I.find(i => i.id === had.works)] : I.filter(i => i.type === 'factory')) for (const type of ['coalmine', 'ironmine'].filter(t => t !== had?.mine && !this.w.stages.waits(t))) for (const m of I.filter(i => i.type === type).sort((a, b) => far(a, f) - far(b, f)).slice(0, 2)) {
      const l = this.goods(m, f, 'bulk', ['bigHopper', 'bigHopper'], had); if (!l) continue; if (had) this.guard(l.stations[1]);
      const [a, b] = l.stations.map(i => this.mid(i)), way = chainTo(this.w, a, b.x, b.y), keys = way ? new Set(way.map(q => this.w.trains.key(q.x, q.y, q.p))) : this.keysOf(this.w.trains.list.get(l.train));       // each its own keys; one repair engine for both: they are one, end to end
      return Object.assign(l, { works: f.id, mine: type, keys });
    }
    return null;
  }
  /** The piece in the middle of station id. */
  mid(id) { const s = this.w.stations.list.get(id), k = s.len >> 1; return { x: s.x + (s.axis ? 0 : k), y: s.y + (s.axis ? k : 0), p: s.axis, s: PIECES[s.axis].sides[0] }; }
  /** A signal towards station id right outside both its ends, so that only one train at a time comes in. */
  guard(id) {
    const w = this.w, s = w.stations.list.get(id), n = s.len, at = k => (s.axis ? [s.x, s.y + k] : [s.x + k, s.y]), list = [], mid = this.mid(id);
    for (const k of [-1, n]) { const c = chainTo(w, mid, ...at(k)), q = c?.at(-1); if (q && !w.signals.whyNot(q.x, q.y, q.p, q.s)) list.push({ x: q.x, y: q.y, p: q.p, s: q.s, kind: 'block' }); }
    assert.equal(list.length, 2, 'a signal at both ends'); this.borrowFor(1000); assert.ok(!w.builder.signals(list).why);
  }
  /** A goods line from site saw to site shop with a train (had: the line already there: join its other end, use its station). */
  goods(saw, shop, cls, cars, had = null) {
    const w = this.w, u = w.builder.undoList.length;
    if (/Locked$/.test(w.stations.plan({ x: saw.track[0], y: saw.track[1], len: 0, cls })?.why)) return null;
    const row = (s, to, turn) => {                                                                         // its track row and a few tiles more at both ends, open towards the other (turn: away from it)
      const [x0, y0, x1, y1] = s.track, ax = y0 === y1, d = (Math.sign(ax ? to.x - s.x : to.y - s.y) || 1) * (turn ? -1 : 1), at = Math.min(ax ? x0 : y0, ax ? x1 : y1), n = Math.abs(x1 - x0 + y1 - y0) + 1, i = d > 0 ? at : at + n - 1;
      const [x, y] = ax ? [i, y0] : [x0, i], back = (k => (ax ? [x - d * k, y] : [x, y - d * k])), h = ax ? (d > 0 ? 0 : 4) : d > 0 ? 2 : 6;
      for (const [lead, tail] of [[6, 2], [4, 2], [3, 1], [2, 0]]) { const [bx, by] = back(lead), p = planPieces(w.track, headOnGround(w.map, bx, by, h), [Array(lead + n + tail).fill('S')]); if (!w.track.bitsAt(bx, by) && !p.error && !this.build(p).why) return { x, y, end: [bx, by], head: p.head, tail: h }; }
      return null;
    };
    let A, B, done = false;
    for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      if (had && j) continue; A = row(saw, shop, i); B = A && (had ? had.far : row(shop, saw, j)); const r = B && routeSteps(w.track, A.head, { x: B.head.x, y: B.head.y, track: true }), p = r && !r.error && r.joined && planPieces(w.track, r.head, r.steps);
      if (p && !p.error && !this.build(p).why) { done = true; break; } this.back(u);
    }
    if (!done) return null;
    const c = m => m * w.money.costs; if (!this.borrowFor(c(20000)) || !this.stock({ wood: c(60), iron: c(80) }) || !this.borrowFor(c(14000))) return this.back(u);
    const a = w.stations.add(A.x, A.y, 0, cls, true), b = had ? w.stations.list.get(had.stations[1]) : w.stations.add(B.x, B.y, 0, cls, true), d = w.stations.addDepot(...A.end); this.stock({ iron: c(60) }); this.borrowFor(c(14000));
    const tr = d.id && !a.why && !b.why && w.trains.buy(d.id, 'tank', cars); if (!tr?.id || a.why || b.why) { if (d.id) w.stations.dropDepot(d.id); for (const s of had ? [a] : [a, b]) if (s.id) w.stations.drop(s.id); return this.back(u); }
    w.orders.set(tr, [{ id: a.id, mode: 'full' }, { id: b.id }]); const line = { villages: [], stations: [a.id, b.id], depot: d.id, train: tr.id, back: B.end, had, far: { head: { x: B.end?.[0], y: B.end?.[1] } } }; this.lines.push(line); return line;
  }
  expand() {
    for (const p of this.pairs().slice(0, 6)) { this.tried.add(p.key); const l = this.join(p); if (l) return l; }
    return null;
  }

  /** Once a month: the books, the track, a new line. */
  month() {
    const w = this.w, m = w.money, keys = [...w.wear.tonnes.keys()];
    if (this.lines.some(l => l.wood)) while (w.stores.have.wood > 400 && !w.stores.sell('wood', 50));                    // more than it builds with (the start isn't for sale)
    if (this.lines.some(l => l.works)) for (const k of ['iron', 'coal']) while (w.stores.have[k] > 350 && !w.stores.sell(k, 50));
    if (w.stores.have.iron < 60 && m.cash > 5000) this.stock({ iron: 100 });
    for (const l of this.lines) {
      const tr = w.trains.list.get(l.train);
      if (!tr || this.cheap) continue;
      l.keys ||= this.keysOf(tr);
      const own = keys.filter(k => l.keys.has(k));                              // once some of it slows trains down: all of it in one go
      if (!own.some(k => w.wear.stage(k))) continue; const c = this.mender(l); if (!c || c.job.size) continue;
      for (const k of own) if (w.wear.of(k) >= 0.2) w.repair.add(c, k);
    }
    while (m.loan && m.cash > this.reserve + MONEY.loanStep) m.repay();
    if (this.grow) for (const l of this.lines) if (l.villages.length && !l.grown && !m.loan && m.cash > this.reserve + 12000) this.widen(l);
    if (this.lines.length < this.max && !m.loan && m.cash > this.reserve + 40000) this.expand();
    this.log.push({ cash: m.cash, loan: m.loan, lines: this.lines.length });
  }
  /** The repair engine of line l, bought when it is first needed, or null as long as there is no money for it. */
  mender(l) {
    if (l.had) return this.mender(l.had);
    const w = this.w, c = w.trains.get(l.crane); if (c) return c; const cost = w.money.cost(MONEY.depot + STOCK.locos.crane.price); if (!l.home && !w.money.can(cost + 1000)) return null;
    this.stock({ wood: 30 * w.money.costs, iron: 60 * w.money.costs }); l.home ||= w.stations.addDepot(...l.back).id; const r = l.home ? w.trains.buy(l.home, 'crane', []) : {}; l.crane = r.id; return r.id ? r : null;
  }
  /** A second track at both stations of a line and a second train; tried again next month if something is in the way. */
  widen(l) {
    const w = this.w, b = w.builder;
    for (const id of l.stations) {
      const s = w.stations.list.get(id); if (s.tracks.length > 1) continue;
      const p = [-1, 1].flatMap(d => [1, 2].map(n => ({ d, n, p: b.planTracks(id, d, n, true) }))).filter(q => q.p.result.tracks.length === 2 && (!q.p.why || q.p.why === 'wood' || q.p.why === 'iron') && q.p.throat?.joined).sort((x, y) => y.p.throat.joined - x.p.throat.joined || x.p.cost - y.p.cost)[0];
      if (!p || !this.stock(p.p.bill) || b.addTracks(id, p.d, p.n, true).why) return;
    }
    this.stock({ iron: 60 }); const tr = w.trains.clone(l.train); if (!tr.id) return;
    tr.at = 1; l.grown = true; l.second = tr.id;
  }
  /** What the trains in storage would have cost this day (PLAN §122: they cost nothing), added up in `saved`. */
  spare() { const w = this.w; for (const t of w.trains.stored.values()) this.saved = (this.saved || 0) + runningOf(t.loco, t.wagons) * MONEY.paces[w.money.pace] * w.money.costs; }
  /** A repair engine that is done stands still where it is (PLAN §122.4): the player sends it back into its depot. */
  tidy() { const T = this.w.trains; for (const t of T.list.values()) if (hasCrane(t) && !t.job.size && !t.depotRun && !T.inDepot(t)) this.w.orders.toDepot(t, t.depot); }
  /** Coal is bought by hand (PLAN §125): 50 t at the second warning, or when there is none left; on the loan if need be, 10 t when that is all there is money for. */
  coal() { const { coaling: C, stores: S, money: m } = this.w, n = C.count[1] + C.count[2]; if (n !== this.heard) { this.heard = n; if (n) this.cold = true; } if (!this.cold) return; this.borrowFor(S.quote('coal', 50)); if (!S.buy('coal', 50) || !S.buy('coal', 10)) this.cold = false; }
  /** Which platforms trains stand at; and as the message about locked trains asks: a repair train in such a circle gives up its work (next month again). */
  look() {
    for (const s of this.w.stuck.list) if (s.kind === 'circle') { this.jams = (this.jams || 0) + 1; for (const id of s.ids) this.w.repair.clear(this.w.trains.list.get(id)); }
    for (const t of this.w.trains.list.values()) if (t.station && t.v === 0) { const s = this.w.stations.list.get(t.station), q = t.path.at(-1); if (!this.used.has(s.id)) this.used.set(s.id, new Set()); this.used.get(s.id).add(s.axis ? q.x : q.y); }
  }

  /** The pieces of the line a train runs on. */
  keysOf(tr) { const out = new Set(); for (const e of this.w.orders.round(tr).edges.values()) for (const [x, y, p] of e.pieces) out.add(this.w.trains.key(x, y, p)); return out; }

  play(ticks) { for (let i = 0; i < ticks; i++) { this.w.step(); if (this.w.tick % TICKS_PER_DAY === 0) this.spare(); if (i % 10 === 0) { this.tidy(); this.coal(); } if (this.grow && i % 10 === 0) this.look(); if (this.w.tick % TICKS_PER_MONTH === 0) this.month(); } }
}

const books = m => KINDS.reduce((s, k) => s + m.total[k], 0);
/** Play a world for some years, the books checked every year. Returns { w, a, cash (less the loan: at the start, after each year), gain }. */
export function play(seed, years, { pace = 'normal', rules = {}, map = null, ...o } = {}) {
  const w = new World(seed, { size: 256, pace, rules, map }), a = new AutoPlayer(w, o), line = a.expand(), cash = [w.money.cash - w.money.loan];
  assert.ok(line, `${seed}: a first line`); assert.deepEqual(line.serves, [true, true], 'both stations serve their village');
  for (let y = 0; y < years; y++) {
    a.play(TICKS_PER_YEAR); const m = w.money; cash.push(m.cash - m.loan);
    assert.equal(m.cash, MONEY.start + m.loan + books(m), `income − costs = change in cash, year ${y + 1}`);
    for (const tr of w.trains.list.values()) assert.equal(tr.lost, false);
  }
  return { w, a, cash, gain: cash.at(-1) - cash[0] };
}

/** Play a company of all trades for some years: villages, wood, coal and iron, as they open (stages.js) and there is money. Checks that no train stands still for good (a repair engine at home without work rests) and that running it pays, every year. */
export function company(seed, years, { pace = 'normal', lines = 3, fair = false } = {}) {
  const w = new World(seed, { size: 256, pace, open: false }), a = new AutoPlayer(w, { lines, grow: true }), still = new Map(), cash = []; let wood = null, works = 0, ran = 0;
  assert.ok(a.expand(), 'a first line');
  // what the trains bring in less what running them costs (the market is left out: it sells what is built with)
  const run = () => ['fares', 'freight', 'running', 'upkeep', 'interest'].reduce((s, k) => s + w.money.total[k], 0);
  for (let m = 1; m <= years * 12; m++) {
    for (let k = 0; k < TICKS_PER_MONTH; k += 50) {
      a.play(50);
      for (const t of w.trains.list.values()) { const q = t.path.at(-1), at = `${q.x},${q.y}`, o = still.get(t.id); if (o?.at !== at || (hasCrane(t) && !t.job.size && w.trains.inDepot(t))) still.set(t.id, { at, since: w.tick }); else assert.ok(w.tick - o.since < TICKS_PER_MONTH * 9, `${seed}: train ${t.id} stands at ${at} since tick ${o.since}`); }
    }
    if (!wood && w.stages.has('wood') && w.money.cash > 30000) wood = a.wood();
    else if (wood && works < 2 && w.stages.has('iron') && w.money.cash > 80000 && (m % 3 === 1 || a.busy)) { a.busy = false; if (a.works()) works++; }      // a train was just passing: again next month
    if (m % 12 === 0) { const now = run(); assert.ok(now > ran, `${seed}: year ${m / 12} at a loss: ${now - ran}`); ran = now; cash.push(w.money.cash - w.money.loan); }
  }
  assert.ok(wood && (!fair || works === 2), 'wood, coal and iron'); assert.equal(w.stuck.list.length, 0); for (const t of w.trains.list.values()) assert.ok(!t.lost);
  assert.equal(w.money.cash, MONEY.start + w.money.loan + books(w.money)); if (fair) assert.ok(cash.at(-1) > cash[1], `${cash}`);
  return { w, a, cash };
}
