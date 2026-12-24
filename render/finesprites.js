// The sprites for 2x, the store (2 pixels a unit) and the closest zoom (4; PLAN §69, §73): made by a worker from the recipes when first needed, kept in a cache of at
// most 48 MB, the longest unseen go first. The headings either side are made ahead, so that in a curve the next one is
// there; until it is, the nearest one that is there is used, and before any is, the caller shows the baked sprite.
import { headingsAt, headingOf, turnsOf, bytesOf } from './finemake.js';
import { DETAILED } from '../models/detailed.js';
import { partOf } from '../models/parts.js';
import { stampedInit } from '../workers/load.js';

const NEAR = 3, LATE = 30, AHEAD = 0.6;                    // headings a sprite may be off while the right one is being made; pictures of the screen a wish lasts; part of the memory that sprites made ahead may take

export class FineSprites {
  constructor({ budgetMB = 48, worker = null, workers = 1 } = {}) {
    this.budget = budgetMB * 1048576; this.bytes = 0; this.made = new Map(); this.want = new Map(); this.now = 0; this.busy = new Set(); this.pool = []; this.workers = workers; this.start = !worker; this.stats = { made: 0, ms: 0 };
    this.onArrive = () => {};
    if (worker) this.listen(worker);
  }
  listen(worker) {
    const slot = { worker, ready: false, busy: false }; this.pool.push(slot);
    worker.onmessage = ({ data: d }) => {
      if (d.ready) slot.ready = true;
      else {
        slot.busy = false; const bytes = bytesOf(d.made), key = `${d.name} ${d.S} ${d.k}`; this.busy.delete(key); Object.assign(d.made.spr, { th: d.made.th, shade: d.made.shade }); this.made.set(key, { ...d.made, bytes, used: this.now }); this.bytes += bytes; this.stats.made++; this.stats.ms += d.ms; this.evict(); this.onArrive();
      }
      this.pump();
    };
  }
  /** A new picture of the screen begins: what was asked for before and not again is dropped; of the world alone (`far`: at 1x it shows none of these) only what it
   *  asked for ahead: the store asks no more than when its pictures turn. */
  frame(far = false) { this.now++; for (const [k, q] of this.want) if ((!far || q.prio >= 5) && q.at < this.now - (q.S < 4 ? LATE : 2)) this.want.delete(k); this.pump(); }
  has(name) { return !!(DETAILED[name] || partOf(name)); }
  ask(name, k, prio, S = 4) { const key = `${name} ${S} ${k}`; if (!this.made.has(key) && !this.busy.has(key)) this.want.set(key, { name, k, S, prio, at: this.now }); }
  /** The sprite of a model at heading th (radians), { spr, ground, shade, th }, or null. */
  get(name, th, S = 4) {
    if (!this.has(name)) return null;
    this.open(); if (partOf(name)) return this.part(name, th, S);
    const n = headingsAt(S), k = headingOf(th, n), at = d => (k + d + n) % n;
    this.ask(name, k, 0, S); for (const d of S < 4 ? [1, -1] : [1, -1, 2, -2]) this.ask(name, at(d), Math.abs(d), S);
    this.pump(); return this.peek(name, th, S);                                // (in the store nothing else starts it)
  }
  /** What to show of a model in a frame of `res` pixels a unit: { made: that for 4x, fine: the pixels of that for 2x }, both null: only the baked one. */
  shown(name, th, res) {
    const made = res > 2 ? this.get(name, th, 4) : null, two = made || res <= 1 ? null : res > 2 ? this.peek(name, th, 2) : this.get(name, th, 2);
    return { made, fine: two?.spr || null, two };
  }
  /** The view moves on: no more work on what may never be seen. */
  hurry() { for (const [k, q] of this.want) if (q.prio >= 5) this.want.delete(k); }
  /** Is there room to make sprites that may never be seen? */
  get room() { return this.bytes < this.budget * AHEAD; }
  /** Make the sizes either side of the one on the screen before they are needed, after all that is: with them there nothing changes in a zoom but its detail. */
  ahead(name, th, res, far = 0) {
    if (!this.has(name) || !this.room) return;
    this.open(); for (const S of res > 2 ? [2] : [res * 2]) { const k = headingOf(th, turnsOf(name, S)); if (!this.exact(name, k, S)) this.ask(name, k, 5 + far, S); }
  }
  /** The best sprite there is of a part of a station (m.S says how fine), those for 2x made first; null: none yet. later: not needed at once (another step of
   *  a movement); it comes after what is on the screen now, with the spare headings of trains. */
  part(name, th, S = 4, later = 0) {
    this.open(); const k = headingOf(th, turnsOf(name, S)), two = this.exact(name, k, 2), four = S === 4 ? this.exact(name, k, 4) : null;
    if (!four) { if (!two) this.ask(name, k, 0.5 + later, 2); else if (S === 4) this.ask(name, k, 0.8 + later, 4); this.pump(); }
    return four || two;
  }
  /** The same if it is there already, without asking for it. */
  peek(name, th, S = 4) {
    const n = headingsAt(S), k = headingOf(th, n), at = d => (k + d + n) % n;
    for (let d = 0; d <= NEAR; d++) for (const q of d ? [at(d), at(-d)] : [k]) { const m = this.made.get(`${name} ${S} ${q}`); if (m) { m.used = this.now; return m; } }
    return null;
  }
  /** The sprite of a building at quarter turn k, S pixels a unit, if it is there. */
  exact(name, k, S) { const m = this.made.get(`${name} ${S} ${k}`); if (m) { m.used = this.now; m.S = S; } return m || null; }
  open() {
    if (!this.start || typeof Worker === 'undefined') return;
    this.start = false; const init = stampedInit('./render/finemake.js');
    for (let i = 0; i < this.workers; i++) { const w = new Worker(new URL(init.map['./workers/sprite.worker.js'] || './workers/sprite.worker.js', init.base), { type: 'module' }); this.listen(w); w.postMessage({ init }); }
  }
  dispose() { for (const s of this.pool) s.worker.terminate?.(); this.pool = []; this.made.clear(); this.want.clear(); this.bytes = 0; }
  pump() {
    for (const s of this.pool) {
      if (!s.ready || s.busy || !this.want.size) continue;
      let best = null; for (const [key, q] of this.want) if (!best || q.prio < best[1].prio) best = [key, q];
      this.want.delete(best[0]); this.busy.add(best[0]); s.busy = true; s.worker.postMessage({ name: best[1].name, k: best[1].k, S: best[1].S });
    }
  }
  evict() {
    if (this.bytes <= this.budget) return;
    for (const [key, m] of [...this.made].sort((a, b) => a[1].used - b[1].used)) { if (this.bytes <= this.budget * 0.9 || m.used >= this.now) break; this.made.delete(key); this.bytes -= m.bytes; }
  }
  info() { return { fine: this.made.size, fineMB: +(this.bytes / 1048576).toFixed(1), fineWanted: this.want.size + this.busy.size, fineMs: this.stats.made ? Math.round(this.stats.ms / this.stats.made) : 0 }; }
}
