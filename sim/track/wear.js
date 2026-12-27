// Track wear (PLAN §26.6): every train wears the pieces it runs over by its weight (`life` tonnes
// wear a piece out; slower in a long game). Worn track slows trains down, in three stages, and looks
// rusty and weedy; it never closes. New track starts fresh; a repair train makes it good again
// (sim/rail/repair.js). Kept per piece: tonnes run over it, by the trains' piece key.
import { TRACK } from '../data.js';

const KMH = 1 / 3.6;

export class Wear {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.tonnes = new Map();                 // piece key -> tonnes that ran over it
    this.stages = [0, 0, 0, 0];              // worn pieces in each stage (0: not counted)
    world.track.looks = (x, y) => this.looks(x, y);
    world.track.onChange(tiles => this.lifted(tiles));
  }
  /** Piece key -> [x, y, p]. */
  static piece(world, key) { const p = key % 12, t = (key - p) / 12, W = world.map.w; return [t % W, (t - t % W) / W, p]; }

  /** 0 (new) .. 1 (worn out). */
  of(key) { return Math.min(1, (this.tonnes.get(key) || 0) / TRACK.life); }
  stageOf(wear) { let s = 0; while (s < 3 && wear >= TRACK.from[s]) s++; return s; }
  stage(key) { return this.stageOf(this.of(key)); }
  /** The speed limit of a piece by its wear (m/s), or Infinity. */
  limit(key) { const s = this.tonnes.size ? this.stage(key) : 0; return s ? TRACK.kmh[s - 1] * KMH : Infinity; }

  /** Set a piece's tonnes; its tile is drawn again when it changes stage. */
  set(key, t) {
    const a = this.stage(key);
    if (t > 0) this.tonnes.set(key, Math.round(t * 10) / 10); else this.tonnes.delete(key);
    const b = this.stage(key);
    if (a === b) return;
    if (a) this.stages[a]--; if (b) this.stages[b]++;
    const [x, y] = Wear.piece(this.world, key); this.world.map.changed(x - 1, y - 1, x + 1, y + 1);
  }
  /** A train of t tonnes comes onto piece q. */
  pass(q, t) { const key = this.world.trains.key(q.x, q.y, q.p); this.set(key, Math.min(TRACK.life, (this.tonnes.get(key) || 0) + t * this.world.money.pacing * this.world.upgrades.wear)); }

  /** Stages of the pieces on a tile, two bits each (track.area: the drawing). */
  looks(x, y) { let v = 0; if (this.tonnes.size) for (let p = 0; p < 12; p++) v |= this.stage(this.world.trains.key(x, y, p)) << (p * 2); return v; }
  /** Pieces that are gone take their wear with them. */
  lifted(tiles) {
    if (!tiles || !this.tonnes.size) return;
    for (const [x, y] of tiles) for (let p = 0, bits = this.world.track.bitsAt(x, y); p < 12; p++) if (!(bits & (1 << p))) { const k = this.world.trains.key(x, y, p); if (this.tonnes.has(k)) this.set(k, 0); }
  }
  /** What lies on these pieces ([{ x, y, p }]), to put back when lifting them is undone. */
  note(pieces) { return pieces.map(q => this.world.trains.key(q.x, q.y, q.p)).filter(k => this.tonnes.has(k)).map(k => [k, this.tonnes.get(k)]); }
  restore(list) { for (const [k, t] of list) this.set(k, t); }

  export() { return [...this.tonnes].sort((a, b) => a[0] - b[0]); }
  import(list) {
    if (!Array.isArray(list)) throw new Error('its track wear is damaged');
    for (const [k, t] of list) { if (!Number.isInteger(k) || !Number.isFinite(t)) throw new Error('its track wear is damaged'); this.set(k, t); }
  }
}
