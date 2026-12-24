// The Route tool (PLAN §4.2, §102): tap a start (a gold ring, a line to branch from, or open ground)
// and an end (track to join, or ground); a tap up to three tiles beside track means that track ("Join track"
// off: only the tile tapped), and it lights up. The line is searched in a worker with a progress
// line and can be cancelled. The result is steps for the build pipeline, shown as the ghost with
// its price, like the other tools. Drag the ghost to put a waypoint there and search again; drag a
// waypoint to move it, tap it to take it out. "Cross lines" off: never over or across other track.
// Changing the preference (Cheapest, Direct, Tunnels, Follow ground) searches again.
import { pxDisc, pxLine, pxPoly, pxRimmed, RIM, GOLD } from '../render/marks.js';
import { pick, toScreen, landAt, pointWorld } from '../render/ghost.js';
import { stampedInit } from '../workers/load.js';
import { routeLegs } from '../sim/build/routesteps.js';
import { RouteMap } from '../sim/build/routemap.js';
import { RouteJob, routeFrom, routeTo, trackBy, alongLine, NEAR } from '../sim/build/routejoin.js';
import { PIECES, DX, DY } from '../sim/track/bits.js';

const TAP_PX = 6;             // a press that moves less is a tap
const GRAB_PX = 22;          // how near the ghost a drag must start to move it

export class RouteTool {
  /**
   * world(), cam(): the running game; ringAt(px, py): the head of a gold ring there or null;
   * plan(): the planned pieces shown now; onPlan(result | null); onChange(): redraw the bar.
   */
  constructor({ world, cam, ringAt, plan, onPlan, onChange }) {
    Object.assign(this, { world, cam, ringAt, getPlan: plan, onPlan, onChange });
    this.near = () => null; this.between = () => [];     // the guided start: its ring near a tap, its waypoints to an end
    this.cross = true;                       // may it cross other lines?
    this.join = true;                        // does a tap beside track mean the track?
    this.lit = null; this.over = null;       // the track under the mouse that a tap would mean
    this.times = { n: 0, last: 0, sum: 0, max: 0 };   // how long searches took (ms), for the debug lines
    this.worker = null; this.ready = null; this.id = 0;
    this.forget();
  }

  /** Back to nothing tapped; a running search stops. */
  forget() { this.stop(); this.start = null; this.goal = null; this.lit = this.over = null; this.via = []; this.drag = null; }

  /** Stop a running search (Cancel). True if one was running. */
  stop() {
    const was = !!this.busy;
    this.busy = null; this.progress = 0;
    if (was && this.worker) { this.worker.terminate(); this.worker = null; this.ready = null; }
    return was;
  }

  /** A tap on the map: the start, then the end (which searches). True if used. */
  tap(px, py) {
    const w = this.world(), cam = this.cam(), ring = w && cam && this.near(px, py), hit = ring || (w && cam && pick(w.map, cam, px, py));
    if (!hit && !this.start) return false;
    if (!this.start || this.goal) {                                  // a new route
      this.forget();
      const head = ring ? null : this.ringAt(px, py);
      if (!head && !hit) return false;
      this.start = head || (ring ? { x: hit.x, y: hit.y, ground: true } : routeFrom(w, hit.x, hit.y, this.join));
      this.onPlan(null);
      return true;
    }
    if (!hit) return false;
    this.goal = routeTo(w, hit.x, hit.y, this.start, this.join && !ring); this.lit = null; this.via = this.between(this.start, hit.x, hit.y);
    this.search();
    return true;
  }

  /** The mouse over tile hit (or null): the track a tap there would mean lights up. */
  hover(hit) {
    const k = hit ? `${hit.x},${hit.y},${this.world()?.track.version}` : null; if (k === this.over) return;
    this.over = k; this.lit = hit && this.world() && !(this.goal && this.busy) ? trackBy(this.world(), hit.x, hit.y, this.join ? NEAR : 0) : null;
  }

  /** "Join track" on or off: the end tapped means something else now. */
  setJoin(on) { this.join = on; this.over = null; if (this.goal) { const { x, y } = this.goal.tap; this.goal = routeTo(this.world(), x, y, this.start, on); this.search(); } }

  /** Search again with preference pref (after a change of preference or a new waypoint). */
  search(pref = this.pref) {
    this.pref = pref || 'cheapest';
    if (!this.start || !this.goal) return;
    const job = new RouteJob(this.world(), this.start, [...this.via, this.goal], this.pref, this.cross);
    this.stop();
    if (job.error) { this.onPlan({ error: job.error }); return; }
    job.id = ++this.id; job.t0 = performance.now();
    this.busy = job; this.progress = 0;
    this.onChange();
    this.run(job);
  }

  /** One search of job: in the worker, or here if there is none. */
  run(job) {
    const a = job.ask(), { cut } = a;
    const done = legs => {
      if (this.busy !== job) return;
      const r = job.take(legs); if (!r) { this.run(job); return; }
      this.busy = null;
      const ms = performance.now() - job.t0, t = this.times; t.n++; t.last = ms; t.sum += ms; t.max = Math.max(t.max, ms);
      this.onPlan(r);
    };
    if (typeof Worker === 'undefined') { done(routeLegs(new RouteMap(cut), a.starts, a.points, a.pref, null, a.shun, a.cross)); return; }
    this.spawn().then(wk => {
      if (this.busy !== job) return;
      wk.onmessage = e => {
        const d = e.data;
        if (d.id !== job.id || this.busy !== job) return;
        if (d.progress !== undefined) { this.progress = (job.done + d.progress) / (job.done + 1); this.onChange(); }
        else if (d.error) { this.busy = null; this.onPlan({ error: 'route-none' }); }
        else done(d.legs);
      };
      wk.postMessage({ id: job.id, cut, starts: a.starts, points: a.points, pref: a.pref, cross: a.cross, shun: [...a.shun] }, [cut.heights.buffer, cut.flags.buffer, cut.bits.buffer, cut.block.buffer]);
    });
  }

  /** The worker, started and loaded once (again after a cancel). */
  spawn() {
    if (!this.ready) {
      const init = stampedInit('./sim/build/routesteps.js');
      this.worker = new Worker(new URL(init.map['./workers/route.worker.js'] || './workers/route.worker.js', init.base), { type: 'module' });
      const wk = this.worker;
      this.ready = new Promise(res => { wk.onmessage = e => { if (e.data.ready) res(wk); }; wk.postMessage({ init }); });
    }
    return this.ready;
  }

  /** Screen positions of the planned pieces' middles. */
  piecePoints() {
    const cam = this.cam(), p = this.getPlan();
    return p ? p.pieces.map(q => toScreen(cam, ...pointWorld(q.x, q.y, PIECES[q.p].sides[1], q.zb))) : [];
  }

  /** Screen position of a tile's middle on the land. */
  spot({ x, y }) { const w = this.world(); return toScreen(this.cam(), (x + 0.5) * 16, (y + 0.5) * 16, landAt(w.map, (x + 0.5) * 16, (y + 0.5) * 16)); }

  /** A drag on the map (phase: start, move, end, cancel): from the ghost it puts a waypoint, from a waypoint it moves it; a tap on a waypoint takes it out. */
  dragAt(px, py, phase) {
    if (phase === 'start') {
      if (!this.goal || this.busy) return false;
      const pts = this.piecePoints();
      let best = -1, bd = GRAB_PX;
      pts.forEach(([x, y], i) => { const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = i; } });
      let v = -1, vd = GRAB_PX;
      this.via.forEach((q, i) => { const [x, y] = this.spot(q), d = Math.hypot(x - px, y - py); if (d < vd) { vd = d; v = i; } });
      if (best < 0 && v < 0) return false;
      this.drag = { i: best, v, px, py, x0: px, y0: py, far: false, from: v >= 0 ? this.spot(this.via[v]) : pts[best] };
      return true;
    }
    if (!this.drag) return false;
    if (phase === 'move') { Object.assign(this.drag, { px, py }); this.drag.far ||= Math.hypot(px - this.drag.x0, py - this.drag.y0) > TAP_PX; return true; }
    const d = this.drag; this.drag = null;
    if (phase !== 'end') return true;
    if (!d.far) { if (d.v >= 0) { this.via.splice(d.v, 1); this.search(); } return true; }
    const w = this.world(), hit = pick(w.map, this.cam(), px, py);
    if (!hit) return true;
    if (d.v >= 0) { this.via[d.v] = { x: hit.x, y: hit.y }; this.search(); return true; }
    // in order along the line: after the waypoints that lie before the grabbed piece
    const at = v => { let b = 0, bd2 = Infinity; this.getPlan().pieces.forEach((q, i) => { const e = (q.x - v.x) ** 2 + (q.y - v.y) ** 2; if (e < bd2) { bd2 = e; b = i; } }); return b; };
    const k = this.via.filter(v => at(v) < d.i).length;
    this.via.splice(k, 0, { x: hit.x, y: hit.y });
    this.search();
    return true;
  }

  /** The track a tap means, in gold: a few pieces both ways, or a ring at its open end. */
  light(ctx, t) {
    const w = this.world(), cam = this.cam(), at = (x, y, s) => toScreen(cam, ...pointWorld(x, y, s, w.track.sideZ(x, y, s)));
    for (const { x, y, p } of alongLine(w, t.x, t.y, 1)) { const [a, b] = PIECES[p].sides; pxRimmed(ctx, [at(x, y, a), at(x, y, b)], GOLD, Math.max(3, 3 * cam.vis)); }
    if (t.end) { const e = t.end, [x, y] = at(e.x + DX[e.side], e.y + DY[e.side], (e.side + 2) & 3); pxDisc(ctx, x, y, Math.max(8, 5 * cam.vis), GOLD); }
  }

  /** The start, the end, the waypoints and a waypoint being dragged, over the frame. */
  drawMarks(ctx) {
    if (!this.world() || !this.cam()) return;
    const at = q => this.spot(q);
    ctx.save();
    const own = this.goal || this.lit ? null : this.start?.line && this.start;
    for (const t of [this.lit, this.goal?.track && !this.getPlan()?.pieces.length && this.goal, own]) if (t) this.light(ctx, t);
    if (this.start?.ground) pxDisc(ctx, ...at(this.start), 8, GOLD);
    if (this.goal) { const p = this.getPlan(), e = p?.pieces.length && p.head, [x, y] = e ? toScreen(this.cam(), ...pointWorld(e.x, e.y, e.side, e.z)) : at(this.goal); pxLine(ctx, [[x, y], [x, y - 26]], RIM, 4); pxPoly(ctx, [[x + 2, y - 28], [x + 18, y - 22], [x + 2, y - 14]], GOLD); }
    for (const v of this.via) pxDisc(ctx, ...at(v), 8, '#ffffff');
    if (this.drag?.far) { pxRimmed(ctx, [this.drag.from, [this.drag.px, this.drag.py]], '#ffffff', 2, { dash: [6, 6] }); pxDisc(ctx, this.drag.px, this.drag.py, 8, '#ffffff'); }
    ctx.restore();
  }
}
