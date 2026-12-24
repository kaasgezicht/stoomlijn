// A player who builds rails for the tests (PLAN §82, R1). It does what the build bar's buttons do
// (ui/build.js: addStep, doBuild, tap), with the same calls and the same sentences on the screen, and
// notes for every press what came of it. Lands to build on are made here too. The verdicts are in
// railjudge.js, the cases in railcases.js; the scene `rails` presses the real buttons for a few of them.
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { setUnlimited } from '../../sim/testing.js';
import { planPieces, tokensFor, openEnds, headOnGround, headLeaving, tilePoints } from '../../sim/build/pieces.js';
import { drawSteps } from '../../sim/build/draw.js';
import { routeLegs } from '../../sim/build/routesteps.js';
import { RouteMap } from '../../sim/build/routemap.js';
import { RouteJob, routeFrom, routeTo } from '../../sim/build/routejoin.js';
import { T } from '../../ui/strings.js';

const B = T.build;
export const TRACK = ['straight', 'left', 'right', 'tightLeft', 'tightRight'], SLOPES = ['', '+', '++', '-', '--'];
export const TURN = { straight: 0, left: -1, right: 1, tightLeft: -2, tightRight: 2 }, RISE = { '': 0, '+': 1, '++': 2, '-': -1, '--': -2 };
/** All ways to stand at the end of a line: 8 headings, and for a diagonal both kinds of point (flat or upright side of a tile). */
export const STANDS = Array.from({ length: 8 }, (_, h) => (h % 2 ? [{ h, n: 3 }, { h, n: 4 }] : [{ h, n: 3 }])).flat();
/** The step on the map for a heading. */
export const WAY = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** A world to build on: land level f(x, y) at corners, wet(x, y): water tiles; money and goods without end. */
export function field(f = () => 8, wet = null, size = 64) {
  const map = new TileMap(size, size);
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) map.heights[y * map.vw + x] = Math.max(0, Math.min(31, Math.round(f(x, y))));
  if (wet) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (wet(x, y)) map.flags[y * size + x] |= FLAG.water | FLAG.river;
  const w = new World('rails', { map });
  setUnlimited(w, true);
  return w;
}

export class RailPlayer {
  constructor(world) { this.w = world; this.head = null; this.steps = []; }

  /** Pieces tool: tap open ground; turned to heading h. */
  ground(x, y, h) { this.head = { ...headOnGround(this.w.map, x, y, h), ground: true }; this.steps = []; return this; }
  /** Tap a gold ring: the i-th open end, or the one nearest to (x, y). */
  rings() { return openEnds(this.w.track, this.w.graph); }
  ring(x, y) {
    const r = this.rings().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (r) { const { x: i, y: j, side, h, z } = r; this.head = { x: i, y: j, side, h, z }; this.steps = []; }
    return r || null;
  }
  /** Tap a line in the middle: the branch that leaves tile (x, y) through its k-th point. */
  branch(x, y, k = 0) { const q = tilePoints(this.w.track, x, y)[k]; this.head = headLeaving(this.w.track, x, y, q.p, q.s); this.steps = []; return this; }

  get plan() { return planPieces(this.w.track, this.head, this.steps); }

  /**
   * Press a piece with a slope chosen. Returns what the player sees: { state: 'ok' | 'grey' | 'red',
   * codes, says (the sentence), notes (what was done besides), before (the plan's head) }. grey: the button is off (a tap says the
   * sentence). The step stays in the plan when it is laid, also when that turns the ghost red.
   */
  press(entry, slope = '', type = null) {
    const before = this.plan.head, step = tokensFor(entry, slope, type), p = planPieces(this.w.track, this.head, [...this.steps, step]);
    if (p.error) return { state: entry in TURN ? 'grey' : 'red', codes: [B.reasons[p.error] ? p.error : 'lay'], raw: p.error, says: B.reasons[p.error] || B.reasons.turn, before, after: before };
    this.steps.push(step);
    return { ...this.look(p), notes: p.notes.filter(n => n.step === this.steps.length - 1).map(n => n.code), before, after: p.head };
  }
  /** What the status line says of a plan. */
  look(p) {
    const c = this.w.builder.check(p.pieces, p.spans), codes = [...new Set(c.reasons.map(r => r.code))];
    return { state: c.status === 'red' ? 'red' : 'ok', codes, says: codes.map(k => B.reasons[k] || k).join(' '), check: c, plan: p };
  }
  back() { this.steps.pop(); return this; }
  /** Press Build. The head goes on from the end. */
  build() {
    const p = this.plan, r = this.w.builder.build(p.pieces, p.spans);
    if (r.status !== 'red') { this.head = { ...p.head }; this.steps = []; }
    return r;
  }

  /** Draw tool: a stroke of points; it starts on a ring if one lies there. mode: 'follow' | 'level'. */
  draw(points, mode = 'follow') { return this.line(drawSteps(this.w.track, points, this.startAt(...points[0]), mode)); }
  /** Route tool: a tap at the start, a tap at the end. */
  route([x, y], [i, j], pref = 'cheapest') {
    x = Math.floor(x); y = Math.floor(y);
    const start = this.ringAt(x + 0.5, y + 0.5) || routeFrom(this.w, x, y), job = new RouteJob(this.w, start, [routeTo(this.w, Math.floor(i), Math.floor(j), start)], pref); let r = job.error ? { error: job.error } : null;
    while (!r) { const a = job.ask(); r = job.take(routeLegs(new RouteMap(a.cut), a.starts, a.points, a.pref, null, a.shun, a.cross)); }
    this.tried = job.done; return this.line(r);
  }
  line(r) {
    if (r.error) return { state: 'red', codes: [r.error], says: B.reasons[r.error] || r.error, plan: null };
    this.head = r.head; this.steps = r.steps;
    const p = this.plan;
    return p.error ? { state: 'red', codes: ['lay'], raw: p.error, says: B.reasons[p.error] || B.reasons.turn, plan: null } : { ...this.look(p), joined: r.joined, apart: r.apart || null };
  }
  ringAt(X, Y) {
    const near = this.rings().find(r => Math.hypot(r.x + 0.5 - X, r.y + 0.5 - Y) < 1.2); if (!near) return null;
    const { x, y, side, h, z } = near; return { x, y, side, h, z };
  }
  startAt(X, Y) {
    const ring = this.ringAt(X, Y); if (ring) return ring;
    const x = Math.floor(X), y = Math.floor(Y);
    return this.w.track.bitsAt(x, y) & 63 ? new RailPlayer(this.w).branch(x, y).head : null;
  }

  /** Halt, Station, Wood, Coal & iron tools: a press at (x, y), or a drag on to (x2, y2). put: also press Build. */
  station(cls, x, y, x2, y2, put = false) {
    const p = this.w.stations.plan(x2 === undefined ? { x, y, cls } : { x, y, x2, y2, cls });
    if (p.why) return { state: 'red', codes: [p.why], says: B.placeWhy[p.why] || p.why };
    if (put) { const s = this.w.builder.station(p); if (s.why) return { state: 'red', codes: [s.why], says: B.placeWhy[s.why] || s.why }; }
    return { state: 'ok', codes: [], says: '', plan: p };
  }
  /** Depot tool: a tap on a ring's tile. */
  depot(x, y) { const d = this.w.builder.depot(x, y); return d.why ? { state: 'red', codes: [d.why], says: B.placeWhy[d.why] || d.why } : { state: 'ok', codes: [], says: '' }; }
}
