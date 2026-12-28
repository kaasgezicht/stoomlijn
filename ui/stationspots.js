// Where the station tools can put one: those tiles of track light up in gold, as the depot's circles do (PLAN §85). Each
// tile is asked what a tap there would give (Stations.plan), a few per frame, those in view first; the answers are kept until track or
// stations change. For a yard's station the row beside each yard shows, also when no track lies there yet.
import { pxLine } from '../render/marks.js';
import { toScreen, pieceStrip } from '../render/ghost.js';
import { PIECES, DX, DY } from '../sim/track/bits.js';
import { TILE, LEVEL_Z } from '../sim/map.js';
import { canStand } from '../sim/rail/levelplan.js';
import { isYard } from '../sim/rail/yardplan.js';
import { STATION_CLASSES } from '../sim/data.js';

const BUDGET = 3, FILL = 'rgba(255, 208, 80, 0.38)', LINE = '#ffd24a', EMPTY = 'rgba(255, 208, 80, 0.14)';      // ms per frame spent asking

export class StationSpots {
  constructor() { this.world = null; this.rev = 0; }

  /** The tiles that may be asked: [x, y, their piece]. */
  collect(w, cls) {
    const out = [], tr = w.track;
    if (!isYard(cls)) { for (let t = 0; t < tr.bits.length; t++) if (tr.bits[t] && tr.bits[t] < 64 && !(tr.bits[t] & (tr.bits[t] - 1)) && !tr.bits1[t]) out.push([t % tr.w, (t - t % tr.w) / tr.w, Math.log2(tr.bits[t])]); return out; }
    for (const i of w.map.sites?.industries || []) {
      if (!STATION_CLASSES[cls].industries.includes(i.type) || w.stages.waits(i.type) || [...w.stations.list.values()].some(s => s.cls === cls && s.ind === i.id)) continue;
      const [x0, y0, x1, y1] = i.track; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y, i.rot ? 1 : 0]);
    }
    return out;
  }

  /** The lit tiles for class cls in view: [{ x, y, z, axis, ok }]; asks for BUDGET ms (all: until done). */
  spots(w, cam, cls, separate, all = false) {
    if (w !== this.world) { this.world = w; w.track.onChange(() => { this.rev++; }); this.key = null; }
    const key = [this.rev, w.stations.version, w.stations.depots.size, cls, separate, isYard(cls) && (cls === 'bulk' ? w.stages.bulk() : w.stages.tool(cls))].join();
    if (key !== this.key) { this.key = key; this.tiles = this.collect(w, cls); this.known = new Map(); }
    const t0 = performance.now(), out = [];
    for (const [x, y, axis] of this.tiles) {
      if (cam) { const [px, py] = toScreen(cam, (x + 0.5) * TILE, (y + 0.5) * TILE, w.map.corner(x, y) * LEVEL_Z); if (px < -60 || py < -60 || px > cam.W + 60 || py > cam.H + 60) continue; }
      const t = y * w.map.w + x; let ok = this.known.get(t);
      if (ok === undefined && (all || performance.now() - t0 < BUDGET)) { ok = canStand(w.stations.plan({ x, y, cls, separate })); this.known.set(t, ok); }
      const laid = w.track.bitsAt(x, y) & 63;
      if (ok || (isYard(cls) && !laid)) out.push({ x, y, axis, ok: !!ok, z: laid ? w.track.pieceZ(x, y, axis).map(z => z * 2) : [w.map.corner(x, y) * LEVEL_Z, w.map.corner(x + (axis ? 0 : 1), y + (axis ? 1 : 0)) * LEVEL_Z] });
    }
    return out;
  }

  draw(ctx, w, cam, cls, separate) {
    const list = this.spots(w, cam, cls, separate), has = new Set(list.map(q => q.y * w.map.w + q.x));
    ctx.save();
    for (const { x, y, z: [a, b], axis, ok } of list) {
      if (axis > 1) {                                          // a half piece of slanting track: the strip along it
        const q = pieceStrip(cam, x, y, axis, a, b), W = Math.max(2, 2 * cam.vis), [m, n] = PIECES[axis].sides.map(s => has.has((y + DY[s]) * w.map.w + x + DX[s]));
        ctx.beginPath(); q.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fillStyle = FILL; ctx.fill();
        pxLine(ctx, [q[0], q[1]], LINE, W); pxLine(ctx, [q[2], q[3]], LINE, W); if (!m) pxLine(ctx, [q[3], q[0]], LINE, W); if (!n) pxLine(ctx, [q[1], q[2]], LINE, W);
        continue;
      }
      const at = (i, j) => toScreen(cam, (x + i) * TILE, (y + j) * TILE, ((axis ? j : i) ? b : a) + 1), p = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      ctx.beginPath(); ctx.moveTo(...p[0]); for (const q of p.slice(1)) ctx.lineTo(...q); ctx.closePath(); ctx.fillStyle = ok ? FILL : EMPTY; ctx.fill();
      const edge = (i, j, dx, dy) => { if (!has.has((y + dy) * w.map.w + x + dx)) pxLine(ctx, [p[i], p[j]], LINE, Math.max(2, 2 * cam.vis), ok ? {} : { dash: [6, 6] }); };
      edge(0, 1, 0, -1); edge(1, 2, 1, 0); edge(2, 3, 0, 1); edge(3, 0, -1, 0);
    }
    ctx.restore();
  }
}
