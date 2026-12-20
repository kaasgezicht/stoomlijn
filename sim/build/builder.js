// Building on the world: one pipeline for every tool (PLAN §4.3). build() checks the plan again,
// then moves the earth (the moved land turns to bare earth), clears trees and rocks, and lays the
// pieces; demolish() lifts the track on one tile with a partial refund (the tiles of one drag
// share an undo entry). Both can be undone, newest first. The undo list is not saved; trains
// (D2) will close it for track they have used.
import { checkPlan, piecesOn } from './plan.js';
import { COSTS } from './costs.js';
import { FLAG, GROUND } from '../map.js';
import { PIECES } from '../track/bits.js';

export const UNDO_DEPTH = 20;

export class Builder {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.undoList = [];
    this.spent = 0;                  // shown only, until money arrives (D4)
  }

  get track() { return this.world.track; }
  check(pieces) { return checkPlan(this.track, pieces); }

  /** Build a plan. Returns the check; nothing changes unless it is green or amber. */
  build(pieces) {
    const r = this.check(pieces);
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
      this.track.lay(q.x, q.y, q.p, q.za, q.zb);
    }
    this.spent += r.cost.total;
    this.push({ kind: 'build', pieces: pieces.map(q => ({ ...q })), corners: r.earth.corners, flags, ground, cost: r.cost.total });
    return r;
  }

  /**
   * Lift every piece on tile (x, y). Returns the refund, or null if there was no track.
   * group: tiles demolished with the same group key in a row (one drag) make one undo entry.
   */
  demolish(x, y, group = null) {
    const pieces = piecesOn(this.track, x, y);
    if (!pieces.length) return null;
    for (const q of pieces) this.track.remove(q.x, q.y, q.p);
    const refund = this.refundOf(pieces);
    this.spent -= refund;
    const top = this.undoList[this.undoList.length - 1];
    if (group !== null && top?.kind === 'demolish' && top.group === group) { top.pieces.push(...pieces); top.refund += refund; }
    else this.push({ kind: 'demolish', pieces, refund, group });
    return refund;
  }

  refundOf(pieces) { return Math.round(pieces.reduce((s, q) => s + COSTS.track * PIECES[q.p].len, 0) * COSTS.refund); }

  /** What demolishing tile (x, y) would lift and return: { pieces, refund }. */
  demolishInfo(x, y) { const pieces = piecesOn(this.track, x, y); return { pieces: pieces.length, refund: this.refundOf(pieces) }; }

  push(a) { this.undoList.push(a); if (this.undoList.length > UNDO_DEPTH) this.undoList.shift(); }
  get canUndo() { return this.undoList.length > 0; }

  /** Undo the newest build or demolition. Returns its kind, or null. */
  undo() {
    const a = this.undoList.pop();
    if (!a) return null;
    const m = this.world.map, vw = m.vw;
    if (a.kind === 'build') {
      for (const q of [...a.pieces].reverse()) this.track.remove(q.x, q.y, q.p);
      for (const [t, f] of a.flags) m.setFlags(t % m.w, (t - t % m.w) / m.w, f);
      for (const [t, g] of a.ground) m.setGround(t % m.w, (t - t % m.w) / m.w, g);
      for (const [i, old] of a.corners) m.setCorner(i % vw, (i - i % vw) / vw, old);
      this.spent -= a.cost;
    } else {
      for (const q of a.pieces) this.track.lay(q.x, q.y, q.p, q.za, q.zb);
      this.spent += a.refund;
    }
    return a.kind;
  }
}
