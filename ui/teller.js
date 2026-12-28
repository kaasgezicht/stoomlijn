// The messages under the top bar, one at a time (S5, PLAN §118.3): what a player hears once (a stage that opened, a store that runs low, worn track, the track office),
// trouble, and news. What is heard once keeps its full time and comes first; trouble stays at least a moment, news gives way to whatever comes. News that has waited too long is left out (it stands under Messages). Times are the caller's (ms).
import { T } from './strings.js';
import { stageText } from './upgrades.js';
import { callText } from './coal.js';

const RANK = { swapped: 0, stage: 0, low: 1, worn: 1, office: 1, trouble: 2, poor: 2.5, news: 3 }, ONCE = ['swapped', 'stage', 'low', 'poor', 'worn', 'office'], HOLD = 4000, STALE = 20000;

export class Teller {
  /** @param {(m: { kind, text, ms, tap, good, button }) => void} show */
  constructor(show, hide = () => {}) { this.show = show; this.hide = hide; this.queue = []; this.cur = null; this.until = 0; }
  tell(m, now) { this.queue.push({ ms: 12000, tap: null, good: false, ...m, at: now }); }
  tick(now) {
    if (this.cur?.still && !this.cur.still()) { this.cur = null; this.hide(); }                       // no longer true: gone
    this.queue = this.queue.filter(m => !m.still || m.still());
    if (this.cur && now < this.until) return; this.cur = null;
    this.queue = this.queue.filter(m => m.kind !== 'news' || now - m.at < STALE); if (!this.queue.length) return;
    const m = this.queue.reduce((a, b) => (RANK[b.kind] < RANK[a.kind] ? b : a)); this.queue.splice(this.queue.indexOf(m), 1);
    this.cur = m; this.until = now + (ONCE.includes(m.kind) ? m.ms : m.kind === 'trouble' ? HOLD : 0); this.show(m);
  }
  /** The player tapped it away. */
  closed() { this.cur = null; }
  /** Another game. */
  clear() { this.queue = []; this.cur = null; }
  /** Is something shown that is heard once? A card steps aside for it. */
  get busy() { return !!this.cur && ONCE.includes(this.cur.kind); }
}

/** What has become true since the last look in this game: messages for tell(). */
export class Once {
  constructor() { this.w = null; }
  look(w) {
    const same = this.w === w, had = this.had, stages = w.news.list.filter(e => e.kind === 'stage'), now = this.had = { worn: w.wear.stages.some(n => n > 0), office: !w.office.locked, low: new Set(w.stores.warned), coal: [...w.coaling.count], poor: w.books.calls, stage: w.news.count }; this.w = w; if (!same) return w.swapped ? [{ kind: 'swapped', text: T.rail.swapped(w.swapped), ms: 14000 }] : [];      // an older save: its trains have the wagons of now (PLAN §123)
    const out = stages.filter(e => e.n > had.stage).map(e => ({ kind: 'stage', id: e.name, text: stageText(e.name, e.level), ms: 9000, good: true }));
    for (const k of now.low) if (!had.low.has(k)) out.push({ kind: 'low', id: k, text: T.good.low(k), ms: 9000 });
    const coal = callText(w, had.coal); if (coal) out.push({ kind: 'low', id: 'coal', text: coal, ms: 12000, still: () => w.coaling.level() > 0 });
    if (now.poor > had.poor) out.push({ kind: 'poor', text: T.wrong.poor, ms: 10000, still: () => w.books.dry > 0 });
    if (now.worn && !had.worn) out.push({ kind: 'worn', text: T.repair.first, ms: 8000 }); if (now.office && !had.office) out.push({ kind: 'office', text: T.depot.unlocked, ms: 7000 });
    return out;
  }
}
