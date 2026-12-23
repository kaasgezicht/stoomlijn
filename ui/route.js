// The Route tool (PLAN §4.2): tap a start (a gold ring, a point on a line to branch from, or open
// ground) and an end (track to join, or ground); the line is searched in a worker with a progress
// line and can be cancelled. The result is steps for the build pipeline, shown as the ghost with
// its price, like the other tools. Drag the ghost to put a waypoint there and search again; drag a
// waypoint to move it, tap it to take it out. "Cross lines" off: never over or across other track.
// Changing the preference (Cheapest, Direct, Tunnels, Follow ground) searches again.
import { pxDisc, pxLine, pxPoly, pxRimmed, RIM, GOLD } from '../render/marks.js';
import { pick, toScreen, landAt, pointWorld } from '../render/ghost.js';
import { stampedInit } from '../workers/load.js';
import { routeStarts, routeArea, routeTooFar, routeLegs, finishRoute, shunAround, routeGoal, RETRIES } from '../sim/build/routesteps.js';
import { cutRoute, RouteMap } from '../sim/build/routemap.js';
import { PIECES } from '../sim/track/bits.js';

const TAP_PX = 6;             // a press that moves less is a tap
const GRAB_PX = 22;          // how near the ghost a drag must start to move it

export class RouteTool {
  /**
   * world(), cam(): the running game; startAt(px, py): a head there (a ring or a line's point) or
   * null; plan(): the planned pieces shown now; onPlan(result | null); onChange(): redraw the bar.
   */
  constructor({ world, cam, startAt, plan, onPlan, onChange }) {
    Object.assign(this, { world, cam, startAt, getPlan: plan, onPlan, onChange });
    this.near = () => null; this.between = () => [];     // the guided start: its ring near a tap, its waypoints to an end
    this.cross = true;                       // may it cross other lines?
    this.times = { n: 0, last: 0, sum: 0, max: 0 };   // how long searches took (ms), for the debug lines
    this.worker = null; this.ready = null; this.id = 0;
    this.forget();
  }

  /** Back to nothing tapped; a running search stops. */
  forget() { this.stop(); this.start = null; this.goal = null; this.via = []; this.drag = null; }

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
      const head = ring ? null : this.startAt(px, py);
      if (!head && !hit) return false;
      this.start = head || { x: hit.x, y: hit.y, ground: true };
      this.onPlan(null);
      return true;
    }
    if (!hit) return false;
    this.goal = routeGoal(w, hit.x, hit.y, this.start); this.via = this.between(this.start, hit.x, hit.y);
    this.search();
    return true;
  }

  /** Search again with preference pref (after a change of preference or a new waypoint). */
  search(pref = this.pref) {
    this.pref = pref || 'cheapest';
    if (!this.start || !this.goal) return;
    const w = this.world(), points = [...this.via, this.goal], far = routeTooFar(this.start, points);
    this.stop();
    if (far) { this.onPlan({ error: far }); return; }
    const job = { id: ++this.id, track: w.track, starts: routeStarts(w.track, this.start), points, pref: this.pref, cross: this.cross, box: routeArea(this.start, points), shun: new Map(), tries: 0, t0: performance.now() };
    this.busy = job; this.progress = 0;
    this.onChange();
    this.run(job);
  }

  /** One search of job: in the worker, or here if there is none. */
  run(job) {
    const cut = cutRoute(job.track, ...job.box);
    const done = legs => {
      if (this.busy !== job) return;
      const r = finishRoute(job.track, legs, job.pref);
      if (r.bad && ++job.tries < RETRIES) { shunAround(job.shun, r.bad, job.track.map.w); this.run(job); return; }
      this.busy = null;
      const ms = performance.now() - job.t0, t = this.times; t.n++; t.last = ms; t.sum += ms; t.max = Math.max(t.max, ms);
      this.onPlan(r);
    };
    if (typeof Worker === 'undefined') { done(routeLegs(new RouteMap(cut), job.starts, job.points, job.pref, null, job.shun, job.cross)); return; }
    this.spawn().then(wk => {
      if (this.busy !== job) return;
      wk.onmessage = e => {
        const d = e.data;
        if (d.id !== job.id || this.busy !== job) return;
        if (d.progress !== undefined) { this.progress = (job.tries + d.progress) / (job.tries + 1); this.onChange(); }
        else if (d.error) { this.busy = null; this.onPlan({ error: 'route-none' }); }
        else done(d.legs);
      };
      wk.postMessage({ id: job.id, cut, starts: job.starts, points: job.points, pref: job.pref, cross: job.cross, shun: [...job.shun] }, [cut.heights.buffer, cut.flags.buffer, cut.bits.buffer, cut.block.buffer]);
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

  /** The start, the end, the waypoints and a waypoint being dragged, over the frame. */
  drawMarks(ctx) {
    if (!this.world() || !this.cam()) return;
    const at = q => this.spot(q);
    ctx.save();
    if (this.start?.ground) pxDisc(ctx, ...at(this.start), 8, GOLD);
    if (this.goal) { const [x, y] = at(this.goal); pxLine(ctx, [[x, y], [x, y - 26]], RIM, 4); pxPoly(ctx, [[x + 2, y - 28], [x + 18, y - 22], [x + 2, y - 14]], GOLD); }
    for (const v of this.via) pxDisc(ctx, ...at(v), 8, '#ffffff');
    if (this.drag?.far) { pxRimmed(ctx, [this.drag.from, [this.drag.px, this.drag.py]], '#ffffff', 2, { dash: [6, 6] }); pxDisc(ctx, this.drag.px, this.drag.py, 8, '#ffffff'); }
    ctx.restore();
  }
}
