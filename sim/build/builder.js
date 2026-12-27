// Building on the world: one pipeline for every tool (PLAN §4.3; signals: §27.4). build() checks the plan again,
// then moves the earth (the moved land turns to bare earth), clears trees and rocks, and lays the
// pieces; demolish() lifts the track on one tile with a partial refund (the tiles of one drag
// share an undo entry). Both can be undone, newest first. The undo list is not saved.
// Track under a train, a station or a depot can't be changed (D1-D2): demolishing a station or
// depot tile takes the station or depot away first (the track stays), and undo stops at track a
// train stands on or has run over since it was built (PLAN §4.3; 'blocked' / 'ridden').
// Money (FT1): a plan that costs more than the cash in hand is red ('money'); building pays,
// demolishing refunds part, undo gives back or takes back exactly what the action moved. The same
// Stations and depots placed with the tools are on the same undo list (`station`, `depot`). The same
// goes for wood and iron ('wood', 'iron'; PLAN §26): a check's `bill`. The Costs slider scales both.
import { turnPlan } from './signalplan.js';
import { checkPlan, piecesOn } from './plan.js';
import { COSTS } from './costs.js';
import { FLAG, GROUND } from '../map.js';
import { PIECES } from '../track/bits.js';
import { spanCost } from './bridges.js';
import { spanPieces } from '../track/spans.js';
import { planTerraform } from './terraform.js';
import { trackBill } from '../stores.js';
import { planWorks, doWorks, undoWorks } from './stationbuild.js';
import { putBack } from '../rail/stationsite.js';
import { doRelay, relayPrice, relayStop, undoRelay } from './relay.js';

export const UNDO_DEPTH = 20;

export class Builder {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.undoList = [];
    this.spent = 0;                  // all spent on building less refunds (the books are world.money's)
  }

  get track() { return this.world.track; }
  /** signals: what the plan puts up on its track (turnloop.js), in the price. */
  check(pieces, spans = [], signals = []) {
    const r = checkPlan(this.track, pieces, spans, true), st = this.world.stations, tr = this.world.trains;
    for (const q of pieces) {
      const why = st?.blocks(q.x, q.y) ? 'station' : tr?.occupied(q.x, q.y) ? 'train' : null;
      if (why && !r.reasons.some(x => x.code === why && x.x === q.x && x.y === q.y)) { r.reasons.push({ code: why, x: q.x, y: q.y }); r.status = 'red'; }
    }
    const { money: m, stores } = this.world;
    if (!m) return { ...r, bill: {} };
    r.cost.total = 0;
    for (const k in r.cost) if (k !== 'total') r.cost.total += r.cost[k] = m.cost(r.cost[k]);
    if (signals.length) r.cost.total += r.cost.signals = this.signalCost(signals);
    r.bill = this.billOf(pieces.filter(q => q.span === undefined), spans.map(s => s.span));
    const short = stores.short(r.bill);
    if (!m.can(r.cost.total)) r.reasons.push({ code: 'money' });
    if (short) r.reasons.push({ code: short });
    if (r.reasons.length) r.status = 'red';
    return r;
  }

  /** The wood and iron in ground pieces and spans. */
  billOf(pieces, spans, share = 1) {
    const len = ps => ps.reduce((a, q) => a + PIECES[q.p].len, 0);
    return trackBill(len(pieces), spans.map(s => ({ type: s.type, len: len(spanPieces(s)?.pieces || []) })), (this.world.money?.costs ?? 1) * share);
  }

  /** Build a turning loop (planLoop's plan): track and signals, undone as one; on a line that goes on, its switch is set straight on. */
  loop(plan) {
    const r = this.check(plan.pieces, plan.spans, plan.signals); if (r.status === 'red') return r;
    const stood = this.world.signals.note(), parts = [];
    this.build(plan.pieces); parts.push(this.undoList.pop());
    if (!this.signals(plan.signals).why) parts.push(this.undoList.pop());
    this.push({ kind: 'works', id: 0, parts, signals: stood });
    if (plan.set) this.world.trains.switches.set(...plan.set);
    return r;
  }

  /** Build a plan (pieces and spans as planPieces gives them). Returns the check; nothing changes unless it is green or amber. */
  build(pieces, spans = []) {
    const r = this.check(pieces, spans);
    if (r.status === 'red') return r;
    const razed = r.houses.length ? this.world.villages.raze(r.houses) : null, land = this.earthwork(r.earth, pieces);
    for (const q of pieces) if (q.span === undefined) this.track.lay(q.x, q.y, q.p, q.za, q.zb);
    const ids = spans.map(s => this.track.addSpan(s.span).id);
    this.spend(r.cost.total, r.bill);
    this.push({ kind: 'build', bill: r.bill, pieces: pieces.filter(q => q.span === undefined).map(q => ({ ...q })), spans: ids, ...land, razed, cost: r.cost.total });
    return r;
  }

  /** Move the earth of a check and clear it; what was there, for undo: { corners, flags, ground } (also of the pieces' own tiles: they may lose trees too). */
  earthwork(earth, pieces) {
    const m = this.world.map, vw = m.vw, flags = [], ground = [], xy = t => [t % m.w, (t - t % m.w) / m.w];
    for (const [i, , v] of earth.corners) m.setCorner(i % vw, (i - i % vw) / vw, v);
    for (const t of earth.bare) { ground.push([t, m.ground[t]]); m.setGround(...xy(t), GROUND.earth); }
    for (const t of earth.clear) { const f = m.flags[t]; flags.push([t, f]); m.setFlags(...xy(t), f & ~(FLAG.treeMask | FLAG.rockMask)); }
    for (const q of pieces) { const t = q.y * m.w + q.x; if (!flags.some(f => f[0] === t)) flags.push([t, m.flags[t]]); }
    return { corners: earth.corners, flags, ground };
  }
  /** Undo it. */
  putEarth({ corners, flags, ground }) { putBack(this.world.map, { corners, flags, ground }); }

  /** Terraform (terraform.js spec). Returns the plan; nothing changes unless it is green. Undone like a build. */
  terraform(spec) {
    const r = planTerraform(this.world, spec);
    if (r.status === 'red') return r;
    const m = this.world.map, vw = m.vw, xy = t => [t % m.w, (t - t % m.w) / m.w];
    for (const [i, , v] of r.corners) m.setCorner(i % vw, (i - i % vw) / vw, v);
    for (const [t, , g] of r.ground) m.setGround(...xy(t), g);
    for (const [t, , f] of r.flags) m.setFlags(...xy(t), f);
    this.spend(r.cost.total);
    this.push({ kind: 'build', pieces: [], spans: [], corners: r.corners, flags: r.flags.map(([t, f]) => [t, f]), ground: r.ground.map(([t, g]) => [t, g]), cost: r.cost.total });
    return r;
  }

  /**
   * Lift every piece on tile (x, y). Returns the refund, or null if there was no track.
   * group: tiles demolished with the same group key in a row (one drag) make one undo entry.
   */
  demolish(x, y, group = null) {
    const st = this.world.stations;
    if (st) {                                           // a station or depot goes first, the track stays
      const s = st.stationAt(x, y), d = st.depotAt(x, y), l = this.world.lineside.at(x, y);
      if (l) { this.push({ kind: 'linesideGone', old: l, ...this.booked(() => this.world.lineside.remove(l.id)) }); return 0; }
      if (s) {
        const old = { ...s, tracks: [...s.tracks] }, routes = this.world.orders.note(s.id);
        this.push({ kind: 'stationGone', old, routes, ...this.booked(() => st.remove(s.id)) }); return 0;
      }
      if (d && this.world.storage.at(d.id).length) return null;      // trains are stored there
      if (d) { this.push({ kind: 'depotGone', old: { ...d }, ...this.booked(() => st.removeDepot(d.id)) }); return 0; }
    }
    if (this.world.trains?.occupied(x, y)) return null;
    const sp = this.track.spanAt(x, y), pieces = sp ? [] : piecesOn(this.track, x, y);
    if (!sp && !pieces.length) return null;
    const worn = this.world.wear?.note(sp ? spanPieces(sp).pieces : pieces) || [], signals = this.world.signals?.note() || [];
    if (sp) this.track.removeSpan(sp.id);                 // a bridge or tunnel goes as a whole (and before the track under it)
    for (const q of pieces) this.track.remove(q.x, q.y, q.p);
    const refund = this.refundOf(pieces, sp), bill = this.billOf(pieces, sp ? [sp] : [], COSTS.refund);
    this.spend(-refund, bill, -1);
    const top = this.undoList[this.undoList.length - 1], spans = sp ? [sp] : [];
    if (group !== null && top?.kind === 'demolish' && top.group === group) { top.pieces.push(...pieces); top.spans.push(...spans); top.refund += refund; top.bills.push(bill); top.worn.push(...worn); }
    else this.push({ kind: 'demolish', pieces, spans, refund, bills: [bill], worn, signals, group });
    return refund;
  }

  /** Do something that books its own money and goods; returns { cost, bill } (what it took, less than 0: gave) to undo it by. */
  booked(act) {
    const { money: m, stores } = this.world, cash = m.cash, had = { ...stores.have };
    this.did = act();
    const bill = {}; for (const k in had) if (Math.abs(had[k] - stores.have[k]) > 1e-6) bill[k] = had[k] - stores.have[k];
    this.spent += cash - m.cash;
    return { cost: cash - m.cash, bill };
  }
  /** Place, lengthen or widen a station by its plan (stationplan.js), undone like track. Returns the station or { why }. */
  station(p) {
    if (p?.relay && !p.why) {                                  // the line is laid level first; one undo entry for both
      const { relay, relayCost, view, ...rest } = this.world.stations.priced(p), stood = this.world.signals.note(), goods = relayPrice(this, relay).bill, bill = { ...rest.bill };
      for (const k in goods) bill[k] -= goods[k];
      if (this.world.stations.afford(p).why) return { why: this.world.stations.afford(p).why };
      doRelay(this, relay); const parts = [this.undoList.pop()], s = this.station({ ...rest, cost: rest.cost - relayCost, bill });
      if (s.why) { undoRelay(this, parts[0]); return s; }
      parts.push(this.undoList.pop()); this.push({ kind: 'works', id: s.id, parts, signals: stood }); return s;
    }
    const st = this.world.stations, was = p?.id && st.list.get(p.id), old = was ? { ...was, tracks: [...was.tracks] } : null, b = this.booked(() => st.build(p)), s = this.did;
    if (!s.why) this.push({ kind: 'station', id: s.id, old, land: st.landed, ...b });
    return s;
  }
  // changes to a station that stands (stationbuild.js): one end moved to make it n tiles long; n more tracks on side dir (join: led into the line); its loose tracks led into the line; the next class
  planResize(id, end, n) { return planWorks(this, id, 'resize', end, n); }
  resize(id, end, n) { return doWorks(this, id, 'resize', end, n); }
  planTracks(id, dir, n, join = false) { return planWorks(this, id, 'tracks', dir, n, join); }
  addTracks(id, dir, n, join = false) { return doWorks(this, id, 'tracks', dir, n, join); }
  planJoin(id) { return planWorks(this, id, 'join'); }
  join(id) { return doWorks(this, id, 'join'); }
  planUpgrade(id) { return planWorks(this, id, 'upgrade'); }
  upgrade(id) { return doWorks(this, id, 'upgrade'); }
  /** A concourse at the end of the line, or away with it (terminus.js). */
  planTerminus(id) { return planWorks(this, id, 'terminus'); }
  terminus(id) { return doWorks(this, id, 'terminus'); }
  /** Put a depot at a line's end, undone like track. Returns it or { why }. */
  depot(x, y) {
    const b = this.booked(() => this.world.stations.addDepot(x, y)), d = this.did;
    if (!d.why) this.push({ kind: 'depot', id: d.id, ...b });
    return d;
  }

  /** Put a water tower or coal stage by its plan (lineside.js), undone like track. Returns it or { why }. */
  lineside(plan) {
    const b = this.booked(() => this.world.lineside.build(plan)), o = this.did;
    if (!o.why) this.push({ kind: 'lineside', id: o.id, land: o.was, ...b });
    return o;
  }

  /** Build the engine shed on depot id. Returns null or why not. */
  shed(id) {
    const b = this.booked(() => this.world.stations.addShed(id)), why = this.did;
    if (!why) this.push({ kind: 'shed', id, ...b });
    return why;
  }

  /** Buy the track office. Returns null or why not. */
  office() {
    const b = this.booked(() => this.world.office.build()), why = this.did;
    if (!why) this.push({ kind: 'office', ...b });
    return why;
  }

  /** Buy the plans of an engine. Returns null or why not. */
  plans(k) {
    const b = this.booked(() => this.world.roster.buy(k)), why = this.did;
    if (!why) this.push({ kind: 'plans', loco: k, ...b });
    return why;
  }

  /** Buy a company upgrade (upgrades.js). Returns null or why not. */
  upgrades(k) {
    const b = this.booked(() => this.world.upgrades.buy(k)), why = this.did;
    if (!why) this.push({ kind: 'upgrade', what: k, ...b });
    return why;
  }

  /** What a list of signal changes ({ x, y, p, s, kind, or null to take it away }) costs: new ones less half of what they replace. */
  signalCost(list) {
    const sig = this.world.signals, price = k => (k ? this.world.money.cost(COSTS.signals[k]) : 0);
    return Math.round(list.reduce((n, g) => n + price(g.kind) - price(sig.get(g.x, g.y, g.p, g.s)?.kind) * COSTS.refund, 0));
  }
  /** Place, change or take away signals, all or none. Returns { cost } or { why }; undone as one. */
  signals(list) {
    const sig = this.world.signals, cost = this.signalCost(list);
    for (const g of list) if (g.kind) { const why = sig.whyNot(g.x, g.y, g.p, g.s); if (why) return { why }; }
    if (cost > 0 && !this.world.money.can(cost)) return { why: 'money' };
    const old = list.map(g => ({ ...g, kind: sig.get(g.x, g.y, g.p, g.s)?.kind || null }));
    this.setSignals(list); this.spend(cost);
    this.push({ kind: 'signals', old, cost });
    return { cost };
  }
  /** Turn a signal round, free of charge: { signal: the one that stands there now } or { why, id }. */
  turnSignal(g) {
    const r = turnPlan(this.world, g); if (r.why) return r;
    this.setSignals(r.changes); this.push({ kind: 'signals', old: [{ ...g }, { ...r.to, kind: null }], cost: 0 });
    return { signal: this.world.signals.get(r.to.x, r.to.y, r.to.p, r.to.s) };
  }
  setSignals(list) { const sig = this.world.signals; for (const g of list) if (g.kind) sig.add(g.x, g.y, g.p, g.s, g.kind); else sig.remove(g.x, g.y, g.p, g.s); }

  refundOf(pieces, sp = null) {
    return Math.round((this.world.money?.costs ?? 1) * (pieces.reduce((s, q) => s + COSTS.track * PIECES[q.p].len, 0) + (sp ? spanCost(sp) : 0)) * COSTS.refund);
  }

  /** What demolishing tile (x, y) would lift and return: { pieces, refund, span (its kind, or null) }. */
  demolishInfo(x, y) {
    const st = this.world.stations, s = st?.stationAt(x, y), d = st?.depotAt(x, y);
    const l = this.world.lineside?.at(x, y); if (l) return { pieces: 0, refund: 0, span: null, lineside: l.type };
    if (s || d) return { pieces: 0, refund: 0, span: null, station: s?.name ?? null, depot: !!d, stored: d ? this.world.storage.at(d.id).length : 0 };
    if (this.world.trains?.occupied(x, y)) return { pieces: 0, refund: 0, span: null, train: true };
    const sp = this.track.spanAt(x, y), pieces = sp ? [] : piecesOn(this.track, x, y);
    return { pieces: sp ? sp.n : pieces.length, refund: this.refundOf(pieces, sp), span: sp ? sp.kind : null };
  }

  push(a) { a.tick = this.world.tick ?? 0; this.undoList.push(a); if (this.undoList.length > UNDO_DEPTH) this.undoList.shift(); }
  get canUndo() { return this.undoList.length > 0; }

  /** Why a build can't be undone: 'blocked' (a train, station or depot is on its track; own: its station goes with it) | 'ridden' | null. */
  undoStop(a, own = false) {
    if (a.kind === 'relay') return relayStop(this, a);
    if (a.kind !== 'build') return null;
    const { trains: tr, stations: st, track } = this.world, spans = a.spans.flatMap(id => { const sp = track.spans.get(id); return sp ? spanPieces(sp).pieces : []; });
    if (a.pieces.some(q => tr?.occupied(q.x, q.y) || (!own && st?.blocks(q.x, q.y)))) return 'blocked';
    return tr && [...a.pieces, ...spans].some(q => tr.rodeSince(q.x, q.y, a.tick)) ? 'ridden' : null;
  }

  /** Undo the newest build or demolition. Returns its kind, or null. */
  undo() {
    const st0 = this.world.stations, gone = a => (a?.kind === 'works' && a.id && !st0.list.has(a.id)) || (a?.kind === 'station' && !st0.list.has(a.id)) || (['depot', 'shed'].includes(a?.kind) && !st0.depots.has(a.id)) || (a?.kind === 'lineside' && !this.world.lineside.list.has(a.id));
    while (gone(this.undoList.at(-1))) this.undoList.pop();                 // taken away some other way: nothing left to undo
    const a = this.undoList[this.undoList.length - 1];
    if (!a) return null;
    if (a.kind === 'works') return undoWorks(this, a);
    if (a.kind === 'signals') { this.undoList.pop(); this.setSignals(a.old); this.spend(-a.cost); return a.kind; }
    if (a.kind === 'office') { this.undoList.pop(); this.world.office.built = false; this.spend(-a.cost, a.bill, -1); return a.kind; }
    if (a.kind === 'upgrade') { if (this.world.upgrades.used(a.what)) return 'upgradeUsed'; this.undoList.pop(); this.world.upgrades.drop(a.what); this.spend(-a.cost, a.bill, -1); return a.kind; }
    if (a.kind === 'plans') { if (this.world.roster.used(a.loco)) return 'plansUsed'; this.undoList.pop(); this.world.roster.owned.delete(a.loco); this.spend(-a.cost, a.bill, -1); return a.kind; }
    if (a.id || a.old?.id) {                              // a station or a depot
      const st = this.world.stations, s = st.list.get(a.id);
      if (a.kind === 'depot' && this.world.trains.all().some(t => t.depot === a.id)) return 'depotUsed';
      this.undoList.pop();
      if (a.kind === 'lineside') { this.world.lineside.drop(a.id); putBack(this.world.map, a.land); }
      else if (a.kind === 'linesideGone') this.world.lineside.put(a.old);
      else if (a.kind === 'shed') st.depots.get(a.id).shed = false;
      else if (a.kind === 'depot') st.dropDepot(a.id);
      else if (a.kind === 'depotGone') st.putDepot(a.old);
      else if (a.kind === 'stationGone') { st.put(a.old); this.world.orders.restore(a.routes); }
      else if (a.old) { st.unput(s); putBack(this.world.map, a.land); const { name, own } = s; st.put(Object.assign(s, a.old, { name, own })); }
      else { st.drop(a.id); putBack(this.world.map, a.land); }
      this.spend(-a.cost, a.bill, -1);
      return a.kind;
    }
    const stop = this.undoStop(a); if (stop) return stop;
    this.undoList.pop();
    if (a.kind === 'relay') undoRelay(this, a);
    else if (a.kind === 'build') {
      for (const id of a.spans) this.track.removeSpan(id);
      for (const q of [...a.pieces].reverse()) this.track.remove(q.x, q.y, q.p);
      this.putEarth(a);
      if (a.razed) this.world.villages.restore(a.razed);
      this.spend(-a.cost, a.bill, -1);
    } else {
      for (const q of a.pieces) this.track.lay(q.x, q.y, q.p, q.za, q.zb);
      for (const sp of a.spans) this.track.addSpan(sp);
      this.world.wear?.restore(a.worn); this.world.signals?.restore(a.signals);
      this.spend(a.refund); for (const b of a.bills) this.world.stores?.take(b);
    }
    return a.kind;
  }

  /** Book building costs (+) or refunds (−) and move the goods; the plan was checked against both before. */
  spend(n, bill = {}, times = 1) { this.spent += n; this.world.money?.book('build', -n); this.world.stores?.take(bill, times); }
}
