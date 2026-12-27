// Coal is a resource (PLAN §125): engines burn what is in the company's store, and nothing is bought by itself.
// - A train at a place with coal (a depot, a station but a halt, a coal stage) that can't reach the next such place with what is in its bunker, and nothing in store,
//   waits there. What the way takes it knows from its last rounds: `hauls`, what it burnt from each place to the next, the last two times.
// - One that runs dry on the way stands still. As soon as there is a tonne in store a crew brings it from the nearest depot (rescue.js), without a bill.
// - Those that wait longest come first; as long as anyone waits, the others go on with what they have.
// - `lasts`: for how many months the store will do, and three calls to the player in time (`count` goes up by one each time; the interface looks at that).
// Per train: nocoal (the step since which it waits, 0: it doesn't), from (the place it last called at), burnt (t since), hauls ({ place: [t, t] }).
import { UPKEEP as U, STOCK } from '../data.js';
import { isYard } from './yardplan.js';
import { callCrew } from './rescue.js';
import { AGAIN } from './orders.js';
import { hasCrane } from './repair.js';

const SPARE = 1.25, KEEP = 24, CAN = 1, NONE = 0.05, EVERY = 10, QUIET = 6000;      // CAN: what the crew brings (t); QUIET: steps at the start without the first two calls
export const SOON = [6, 2], REARM = [9, 4, 20];      // months left at which the player is told, and above which he may be told again (the last: tonnes)
export const freshCoal = () => ({ nocoal: 0, from: '', burnt: 0, hauls: {} });

export class Coaling {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.told = [false, false, false]; this.count = [0, 0, 0]; this.line = { tick: -1, id: 0 }; }

  /** The place with coal where train tr stands, or ''. */
  place(tr) {
    const w = this.world, d = w.trains.inDepot(tr); if (d) return `d${d.id}`;
    const s = w.stations.list.get(tr.station); if (s && s.cls !== 'halt') return `s${s.id}`;
    return w.lineside.list.get(tr.served)?.type === 'coal' ? `l${tr.served}` : '';
  }
  /** What it needs in its bunker now to reach the next place from the one it called at last (t): what that way took, less what it has burnt of it. */
  need(tr) {
    const cap = STOCK.locos[tr.loco].bunker, all = Object.values(tr.hauls), t = tr.hauls[tr.from] || all.flat(); if (hasCrane(tr) || !t.length) return cap * U.topUp;
    return Math.max(0, Math.min(cap * 0.95, Math.max(...t) * SPARE) - tr.burnt);
  }
  /** It has come to place `key`: what the way took is noted. A depot between two stations doesn't end a way: a train that turns round there may next time go straight on. */
  came(tr, key) {
    if (key[0] === 'd' && tr.from && tr.from[0] !== 'd') return;
    if (tr.from && tr.burnt > 0.001) { const h = tr.hauls[tr.from] || []; delete tr.hauls[tr.from]; tr.hauls[tr.from] = [...h, tr.burnt].slice(-2); const ks = Object.keys(tr.hauls); if (ks.length > KEEP) delete tr.hauls[ks[0]]; }
    tr.from = key; tr.burnt = 0;
  }
  /** May train tr take coal now? Not before those that wait longer. */
  turn(tr) {
    const w = this.world, l = this.line;
    if (l.tick !== w.tick) { let best = null; for (const t of w.trains.all()) if (this.waits(t) && (!best || t.nocoal < best.nocoal || (t.nocoal === best.nocoal && t.id < best.id))) best = t; l.tick = w.tick; l.id = best ? best.id : 0; }
    return !l.id || l.id === tr.id;
  }
  /** Is it waiting for coal, on the line or to come out of storage? */
  waits(t) { return t.nocoal > 0 && !t.hold && !(t.broke > 0) && (this.world.storage.has(t) ? t.out : !this.world.orders.idle(t)); }

  /** Standing still: does it stay because it has too little coal? Takes what there is in store first. */
  stays(tr) {
    const w = this.world, dry = tr.coal <= 0; if (w.orders.idle(tr)) { tr.nocoal = 0; return false; }
    if (!dry && (tr.drive || tr.depotRun === 'stay' || tr.coal >= this.need(tr))) { tr.nocoal = 0; return false; }
    const at = this.place(tr); if (!at && !dry) { tr.nocoal = 0; return false; }
    if (this.turn(tr)) {
      if (at) { w.upkeep.fill(tr, 1); if (tr.coal >= this.need(tr) || (tr.drive && tr.coal > 0)) { tr.nocoal = 0; return false; } }
      else if (w.stores.have.coal / w.money.costs >= CAN) { callCrew(w, tr, w.stores.fuel(CAN)); return true; }
    }
    tr.nocoal ||= w.tick + 1; const s = w.stations.list.get(tr.station);
    if (s && !isYard(s.cls) && tr.calling && !tr.drive) { tr.wait = AGAIN; w.trains.callAt(tr, s, false); }      // meanwhile people get on and off
    return true;
  }
  /** The crew has put its coal in the bunker. */
  brought(tr) { tr.coal += tr.rescue.coal; tr.rescue = null; tr.nocoal = 0; if (tr.orders.length && !tr.depotRun && !tr.drive) { tr.depotRun = 'visit'; this.world.orders.replan(tr); } }
  /** A stored train that is to come out: true if it has coal enough for the road, or gets it now. */
  ready(tr) {
    const cap = STOCK.locos[tr.loco].bunker; if (tr.coal < cap * U.coal.depotBelow && this.turn(tr)) this.world.upkeep.fill(tr, 1);
    const ok = tr.coal >= cap * U.topUp; if (ok) tr.nocoal = 0; else tr.nocoal ||= this.world.tick + 1; return ok;
  }

  // ---- the company ----
  /** Months the coal in store will do: by what the engines took in the last three, less what lines brought; before they took any, by their bunkers. Infinity: nothing runs, or lines bring enough. */
  lasts() {
    const w = this.world, S = w.stores; if (w.real) return Infinity; let bunkers = 0; for (const t of w.trains.list.values()) if (!w.orders.idle(t) && !t.hold) bunkers += STOCK.locos[t.loco].bunker; if (!bunkers) return Infinity;
    if (S.have.coal < NONE) return 0; const ms = S.months.slice(-3), sum = f => ms.reduce((n, e) => n + e[f].coal, 0), out = sum('out'), use = (out > 0 ? out / ms.length : bunkers * U.coal.month * w.money.costs) - (ms.length ? sum('in') / ms.length : 0);
    return use > 0 ? S.have.coal / use : Infinity;
  }
  /** 0: enough; 1: for less than six months; 2: less than two; 3: none left. */
  level() { const m = this.lasts(); return m === 0 ? 3 : m < SOON[1] ? 2 : m < SOON[0] ? 1 : 0; }
  step(w) { if (w.tick % EVERY === 0) this.look(); }
  look() {
    const w = this.world, m = this.lasts(), l = this.level(), T = this.told; if (w.real) return;
    REARM.forEach((r, i) => { if (i < 2 ? m > r : w.stores.have.coal >= r) T[i] = false; });
    if (!l || T[l - 1] || (l < 3 && w.tick < QUIET)) return; for (let i = 0; i < l; i++) T[i] = true; this.count[l - 1]++;
  }
  /** No coal, no money for ten tonnes and nothing more to borrow: then the starting supplies may be sold (§125.4). */
  broke() { const { stores: S, money: m, real } = this.world; return !real && S.have.coal < NONE && m.loan >= m.loanMax && m.cash < S.quote('coal', 10); }

  export() { return { told: [...this.told] }; }
  import(o) { if (!Array.isArray(o?.told) || o.told.length !== 3 || o.told.some(t => typeof t !== 'boolean')) throw new Error('what was told about coal is damaged'); this.told = [...o.told]; }
}
