// How a route joins the track there is (PLAN §4.2, §102): which line a tap means (on it or up to NEAR
// tiles beside it, an open end first), where along that line the search may leave it or come on to it,
// and what is tried one after the other: the place tapped, then further along the line both ways, and
// at last a line that ends on open ground, with the reason. RouteJob does the tries; the search
// itself runs elsewhere (ui/route.js in a worker, the tests at once).
import { PIECES, DX, DY, opposite, otherSide, headingOut } from '../track/bits.js';
import { headLeaving, openEnds, planPieces } from './pieces.js';
import { cutRoute } from './routemap.js';
import { RETRIES, shunAround, routeStarts, routeTooFar, routeArea, finishRoute, routeGoal } from './routesteps.js';

/** A tap this many tiles from track still means that track. */
export const NEAR = 3;
/** Pieces along the line from the tapped place that will do: at first, and when that fails. */
export const REACH = [2, 14];
const AWAY = 60;                       // what a piece further from the tapped place costs the search (10 a tile of line and more)
const TRAP = 80;                       // pieces back along its own line on which a route may not come out towards its start

const turnOf = (a, b) => { const d = (a - b + 8) % 8; return d > 4 ? 8 - d : d; };
/** The pieces that go on from side s of tile (x, y), left at heading h: [{ x, y, p, s: the side they are entered by }]. */
function goesOn(track, x, y, s, h) {
  const nx = x + DX[s], ny = y + DY[s], o = opposite(s), bits = track.bitsAt(nx, ny) & 63, out = [];
  for (let p = 0; p < 6; p++) if (bits & PIECES[p].bit && PIECES[p].sides.includes(o) && turnOf(headingOut(p, otherSide(p, o)), h) <= 1) out.push({ x: nx, y: ny, p, s: o });
  return out;
}
/**
 * The line from tile (x, y) both ways, up to `reach` pieces: [{ x, y, p, out: the side away from the tapped tile
 * (both for that tile), n: how far }]. Along a station nothing is counted: no switch lies there.
 */
export function alongLine(world, x, y, reach) {
  const { track, stations } = world, found = [], seen = new Set(), todo = [];
  for (let p = 0; p < 6; p++) if (track.bitsAt(x, y) & PIECES[p].bit) for (const s of PIECES[p].sides) todo.push({ x, y, p, out: s, n: 0 });
  while (todo.length) {
    const q = todo.shift(), k = `${q.x},${q.y},${q.p},${q.out}`; if (seen.has(k)) continue;
    seen.add(k); found.push(q);
    const n = q.n + (stations.stationAt(q.x, q.y) ? 0 : 1); if (n > reach) continue;
    for (const e of goesOn(track, q.x, q.y, q.out, headingOut(q.p, q.out))) todo.push({ x: e.x, y: e.y, p: e.p, out: otherSide(e.p, e.s), n });
  }
  return found;
}

/**
 * The track a tap on tile (x, y) means: { x, y, end: the head of an open end there or null }, or null (open ground).
 * On track it is that tile; beside it an open end within NEAR tiles, else the nearest track.
 */
export function trackBy(world, x, y, near = NEAR) {
  const { track } = world, ends = openEnds(track, world.graph), endOf = (i, j) => ends.find(e => e.from[0] === i && e.from[1] === j) || null;
  if (track.bitsAt(x, y) & 63) return { x, y, end: endOf(x, y) };
  const d = (i, j) => Math.hypot(i - x, j - y), e = ends.filter(q => Math.min(d(q.x, q.y), d(q.from[0], q.from[1])) <= near).sort((a, b) => d(a.x, a.y) - d(b.x, b.y))[0];
  if (e) return { x: e.from[0], y: e.from[1], end: e };
  let best = null;
  for (let j = -near; j <= near; j++) for (let i = -near; i <= near; i++) if (track.bitsAt(x + i, y + j) & 63 && Math.hypot(i, j) <= near + 0.3 && (!best || Math.hypot(i, j) < best.d)) best = { d: Math.hypot(i, j), x: x + i, y: y + j };
  return best && { x: best.x, y: best.y, end: null };
}
const headOf = ({ x, y, side, h, z }) => ({ x, y, side, h, z });

/** Where a route from a tap on tile (x, y) starts: an open end's head, { x, y, line: true } on a line, or { x, y, ground: true }. join: may it join? */
export function routeFrom(world, x, y, join = true) {
  const t = trackBy(world, x, y, join ? NEAR : 0);
  return !t ? { x, y, ground: true } : t.end ? headOf(t.end) : { x: t.x, y: t.y, line: true };
}
/** Where a route to a tap on tile (x, y) goes: { x, y, track, end?, tap: the tile tapped }. */
export function routeTo(world, x, y, from, join = true) {
  const t = trackBy(world, x, y, join ? NEAR : 0), tap = { x, y };
  if (!t) return { x, y, track: false, tap };
  const own = t.end && t.end.x === from.x && t.end.y === from.y && t.end.side === from.side;     // back to where it starts
  return t.end && !own ? { x: t.x, y: t.y, track: true, end: headOf(t.end), tap } : { ...routeGoal(world, t.x, t.y, from), tap };
}

/** The heads that leave a line about tile (x, y), dearer the further from it. */
function branches(world, { x, y }, reach) {
  const out = [];
  for (const q of alongLine(world, x, y, reach)) {
    const h = headLeaving(world.track, q.x, q.y, q.p, q.out);
    if (!world.map.inside(h.x, h.y) || world.stations.taken?.(h.x, h.y) || world.track.taken?.(h.x, h.y)) continue;
    out.push({ ...h, line: true, extra: q.n * AWAY });
    if (q.n) { const back = headLeaving(world.track, q.x, q.y, q.p, otherSide(q.p, q.out)); if (!world.track.taken?.(back.x, back.y)) out.push({ ...back, line: true, extra: q.n * AWAY }); }
  }
  return out;
}
/** Own line: the ways off its tiles that lead back to the start, where a train would go round for ever. */
function trapOf(world, start) {
  if (start.ground || start.line) return null;
  const { track } = world, trap = new Set(); let x = start.x + DX[start.side], y = start.y + DY[start.side], s = opposite(start.side), h = null;
  let p = [0, 1, 2, 3, 4, 5].find(k => track.bitsAt(x, y) & PIECES[k].bit && PIECES[k].sides.includes(s) && turnOf(headingOut(k, s), start.h) <= 1);
  for (let n = 0; n < TRAP && p !== undefined; n++) {
    trap.add(`${x},${y},${s}`); const o = otherSide(p, s); h = headingOut(p, o); const next = goesOn(track, x, y, o, h); if (next.length !== 1) break;
    ({ x, y, p } = next[0]); s = next[0].s;
  }
  return trap;
}

/** The searches to try: [{ starts, goal }]; the last ends on open ground when the others can't join (`alone`). */
export function routeTries(world, start, goal) {
  const from = reach => (start.line ? branches(world, start, reach) : routeStarts(world.track, start));
  if (!goal.track) return start.line ? REACH.map(r => ({ starts: from(r), goal })) : [{ starts: from(0), goal }];
  const W = world.map.w, trap = trapOf(world, start), tiles = reach => { const m = new Map(); for (const q of alongLine(world, goal.x, goal.y, reach)) { const k = q.y * W + q.x; if (!m.has(k)) m.set(k, q.n * AWAY); } return m; };
  const to = reach => ({ x: goal.x, y: goal.y, track: true, tiles: tiles(reach), trap }), tries = REACH.map(r => ({ starts: from(r), goal: to(r) }));
  if (goal.end) tries.unshift({ starts: from(REACH[0]), goal: { x: goal.x, y: goal.y, track: true, only: goal.end } });
  const free = groundBy(world, goal.tap || goal, start); if (free) tries.push({ starts: from(REACH[1]), goal: { ...free, track: false }, alone: true });
  return tries;
}
/** The free tile nearest to the tapped one, on the side of the start. */
function groundBy(world, { x, y }, from) {
  let best = null;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const a = x + i, b = y + j, d = Math.hypot(i, j) + Math.hypot(a - from.x, b - from.y) / 1000;
    if (world.map.inside(a, b) && !world.track.bitsAt(a, b) && !world.track.taken?.(a, b) && !world.map.flagsAt(a, b) && (!best || d < best.d)) best = { x: a, y: b, d };
  }
  return best && { x: best.x, y: best.y };
}

/**
 * A route in the making: ask() gives the next search { cut, starts, points, pref, cross, shun }, take(legs) its
 * answer: null (ask again) or the result of finishRoute with { apart: why it does not join }.
 */
export class RouteJob {
  constructor(world, start, points, pref = 'cheapest', cross = true) {
    Object.assign(this, { world, start, points, pref, cross, k: 0, n: 0, shun: new Map(), why: null, first: null, done: 0 });
    this.error = routeTooFar(start, points);
    this.tries = this.error ? [] : routeTries(world, start, points.at(-1)).filter(t => t.starts.length);
    if (!this.error && !this.tries.length) this.error = 'route-start';
    if (!this.error) this.box = routeArea(start, points);
  }
  ask() {
    const { starts, goal } = this.tries[this.k];
    return { cut: cutRoute(this.world.track, ...this.box), starts, points: [...this.points.slice(0, -1), goal], pref: this.pref, cross: this.cross, shun: this.shun };
  }
  take(legs) {
    const { track, builder, map } = this.world, t = this.tries[this.k], r = finishRoute(track, legs, this.pref); this.done++;
    let bad = r.bad || null, codes = r.error ? [r.error] : [];
    if (!r.error) {
      const p = planPieces(track, r.head, r.steps), c = p.error ? null : builder.check(p.pieces, p.spans);
      if (p.error) codes = [p.error]; else if (c.status === 'red') { codes = c.reasons.map(q => q.code); bad ||= c.reasons.find(q => q.x !== undefined) || null; }
      if (!codes.length || codes.every(q => q === 'money' || q === 'train')) return { ...r, bad: null, apart: t.alone ? this.why || 'route-none' : null };
    }
    this.first ||= { ...r, apart: null }; if (!t.alone) this.why = codes.find(q => q !== 'route-none') || this.why || codes[0];
    if (bad && ++this.n < RETRIES) { shunAround(this.shun, bad, map.w); return null; }
    this.n = 0; this.shun = new Map();
    if (++this.k < this.tries.length) return null;
    return this.first.error === 'route-none' && this.start.line ? { ...this.first, error: 'route-start' } : this.first;
  }
}
