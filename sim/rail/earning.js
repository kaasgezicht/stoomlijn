// Trains that run, or stand, for nothing (PLAN §124.2). stuck.js asks it once a second; it only tells and is not saved: after loading a month counts anew.
// - unpaid(tr): a train with a route that has earned nothing for a month since its last arrival with money, after a whole round at least: { reason, other, station } or null.
//   Not on a map without villages and works, not while a repair engine mends the line it needs, nor one the player stopped or drives, nor one on its way to a depot, that failed or mends track.
// - pairs(): trains that send each other back: they have turned back three times for each other, each time within 40 tiles of where that train did before, and neither has reached another station since.
//   Calling at the same station again is not getting on.
import { TICKS_PER_MONTH } from '../clock.js';
import { suits } from './allstops.js';
import { isYard } from './yardplan.js';
import { canRepair } from './repair.js';
import { stops } from './orders.js';

export const MONTH = TICKS_PER_MONTH, TIMES = 3, AREA = 40, LONGEST = 4;       // LONGEST: months without a call after which even a train on the move is told of
const MAKES = ['sawmill', 'coalmine', 'ironmine'];

/** The station a stop of a route leads through without calling (a via point on its track, or "Drive through"), or null. */
export function throughOf(w, o) { return o.via ? w.stations.stationAt(o.via[0], o.via[1]) || null : stops(o) ? null : w.stations.list.get(o.id) || null; }

export class Earning {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.notes = new Map(); this.paid = new Map(); this.bare = false; }      // paid: train id -> the step it last earned (money.js)
  /** Train tr turns back because of train `other` (orders.js). */
  turnsBack(tr, other) {
    const n = this.note(tr), h = tr.path.at(-1); if (!other) return;
    n.back = [...n.back.filter(b => b.other === other && Math.hypot(b.x - h.x, b.y - h.y) <= AREA), { other, x: h.x, y: h.y }].slice(-TIMES);
  }
  note(tr) {
    const w = this.world, key = `${w.graph.version}|${tr.wagons}|${tr.orders.map(o => `${o.id},${o.mode},${o.via || ''}`).join(';')}`; let n = this.notes.get(tr.id);
    if (!n) this.notes.set(tr.id, n = { key, since: w.tick, calls: 0, at: tr.station, last: tr.station, back: [] });
    if (n.key !== key) Object.assign(n, { key, since: w.tick, calls: 0, back: [] });                // the player has changed something: count anew
    return n;
  }
  /** Once a second: who called where, who earned. */
  look() {
    const w = this.world, T = w.trains.list, sites = w.map.sites; this.bare = !sites?.villages?.length && !sites?.industries?.length; for (const m of [this.notes, this.paid]) for (const id of m.keys()) if (!T.has(id)) m.delete(id);
    for (const tr of T.values()) {
      const n = this.note(tr), p = this.paid.get(tr.id) ?? 0; if (p > n.since) { n.since = p; n.calls = 0; }
      if (tr.station && tr.station !== n.at) {
        n.calls++;
        if (tr.station !== n.last) { n.last = tr.station; n.back = []; for (const o of this.notes.values()) o.back = o.back.filter(b => b.other !== tr.id); }
      }
      n.at = tr.station; if (this.excused(tr) || this.mended(tr)) { n.since = w.tick; n.calls = 0; }
    }
  }
  excused(tr) { return this.bare || tr.hold || !!tr.drive || !!tr.rescue || tr.broke > 0 || tr.depotRun !== '' || tr.job.size > 0 || canRepair(tr) || !tr.orders.some(stops); }

  /** Does it wait for a repair engine at work, itself or behind others? That is as it should be, unless the engine lacks iron. */
  mended(tr) { const T = this.world.trains.list; for (let o = T.get(tr.behind), n = T.size; o && n--; o = T.get(o.behind)) if (o.job.size) return this.world.repair.state(o) !== 'iron'; return false; }
  restart(id) { const n = this.notes.get(id); if (n) { n.since = this.world.tick; n.calls = 0; } }
  /** Why train tr earns nothing, once it has earned nothing for long enough; else null. still: for how many steps it has stood. */
  unpaid(tr, still = 0) {
    const w = this.world, n = this.notes.get(tr.id), long = n && !this.excused(tr) ? w.tick - n.since : 0; if (long < MONTH) return null;
    if (n.calls < tr.orders.filter(stops).length && still < MONTH / 3 && long < LONGEST * MONTH) return null;        // on its first round still: a long line is not a fault
    const has = f => tr.orders.map(o => f(o)).find(Boolean), real = new Set(tr.orders.filter(stops).map(o => o.id)), ss = [...real].map(id => w.stations.list.get(id)).filter(Boolean);
    const past = has(o => { const s = throughOf(w, o); return s && !real.has(s.id) && suits(tr.wagons, s) ? s : null; }), say = (reason, more = {}) => ({ reason, other: 0, station: past?.id || 0, ...more });
    if (still >= MONTH / 3 && !tr.calling && (tr.atRed || tr.behind)) return say('waits', { other: w.trains.list.has(tr.behind) ? tr.behind : 0, station: 0 });
    if (real.size === 1) return say('one'); if (past) return say('through');
    const o = tr.orders[tr.at]; if (tr.calling && o?.mode === 'full' && still >= MONTH / 3) return say('full', { station: o.id });
    const people = ss.filter(s => !isYard(s.cls) && suits(tr.wagons, s)), goods = ss.filter(s => isYard(s.cls) && suits(tr.wagons, s) && MAKES.includes(w.industries.get(s.ind)?.type));
    return say(people.some(s => w.passengers.waitingAt(s.id) >= 1) || goods.some(s => w.industries.bundles(w.industries.get(s.ind)) >= 1) ? 'other' : people.length ? 'people' : 'goods');
  }

  /** [[both, the lower id first], the one that turned back, the one it did it for], each pair once. */
  pairs() {
    const T = this.world.trains.list, out = [], seen = new Set(), times = (id, o) => (this.notes.get(id)?.back[0]?.other === o ? this.notes.get(id).back.length : 0);
    for (const [id, n] of this.notes) {
      const o = n.back[0]?.other; if (!o || !T.has(id) || !T.has(o) || times(id, o) + times(o, id) < TIMES) continue;
      const both = [id, o].sort((a, b) => a - b), k = both.join(); if (!seen.has(k)) { seen.add(k); out.push([both, id, o]); }
    }
    return out;
  }
}
