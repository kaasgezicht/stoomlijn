// The machinery of the coal and iron stations (PLAN §3, §25). At a mine a loading chute travels
// along a gallery beside the track to each hopper wagon, lowers its spout and pours; at a factory
// each hopper opens its doors over the pit under the track, one after another, and the load lands
// in the yard, and in the company's stores. A train that calls is held (`tr.load`) until its hoppers under the station are full
// (mine) or empty (factory), or until it has waited CARGO.wait steps; a longer one then
// draws forward for its next wagons (drawup.js).
// What a wagon holds is exactly what was poured: every step moves the same tonnes on both sides.
// Machine: { ph (phase), a (tiles along the station), z (spout: 0 up, 1 down; at a factory: doors
// open), f (1 while it pours), wi (wagon), bay (which of its hoppers, bays.js), train, wait, due, got, kind (£ earned and goods brought by the wagon so far) }, with
// pa, pz the values a step ago, for drawing between steps.
import { CARGO, STOCK } from '../data.js';
import { MINES } from './industries.js';
import { bayCap, bayToFill, bayToEmpty } from './bays.js';
import { haulPay } from './gantry.js';
import { drawFor, drawUp, drawing } from './drawup.js';
import { kmhOf } from './passengers.js';

const B = CARGO.bulk, RELEASE_WAIT = 15, EPS = 1e-6;

export class Bulk {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.machines = new Map(); }

  machine(s) {
    let m = this.machines.get(s.id);
    if (!m) { m = { ph: 'idle', a: s.len / 2, z: 0, f: 0, wi: -1, bay: 0, train: 0, wait: 0, due: 0, got: 0, kind: '', pa: s.len / 2, pz: 0 }; this.machines.set(s.id, m); }
    return m;
  }
  industryOf(s) { return this.world.industries.get(s.ind); }

  /** The hoppers of train tr in station s that this place has work for: [{ wi, a }]. */
  work(tr, s) {
    return this.industryOf(s) ? this.world.gantry.spots(tr, s, 'bulk').filter(({ wi }) => this.wants(tr, s, wi)) : [];
  }
  wants(tr, s, wi) {
    const kind = MINES[this.industryOf(s)?.type], spec = STOCK.wagons[tr.wagons[wi]], l = this.world.gantry.loadsOf(tr)[wi]; if (spec.cargo !== 'bulk') return false;
    return kind ? l.t < spec.capacity - EPS && (l.t <= 0 || l.k === kind) : l.t > EPS;
  }
  /** Nothing to do for it here, neither on the hoppers in reach nor on any that would be after drawing forward? */
  idle(tr, s) { return !this.work(tr, s).length && !(this.industryOf(s) && drawFor(this.world, tr, s, wi => this.wants(tr, s, wi)).d); }

  /** A train calls: hold it if there is work on it. */
  arrive(tr, s) {
    const m = this.machine(s);
    if ((m.train && m.train !== tr.id) || this.idle(tr, s)) return false;
    tr.load = s.id; m.train = tr.id; m.wait = 0; this.world.ratings.call(s.id);
    return true;
  }

  step(w) {
    for (const [id, m] of this.machines) {
      const s = w.stations.list.get(id);
      if (!s || s.cls !== 'bulk') { this.free(m); this.machines.delete(id); continue; }
      m.pa = m.a; m.pz = m.z; m.f = 0;
      this.run(s, m);
    }
  }

  run(s, m) {
    const w = this.world, ind = this.industryOf(s), mine = ind && MINES[ind.type], f = w.upgrades.speed;
    const tr = m.train ? w.trains.list.get(m.train) : null;
    if (tr && drawing(tr, s)) return;                       // it brings its next wagons
    if (m.train && (!tr || tr.load !== s.id)) { this.settle(m, 0); m.train = 0; if (m.ph !== 'idle') m.ph = 'raise'; }
    const l = tr && m.train ? w.gantry.loadsOf(tr)[m.wi] : null;
    switch (m.ph) {
      case 'idle': {
        if (!m.train) { this.home(s, m, mine); return; }
        const load = w.gantry.loadsOf(tr), next = this.work(tr, s).map(({ wi, at }) => { const spec = STOCK.wagons[tr.wagons[wi]], bay = (mine ? bayToFill : bayToEmpty)(spec, load[wi].t); return { wi, bay, a: at[bay] }; }).sort((p, q) => Math.abs(p.a - m.a) - Math.abs(q.a - m.a))[0];
        if (!next) { m.wait = 0; if (!drawUp(w, tr, s, wi => this.wants(tr, s, wi))) this.free(m, tr); return; }
        const ready = mine ? ind.stock > EPS : w.industries.roomFor(ind, this.kind(tr, next.wi)) > EPS;
        if (!ready) { if (++m.wait > (mine ? CARGO.wait.load : CARGO.wait.unload)) this.free(m, tr); return; }
        m.wi = next.wi; m.bay = next.bay; m.to = next.a; m.ph = 'travel';
        if (!mine) { m.a = m.pa = next.a; m.ph = 'lower'; }        // no machine to move: that wagon's own doors
        return;
      }
      case 'travel': {
        const d = m.to - m.a;
        if (Math.abs(d) <= B.travel * f) { m.a = m.to; m.ph = 'lower'; } else m.a += Math.sign(d) * B.travel * f;
        return;
      }
      case 'lower': m.z = Math.min(1, m.z + B.spout * f); if (m.z >= 1) m.ph = 'pour'; return;
      case 'pour': {
        if (!l) { m.ph = 'raise'; return; }
        const poured = mine ? this.fill(s, m, tr, l, ind, mine) : this.empty(s, m, l, ind, STOCK.wagons[tr.wagons[m.wi]]);
        if (poured > 0) { m.f = 1; m.wait = 0; }
        const cap = bayCap(STOCK.wagons[tr.wagons[m.wi]]), done = mine ? l.t >= cap * (m.bay + 1) - EPS : l.t <= cap * m.bay + EPS;
        if (done) { m.ph = 'raise'; this.settle(m, tr.id); }
        else if (poured <= 0 && ++m.wait > (mine ? CARGO.wait.load : CARGO.wait.unload)) { m.ph = 'leave'; this.settle(m, tr.id); }
        return;
      }
      default:                                                    // 'raise', or 'leave': raise, then let the train go
        m.z = Math.max(0, m.z - B.spout * f);
        if (m.z <= 0) { if (m.ph === 'leave' && tr) this.free(m, tr); m.ph = 'idle'; m.wi = -1; }
    }
  }

  kind(tr, wi) { return this.world.gantry.loadsOf(tr)[wi]?.k; }
  fill(s, m, tr, l, ind, kind) {
    const spec = STOCK.wagons[tr.wagons[m.wi]], t = this.world.industries.draw(ind, Math.min(B.load * this.world.upgrades.speed * (spec.flow || 1), bayCap(spec) * (m.bay + 1) - l.t));
    if (t > 0 && l.t <= 0) { l.k = kind; l.from = s.id; l.tick = this.world.tick; }
    l.t += t;
    return t;
  }
  empty(s, m, l, ind, spec) {
    const w = this.world, t = Math.min(B.unload * w.upgrades.speed * (spec.flow || 1), l.t - bayCap(spec) * m.bay, w.industries.roomFor(ind, l.k)), from = w.stations.list.get(l.from);
    if (t <= 0) return 0;
    l.t -= t; w.industries.drop(ind, l.k, t);
    if (from?.id !== s.id) { w.goals.brought(t, l.k); m.got += w.stores.deliver(l.k, t); m.kind = l.k; }
    if (from && from.id !== s.id) { const pay = haulPay(l.k, from, s, t, w.tick - l.tick, w.money.factor) * w.industries.worth(ind, l.k); m.due += pay; w.books.trip(from.id, s.id, pay); }
    if (l.t <= EPS) { if (from && from.id !== s.id) w.ratings.trip(from.id, s.id, kmhOf(from, s, w.tick - l.tick)); l.t = 0; l.from = 0; }
    return t;
  }
  /** Book what the wagon earned. */
  settle(m, train) { if (m.got > 0) this.world.money.earn(m.due, train, 'freight', [m.kind, m.got]); m.due = m.got = 0; }

  home(s, m, mine) {
    const d = s.len / 2 - m.a;
    if (mine && d) m.a = Math.abs(d) <= B.travel ? s.len / 2 : m.a + Math.sign(d) * B.travel;
  }
  free(m, tr = null) {
    const t = tr || (m.train && this.world.trains.list.get(m.train));
    this.settle(m, t ? t.id : 0);
    if (t) { t.load = 0; t.wait = RELEASE_WAIT; }
    m.train = 0; m.wait = 0;
  }

  export() { return [...this.machines].map(([id, m]) => [id, { ...m }]); }
  import(o) { for (const [id, m] of o || []) this.machines.set(id, { ...m }); }
}
