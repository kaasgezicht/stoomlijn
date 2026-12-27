// The track office (PLAN §48): a late upgrade for the whole company. Until it is there the player sends
// every repair train himself (repair.js). With it, repair trains that may go by themselves (tr.gang) are sent to
// worn track under the conditions the player sets:
// - stage: how worn a piece must be (1-3, the stages of wear.js) to count;
// - least: how many such pieces must lie together before a train goes (it then mends the lighter wear beside them too);
// - keep: iron (t) that stays in the stores.
// It unlocks after `unlock` pieces mended by hand. A train it sent that gets stuck behind another for a minute
// gives up and that stretch waits a while. Saved: everything but `why` (for the panel).
import { TRACK } from '../data.js';
import { placeBill } from '../stores.js';
import { Wear } from '../track/wear.js';
import { canRepair, hasCrane } from './repair.js';

export const O = TRACK.office;
const EVERY = 50, TOO = 0.2, MOST = 40, STUCK = 600, LATER = 3000;

export class TrackOffice {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    Object.assign(this, { built: false, on: true, stage: 1, least: 5, keep: 20, mended: 0 });
    this.later = new Map();                    // piece key -> tick from which it counts again
    this.why = '';                             // why nobody goes: '', 'none' (no worn track), 'train', 'busy', 'iron', 'way'
  }
  // ---- buying and setting ----
  get locked() { return !this.world.real && this.mended < O.unlock; }
  price() { const f = this.world.money.costs; return { money: this.world.money.cost(O.price), bill: placeBill('trackOffice', f) }; }
  /** Buy it. Returns null, or why not. */
  build() {
    const { money, stores } = this.world, p = this.price();
    if (this.built) return 'taken';
    if (this.locked) return 'locked';
    const why = money.can(p.money) ? stores.short(p.bill) : 'money'; if (why) return why;
    money.book('build', -p.money); stores.take(p.bill); this.built = true; this.why = ''; return null;
  }
  /** Set a condition; false if it is not one of the choices. */
  set(what, v) {
    if (what === 'on') this.on = !!v;
    else if (what === 'stage' ? [1, 2, 3].includes(v) : ['least', 'keep'].includes(what) && O[what].includes(v)) this[what] = v;
    else return false;
    return true;
  }

  // ---- sending trains ----
  step(w) { if (this.built && w.tick % EVERY === 0) { this.giveUp(); if (this.on) this.send(); } }

  /** Trains it sent that stand behind another, or have no way: off the job. */
  giveUp() {
    const w = this.world; for (const [k, t] of this.later) if (t <= w.tick) this.later.delete(k);
    for (const tr of w.trains.all()) {
      if (!tr.sent || !tr.job.size) continue;
      tr.sent = w.storage.has(tr) ? tr.sent + EVERY : tr.v === 0 && !tr.hold && !tr.depotRun && tr.behind && !w.repair.spot(tr) ? tr.sent + EVERY : 1;
      if (tr.sent > STUCK || (tr.lost && tr.v === 0 && !tr.depotRun && !w.repair.spot(tr))) { for (const k of tr.job.keys()) this.later.set(k, w.tick + LATER); w.repair.clear(tr); }
    }
  }
  /** Repair trains that can go now. */
  free() {
    const T = this.world.trains;
    return T.all().filter(tr => canRepair(tr) && (hasCrane(tr) || T.list.has(tr.id)) && tr.gang && !tr.drive && !tr.job.size && !tr.broke && !tr.limp && !(tr.hold && !T.inDepot(tr)) && !['visit', 'shed'].includes(tr.depotRun));
  }
  /** Worn stretches that meet the conditions, worst first: [[piece keys, from the worst piece out]]. */
  stretches() {
    const w = this.world, taken = new Set(), at = new Map(), out = [], seen = new Set(), W = w.map.w;
    for (const tr of w.trains.all()) { for (const k of tr.job.keys()) taken.add(k); if (tr.v === 0 && w.trains.list.has(tr.id)) for (const q of tr.path) taken.add(w.trains.key(q.x, q.y, q.p)); }      // not where a train stands
    const worst = [];
    for (const k of w.wear.tonnes.keys()) {
      const v = w.wear.of(k); if (v < TOO || taken.has(k) || this.later.has(k)) continue;
      const [x, y] = Wear.piece(w, k), t = y * W + x; if (at.has(t)) at.get(t).push(k); else at.set(t, [k]);
      if (w.wear.stageOf(v) >= this.stage) worst.push([v, k]);
    }
    worst.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [, first] of worst) {
      if (seen.has(first)) continue;
      const list = [first]; seen.add(first); let n = 0;
      for (let i = 0; i < list.length; i++) {
        const [x, y] = Wear.piece(w, list[i]); if (w.wear.stage(list[i]) >= this.stage) n++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const k of at.get((y + dy) * W + x + dx) || []) if (list.length < MOST && !seen.has(k)) { seen.add(k); list.push(k); }
      }
      if (n >= this.least) out.push(list);
    }
    return out;
  }
  /** Worn pieces that count, not yet in a job (for the panel). */
  waiting() { let n = 0; for (const k of this.world.wear.tonnes.keys()) if (this.world.wear.stage(k) >= this.stage && !this.world.repair.by(k)) n++; return n; }

  send() {
    const w = this.world, s = w.wear.stages; let n = 0; for (let i = this.stage; i <= 3; i++) n += s[i];
    this.why = 'none'; if (n < this.least) return;
    if (!w.trains.all().some(tr => canRepair(tr) && tr.gang)) { this.why = 'train'; return; }
    let free = this.free(); if (!free.length) { this.why = 'busy'; return; }
    let left = w.stores.have.iron - this.keep; for (const tr of w.trains.all()) left -= w.repair.need(tr);       // what others need is spoken for
    for (const list of this.stretches().slice(0, 3)) {
      let iron = 0, count = 0, k = 0; for (; k < list.length && iron + w.repair.iron(list[k]) <= left; k++) { iron += w.repair.iron(list[k]); if (w.wear.stage(list[k]) >= this.stage) count++; }
      if (count < this.least) { this.why = 'iron'; continue; }
      const keys = list.slice(0, k), goals = keys.map(key => { const [x, y, p] = Wear.piece(w, key); return { x, y, p }; }), g = goals[0];
      const far = tr => { const h = tr.path[tr.path.length - 1]; return Math.hypot(h.x - g.x, h.y - g.y); };
      const go = free.sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, 3).find(tr => w.repair.reaches(tr, goals));
      if (!go) { this.why = 'way'; for (const key of keys) this.later.set(key, w.tick + LATER / 2); continue; }
      const home = go.orders.length ? 0 : w.trains.inDepot(go)?.id || go.home || (go.depotRun === 'stay' && go.depotTo) || 0;      // from storage, or standing in a depot: it goes back there after
      for (const key of keys) w.repair.add(go, key);
      go.sent = 1; go.home = home; left -= iron; this.why = ''; free = free.filter(tr => tr !== go); if (!free.length) return;
    }
  }

  export() { const { built, on, stage, least, keep, mended } = this; return { built, on, stage, least, keep, mended, later: [...this.later] }; }
  import(o) {
    if (!o || !Number.isInteger(o.mended) || !Array.isArray(o.later) || !this.set('stage', o.stage) || !this.set('least', o.least) || !this.set('keep', o.keep)) throw new Error('its track office is damaged');
    this.built = !!o.built; this.on = !!o.on; this.mended = o.mended; this.later = new Map(o.later);
  }
}
