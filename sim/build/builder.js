// Building on the world: one pipeline for every tool (PLAN §4.3). build() checks the plan again,
// then moves the earth (the moved land turns to bare earth), clears trees and rocks, and lays the
// pieces; demolish() lifts the track on one tile with a partial refund (the tiles of one drag
// share an undo entry). Both can be undone, newest first. The undo list is not saved.
// Track under a train, a station or a depot can't be changed (D1-D2): demolishing a station or
// depot tile takes the station or depot away first (the track stays), and undo stops at track a
// train stands on or has run over since it was built (PLAN §4.3; 'blocked' / 'ridden').
// Money (FT1): a plan that costs more than the cash in hand is red ('money'); building pays,
// demolishing refunds part, undo gives back or takes back exactly what the action moved. The same
// goes for wood and iron ('wood', 'iron'; PLAN §26): a check's `bill`. The Costs slider scales both.
import { checkPlan, piecesOn } from './plan.js';
import { COSTS } from './costs.js';
import { FLAG, GROUND } from '../map.js';
import { PIECES } from '../track/bits.js';
import { spanCost } from './bridges.js';
import { spanPieces } from '../track/spans.js';
import { planTerraform } from './terraform.js';
import { trackBill } from '../stores.js';

export const UNDO_DEPTH = 20;

export class Builder {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.undoList = [];
    this.spent = 0;                  // all spent on building less refunds (the books are world.money's)
  }

  get track() { return this.world.track; }
  check(pieces, spans = []) {
    const r = checkPlan(this.track, pieces, spans), st = this.world.stations, tr = this.world.trains;
    for (const q of pieces) {
      const why = st?.blocks(q.x, q.y) ? 'station' : tr?.occupied(q.x, q.y) ? 'train' : null;
      if (why && !r.reasons.some(x => x.code === why && x.x === q.x && x.y === q.y)) { r.reasons.push({ code: why, x: q.x, y: q.y }); r.status = 'red'; }
    }
    const { money: m, stores } = this.world;
    if (!m) return { ...r, bill: {} };
    r.cost.total = 0;
    for (const k in r.cost) if (k !== 'total') r.cost.total += r.cost[k] = m.cost(r.cost[k]);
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

  /** Build a plan (pieces and spans as planPieces gives them). Returns the check; nothing changes unless it is green or amber. */
  build(pieces, spans = []) {
    const r = this.check(pieces, spans);
    if (r.status === 'red') return r;
    const m = this.world.map, vw = m.vw, flags = [], ground = [];
    for (const [i, , v] of r.earth.corners) m.setCorner(i % vw, (i - i % vw) / vw, v);
    for (const t of r.earth.bare) { ground.push([t, m.ground[t]]); m.setGround(t % m.w, (t - t % m.w) / m.w, GROUND.earth); }
    for (const t of r.earth.clear) {
      const f = m.flags[t];
      flags.push([t, f]);
      m.setFlags(t % m.w, (t - t % m.w) / m.w, f & ~(FLAG.treeMask | FLAG.rockMask));
    }
    for (const q of pieces) {
      // a piece's own tile may lose scenery too: note it so undo can bring it back
      const t = q.y * m.w + q.x;
      if (!flags.some(f => f[0] === t)) flags.push([t, m.flags[t]]);
      if (q.span === undefined) this.track.lay(q.x, q.y, q.p, q.za, q.zb);
    }
    const ids = spans.map(s => this.track.addSpan(s.span).id);
    this.spend(r.cost.total, r.bill);
    this.push({ kind: 'build', bill: r.bill, pieces: pieces.filter(q => q.span === undefined).map(q => ({ ...q })), spans: ids, corners: r.earth.corners, flags, ground, cost: r.cost.total });
    return r;
  }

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
      const s = st.stationAt(x, y), d = st.depotAt(x, y);
      if (s) { st.remove(s.id); return 0; }
      if (d) { st.removeDepot(d.id); return 0; }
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

  refundOf(pieces, sp = null) {
    return Math.round((this.world.money?.costs ?? 1) * (pieces.reduce((s, q) => s + COSTS.track * PIECES[q.p].len, 0) + (sp ? spanCost(sp) : 0)) * COSTS.refund);
  }

  /** What demolishing tile (x, y) would lift and return: { pieces, refund, span (its kind, or null) }. */
  demolishInfo(x, y) {
    const st = this.world.stations, s = st?.stationAt(x, y), d = st?.depotAt(x, y);
    if (s || d) return { pieces: 0, refund: 0, span: null, station: s?.name ?? null, depot: !!d };
    if (this.world.trains?.occupied(x, y)) return { pieces: 0, refund: 0, span: null, train: true };
    const sp = this.track.spanAt(x, y), pieces = sp ? [] : piecesOn(this.track, x, y);
    return { pieces: sp ? sp.n : pieces.length, refund: this.refundOf(pieces, sp), span: sp ? sp.kind : null };
  }

  push(a) { a.tick = this.world.tick ?? 0; this.undoList.push(a); if (this.undoList.length > UNDO_DEPTH) this.undoList.shift(); }
  get canUndo() { return this.undoList.length > 0; }

  /** Undo the newest build or demolition. Returns its kind, or null. */
  undo() {
    const a = this.undoList[this.undoList.length - 1];
    if (!a) return null;
    const busy = q => this.world.trains?.occupied(q.x, q.y) || this.world.stations?.blocks(q.x, q.y);
    if (a.kind === 'build' && a.pieces.some(busy)) return 'blocked';
    const tr = this.world.trains, spanTiles = () => a.spans.flatMap(id => { const sp = this.track.spans.get(id); return sp ? spanPieces(sp).pieces : []; });
    if (a.kind === 'build' && tr && [...a.pieces, ...spanTiles()].some(q => tr.rodeSince(q.x, q.y, a.tick))) return 'ridden';
    this.undoList.pop();
    const m = this.world.map, vw = m.vw;
    if (a.kind === 'build') {
      for (const id of a.spans) this.track.removeSpan(id);
      for (const q of [...a.pieces].reverse()) this.track.remove(q.x, q.y, q.p);
      for (const [t, f] of a.flags) m.setFlags(t % m.w, (t - t % m.w) / m.w, f);
      for (const [t, g] of a.ground) m.setGround(t % m.w, (t - t % m.w) / m.w, g);
      for (const [i, old] of a.corners) m.setCorner(i % vw, (i - i % vw) / vw, old);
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
