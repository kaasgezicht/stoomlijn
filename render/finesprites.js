// The sprites for the closest zoom (PLAN §69): made by a worker from the recipes when first needed, kept in a cache of at
// most 48 MB, the longest unseen go first. The headings either side are made ahead, so that in a curve the next one is
// there; until it is, the nearest one that is there is used, and before any is, the caller shows the baked sprite.
import { HEADINGS, headingOf, bytesOf } from './finemake.js';
import { DETAILED } from '../models/detailed.js';
import { stampedInit } from '../workers/load.js';

const NEAR = 3;                              // headings a sprite may be off while the right one is being made

export class FineSprites4 {
  constructor({ budgetMB = 48, worker = null } = {}) {
    this.budget = budgetMB * 1048576; this.bytes = 0; this.made = new Map(); this.want = new Map(); this.now = 0; this.busy = null; this.ready = false; this.worker = worker; this.start = !worker; this.stats = { made: 0, ms: 0 };
    this.onArrive = () => {};
    if (worker) this.listen();
  }
  listen() {
    this.worker.onmessage = ({ data: d }) => {
      if (d.ready) this.ready = true;
      else {
        this.busy = null; const bytes = bytesOf(d.made), key = `${d.name} ${d.k}`; this.made.set(key, { ...d.made, bytes, used: this.now }); this.bytes += bytes; this.stats.made++; this.stats.ms += d.ms; this.evict(); this.onArrive();
      }
      this.pump();
    };
  }
  /** A new picture of the screen begins: what was asked for before and not again is dropped. */
  frame() { this.now++; for (const [k, q] of this.want) if (q.at < this.now - 2) this.want.delete(k); this.pump(); }
  has(name) { return !!DETAILED[name]; }
  ask(name, k, prio) { const key = `${name} ${k}`; if (!this.made.has(key) && key !== this.busy) this.want.set(key, { name, k, prio, at: this.now }); }
  /** The sprite of a model at heading th (radians), { spr, ground, shade, th }, or null. */
  get(name, th) {
    if (!DETAILED[name]) return null;
    if (this.start) { this.start = false; this.open(); }
    const k = headingOf(th), at = d => (k + d + HEADINGS) % HEADINGS;
    this.ask(name, k, 0); for (const d of [1, -1, 2, -2]) this.ask(name, at(d), Math.abs(d));
    for (let d = 0; d <= NEAR; d++) for (const q of d ? [at(d), at(-d)] : [k]) { const m = this.made.get(`${name} ${q}`); if (m) { m.used = this.now; return m; } }
    return null;
  }
  open() {
    if (typeof Worker === 'undefined') return;
    const init = stampedInit('./render/finemake.js'); this.worker = new Worker(new URL(init.map['./workers/sprite.worker.js'] || './workers/sprite.worker.js', init.base), { type: 'module' });
    this.listen(); this.worker.postMessage({ init });
  }
  pump() {
    if (!this.ready || this.busy || !this.want.size) return;
    let best = null; for (const [key, q] of this.want) if (!best || q.prio < best[1].prio) best = [key, q];
    this.want.delete(best[0]); this.busy = best[0]; this.worker.postMessage({ name: best[1].name, k: best[1].k });
  }
  evict() {
    if (this.bytes <= this.budget) return;
    for (const [key, m] of [...this.made].sort((a, b) => a[1].used - b[1].used)) { if (this.bytes <= this.budget * 0.9 || m.used >= this.now) break; this.made.delete(key); this.bytes -= m.bytes; }
  }
  info() { return { fine: this.made.size, fineMB: +(this.bytes / 1048576).toFixed(1), fineWanted: this.want.size + (this.busy ? 1 : 0), fineMs: this.stats.made ? Math.round(this.stats.ms / this.stats.made) : 0 }; }
}
