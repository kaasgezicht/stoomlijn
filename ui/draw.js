// The Draw tool's stroke (PLAN §4.2): a left mouse drag or one finger draws a line over the land
// (two fingers still move and zoom the map). Where it starts says what it extends: a gold ring, a
// point on a line (a branch), or open ground. While it is drawn and when it ends it becomes steps for the build
// pipeline (sim/build/draw.js), shown as the ghost with its price, like the Pieces tool's plan.
// Changing the mode (level / follow the land) plans the same stroke again.
import { pick, toScreen, landAt } from '../render/ghost.js';
import { drawSteps } from '../sim/build/draw.js';

const MIN_PX = 4;            // screen pixels between stroke points
const LIVE_MS = 100, SHARE = 5;     // while drawing: plan at most this often, and use at most 1/SHARE of the time
const SLOW_MS = 60, REST_MS = 250;  // a stroke that takes longer than this to plan waits until the finger rests

export class DrawTool {
  /**
   * world(), cam(): the running game; startAt(px, py): a head for a stroke starting there (a ring
   * or a line's point) or null for open ground; onPlan(result | null): the planned steps.
   */
  constructor({ world, cam, startAt, onPlan }) {
    Object.assign(this, { world, cam, startAt, onPlan });
    this.active = false; this.screen = []; this.pts = []; this.head = null; this.last = null;
    this.live = null;                 // the ghost while drawing: { dirty, moved, next, ms, shown }
  }

  start(px, py, mode = 'follow') {
    const w = this.world(), cam = this.cam(); if (!w || !cam) return false;
    this.active = true; this.screen = [[px, py]]; this.pts = []; this.bad = null; this.mode = mode; this.live = { dirty: false, moved: 0, next: 0, ms: 0, shown: false };
    this.head = this.startAt(px, py);
    this.add(px, py);
    return true;
  }

  add(px, py) {
    const hit = pick(this.world().map, this.cam(), px, py);
    if (hit) this.pts.push([hit.X / 16, hit.Y / 16]);
  }

  move(px, py) {
    if (!this.active) return;
    const [lx, ly] = this.screen[this.screen.length - 1];
    if (Math.hypot(px - lx, py - ly) < MIN_PX) return;
    this.screen.push([px, py]); this.add(px, py); Object.assign(this.live, { dirty: true, moved: performance.now() });
  }

  get long() { return this.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - this.pts[i - 1][0], p[1] - this.pts[i - 1][1]) : 0), 0) >= 0.75; }

  /** Each frame while drawing: plan what is drawn so far, not too often (the last ghost stays while there is none). */
  tick() {
    const v = this.live, t = performance.now(); if (!this.active || !v.dirty || t < v.next || !this.long) return;
    if (v.ms > SLOW_MS && t < v.moved + REST_MS) return;
    v.dirty = false;
    const r = drawSteps(this.world().track, this.pts, this.head, this.mode);
    if (!r.error) { v.shown = true; this.onPlan(r); }
    v.ms = performance.now() - t; v.next = t + v.ms + Math.max(LIVE_MS, v.ms * SHARE);
  }

  /** The stroke is done: plan it (mode: 'level' | 'follow'). A tap or a tiny stroke plans nothing. */
  end(mode) {
    if (!this.active) return;
    this.active = false;
    if (!this.long) { this.screen = []; return; }
    this.last = { pts: this.pts, head: this.head };
    this.screen = [];
    this.plan(mode);
  }

  /** A second finger came down: the ghost of the stroke before it comes back. */
  cancel() { const back = this.active && this.live.shown; this.active = false; this.screen = []; if (back) this.plan(this.mode); }

  /** Plan the last stroke again (after a mode change, or a build that changed the track). */
  plan(mode) {
    const w = this.world(); if (!w || !this.last) { this.onPlan(null); return; }
    const r = drawSteps(w.track, this.last.pts, this.last.head, mode);
    this.bad = r.error ? this.last.pts : null;          // a line that can't be built stays, red
    this.onPlan(r);
  }

  forget() { this.last = null; this.bad = null; this.active = false; this.screen = []; }

  /** The stroke being drawn (gold), or the last one if it can't be built (red), over the frame. */
  drawLive(ctx) {
    const w = this.world(), cam = this.cam();
    const pts = this.active ? this.screen
      : this.bad && w && cam ? this.bad.map(([x, y]) => toScreen(cam, x * 16, y * 16, landAt(w.map, x * 16, y * 16))) : [];
    if (pts.length < 2) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.55)'; ctx.lineWidth = 7; path();
    ctx.strokeStyle = this.active ? '#ffd770' : '#ff5a4e'; ctx.lineWidth = 3.5; path();
    ctx.restore();
  }
}
