// The guided start (PLAN §57): a first line between two villages in six steps: the track, a station at each end, a
// depot, a train, the first passengers, and a turning loop at both ends, which keeps the engine in front (§100.1). Where it stands follows from the world itself, so the player may do things in
// another order, somewhere else, or undo them. For the first line it looks for two villages that are easy to join and
// tries the very line the Route tool will find there (route), so that what it proposes can be built and paid for:
// both ends run straight past the village, with room for a platform and a depot. It changes nothing in the world.
// Saved: whether it is on, and the proposal.
import { RouteMap, cutRoute, routeArea, routeStarts, routeLegs, routeTooFar, finishRoute, shunAround, RETRIES } from './build/routesteps.js';
import { catchment } from './rail/stationnames.js';
import { STATION_CLASSES, STOCK } from './data.js';
import { FLAG } from './map.js';
import { placeBill } from './stores.js';
import { SIDE_FOR, openEnds, planPieces } from './build/pieces.js';
import { anchorAt } from './build/templates.js';
import { planLoop, headAt } from './build/turnloop.js';

export const GUIDE_STEPS = ['line', 'stations', 'depot', 'train', 'run', 'loop'];
const END = 9, NEAR = 20, FAR = 330;                         // tiles: a straight end; villages this far apart
const ROOM = 14;                                             // tiles from a station where its loop may begin
const KEEP = 25000, TRIES = 8, FIRST = ['tank', ['coach', 'coach']];      // money left for the rest; pairs tried; the first train
const SHORT = ['money', 'wood', 'iron'];                   // a place is right, it only can't be paid now

export class Guide {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.on = false; this.plan = null; this.looking = false; this.near = null; this.seen = null; }

  /** Switch it on, near tile (x, y); then the proposal has to be looked for: search(), or find() at once. */
  start(x = this.world.map.w / 2, y = this.world.map.h / 2) { this.on = this.looking = true; this.plan = null; this.near = [x, y]; }
  stop() { this.on = this.looking = false; this.plan = null; }

  /**
   * Look for the first line: a generator that yields the Route tool's searches { cut, starts, points, shun } and is
   * given their legs (routesteps.js routeLegs): the page has a worker do them, find() does them here.
   */
  *search() {
    let best = null;                                       // rather one with room for a loop at both ends
    for (const { a, b } of this.pairs(...(this.near || [this.world.map.w / 2, this.world.map.h / 2])).slice(0, TRIES)) {
      const p = yield* this.tryPair(a, b); if (!this.on) return;
      if (p && p.room > (best?.room ?? -1)) best = p; if (best?.room === 2) break;
    }
    if (best) { const { room, ...plan } = best; this.plan = plan; }
    this.looking = false;
  }
  find() { const it = this.search(); let r = it.next(); while (!r.done) { const j = r.value; r = it.next(routeLegs(new RouteMap(j.cut), j.starts, j.points, 'cheapest', null, j.shun)); } return this.plan; }

  pairs(x, y) {
    const vs = this.world.map.sites.villages || [], out = [];
    for (const a of vs) for (const b of vs) {
      if (a.id >= b.id) continue; const d = Math.hypot(a.cx - b.cx, a.cy - b.cy); if (d < NEAR || d > FAR) continue;
      out.push({ a, b, bad: d + 0.15 * Math.hypot((a.cx + b.cx) / 2 - x, (a.cy + b.cy) / 2 - y) });
    }
    return out.sort((p, q) => p.bad - q.bad || p.a.id - q.a.id || p.b.id - q.b.id);
  }

  /** Straight rows of END + 1 tiles past village v, flattest first: { far, near } (their tiles away from and towards village `to`). */
  rows(v, to) {
    const m = this.world.map, out = [];
    for (const ax of [true, false]) for (const side of [-1, 1]) for (const off of [1, 2]) for (const shift of [-3, 0, 3]) {
      const dir = (ax ? to.cx - v.cx : to.cy - v.cy) >= 0 ? 1 : -1, row = ax ? (side < 0 ? v.y - off : v.y + v.h - 1 + off) : (side < 0 ? v.x - off : v.x + v.w - 1 + off);
      const c0 = Math.round((ax ? v.cx : v.cy) + shift - dir * END / 2), at = k => (ax ? [c0 + dir * k, row] : [row, c0 + dir * k]);
      let lo = 99, hi = 0, ok = true;
      for (let k = -1; k <= END + 2 && ok; k++) { const [x, y] = at(k); if (!m.inside(x, y) || m.flagsAt(x, y) & (FLAG.water | FLAG.built | FLAG.site) || this.world.track.bitsAt(x, y)) ok = false; else { const c = m.corner(x, y); lo = Math.min(lo, c); hi = Math.max(hi, c); } }
      const away = Math.abs(ax ? to.cy - v.cy : to.cx - v.cx) - Math.abs(ax ? to.cx - v.cx : to.cy - v.cy);         // better along the way to the other
      if (ok) out.push({ far: at(0), near: at(END), bad: (hi - lo) * 6 + away * 0.2 + off + Math.abs(shift) * 0.3 });
    }
    return out.sort((p, q) => p.bad - q.bad).slice(0, 2);
  }

  /** The line the Route tool finds from village a to b, if it is easy, affordable and has room for both stations; else null. room: at how many ends a loop fits too. */
  *tryPair(a, b) {
    let best = null; const w = this.world, xy = ([x, y]) => ({ x, y }), m = w.money, spare = w.trains.bill(...FIRST).iron + 2 * placeBill('station', m.costs).iron + placeBill('depot', m.costs).iron;
    for (const A of this.rows(a, b)) for (const B of this.rows(b, a)) {
      const start = { ...xy(A.far), ground: true }, points = [xy(A.near), xy(B.near), { ...xy(B.far), track: false }], shun = new Map(); let r = null;
      if (routeTooFar(start, points)) continue;
      for (let k = 0; k < RETRIES && (!r || r.bad); k++) {
        const legs = yield { cut: cutRoute(w.track, ...routeArea(start, points)), starts: routeStarts(w.track, start), points, shun }; if (!this.on) return null;
        r = finishRoute(w.track, legs, 'cheapest'); if (r.bad) shunAround(shun, r.bad, w.map.w);
      }
      if (r.error || r.bad) continue;
      const p = planPieces(w.track, r.head, r.steps), c = !p.error && w.builder.check(p.pieces, p.spans);
      if (!c || c.status === 'red' || c.houses?.length || c.cost.total > m.cash - m.cost(KEEP) || w.stores.have.iron - (c.bill.iron || 0) < spare) continue;
      if (![A, B].every(e => level(p.pieces, e))) continue;
      const room = [A, B].filter(e => this.roomFor(p.pieces, e)).length; if (room > (best?.room ?? -1)) best = { a: a.id, b: b.id, start: A.far, goal: B.far, via: [A.near, B.near], room }; if (room === 2) break;
    }
    return best;
  }

  village(id) { return this.world.map.sites.villages.find(v => v.id === id) || null; }

  /**
   * Where the player is: { step (GUIDE_STEPS or 'end'), villages: [the two], places: [{ x, y, v }] to put stations, loops: see loops() }.
   * Worked out again only when the track, the stations or the trains change.
   */
  state() {
    const w = this.world, key = `${w.graph.version},${w.stations.version},${w.stations.depots.size},${w.trains.list.size},${w.goals.places.size > 0},${this.plan?.start}`;
    if (this.seen?.key !== key) this.seen = { key, ...this.look() };
    return this.seen;
  }
  look() {
    const w = this.world, want = this.plan ? [this.plan.a, this.plan.b] : [];
    let best = null;
    for (const n of networks(w)) {
      const served = [], near = []; let depot = false;
      for (const s of w.stations.list.values()) if (n.has(s.y * w.map.w + s.x)) for (const v of catchment(w, s).villages.slice(0, 1)) if (!served.includes(v.id)) served.push(v.id);
      for (const d of w.stations.depots.values()) depot ||= n.has(d.y * w.map.w + d.x);
      for (const v of w.map.sites.villages) if (served.includes(v.id) || tilesNear(w, n, v).length) near.push(v.id);
      const score = (near.length > 1 ? 1 : 0) + (served.length > 1 ? 2 : 0) + (depot ? 1 : 0) + near.filter(id => want.includes(id)).length * 0.1;
      if (near.length > 1 && (!best || score > best.score)) best = { n, served, near, depot, score };
    }
    const step = !best ? 'line' : best.served.length < 2 ? 'stations' : !best.depot ? 'depot' : !w.trains.all().some(t => !STOCK.locos[t.loco].works) ? 'train' : !w.goals.places.size ? 'run' : 'loop', loops = step === 'loop' ? this.loops(best.n) : [];
    const ids = !best ? want : [...best.served, ...best.near.filter(id => want.includes(id)), ...best.near].filter((id, i, l) => l.indexOf(id) === i).slice(0, 2), villages = ids.map(id => this.village(id)).filter(Boolean);
    const places = step === 'stations' ? villages.filter(v => !best.served.includes(v.id)).map(v => this.place(best.n, v)).filter(Boolean) : [];
    return { step: step === 'loop' && !loops.length ? 'end' : step, villages, places, loops, served: best ? best.served.length : 0 };
  }

  /**
   * Where the line still wants a turning loop: [{ x, y (the tile to tap), v (the village), size, variant, end (the line's end it goes on, or null) }], as the
   * Junctions tool takes them: at each of the two stations furthest apart, on the side away from the other one. None where there is one, or no room.
   */
  loops(n) {
    const w = this.world, st = w.stations, on = [...st.list.values()].filter(s => s.cls !== 'halt' && n.has(s.y * w.map.w + s.x)), mid = s => { const t = st.tiles(s), [a, b] = [t[0], t.at(-1)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const dist = ([a, b], [c, d]) => Math.hypot(a - c, b - d); let pair = null;
    for (const a of on) for (const b of on) { const d = dist(mid(a), mid(b)); if (a.id < b.id && d > (pair?.d || 0)) pair = { a, b, d }; }
    if (!pair) return [];
    const out = [], away = (s, o) => { const [x, y] = mid(s), [ox, oy] = mid(o); return s.axis === 1 ? [0, Math.sign(y - oy) || 1] : s.axis ? null : [Math.sign(x - ox) || 1, 0]; };
    for (const [s, o] of [[pair.a, pair.b], [pair.b, pair.a]]) {
      if (!away(s, o) || !away(o, s)) continue;                                  // on a slant: the line beyond it is looked at by hand
      const [dx, dy] = away(o, s).map(d => -d), [x, y] = st.tiles(o)[0];      // from the other station towards this one: does a train come back?
      if (w.facing.loop({ x, y, p: o.axis ? 1 : 0, s: dx > 0 ? 2 : dx < 0 ? 0 : dy > 0 ? 3 : 1 }) < Infinity) continue;
      const p = this.loopAt(s, away(s, o)); if (p) out.push({ ...p, v: catchment(w, s).villages[0]?.id });
    }
    return out;
  }
  /** lead: pieces of the line before it that are not there yet. */
  fits(head, variant, lead = []) {
    const w = this.world, p = planLoop(w.track, head, 'small', !!(variant & 2)); if (p.error) return false;
    const c = w.builder.check([...lead, ...p.pieces], p.spans, p.signals); return !c.houses?.length && c.reasons.every(r => r.code === 'train' || SHORT.includes(r.code));
  }
  /** Will there be room for a loop on the straight end from `near` to `far` (tiles) of a line still to be built? */
  roomFor(pieces, { far, near }) {
    const [dx, dy] = [Math.sign(far[0] - near[0]), Math.sign(far[1] - near[1])], h = dx > 0 ? 0 : dx < 0 ? 4 : dy > 0 ? 2 : 6;
    for (let k = 2; k <= END; k++) { const x = near[0] + dx * k, y = near[1] + dy * k, q = pieces.find(q => q.x === x && q.y === y), lead = pieces.filter(a => a.x === x - dx && a.y === y - dy); if (q && q.za === q.zb && [0, 2].every(v => this.fits({ x, y, side: SIDE_FOR[h], h, z: q.za }, v, lead))) return true; }
    return false;
  }
  /** Room for a small loop at station s for trains that run in direction (dx, dy): on the line's end, else beside the line. */
  loopAt(s, [dx, dy]) {
    const w = this.world, t = w.stations.tiles(s), k = ([x, y]) => x * dx + y * dy, first = t.reduce((a, b) => (k(b) < k(a) ? b : a)), last = t.reduce((a, b) => (k(b) > k(a) ? b : a)), h = dx > 0 ? 0 : dx < 0 ? 4 : dy > 0 ? 2 : 6;
    for (const e of openEnds(w.track, w.graph)) if (e.h === h && !e.g && k([e.x, e.y]) > k(last) && k([e.x, e.y]) - k(last) < ROOM && Math.abs((e.x - last[0]) * dy) + Math.abs((e.y - last[1]) * dx) < 3)
      for (const variant of [0, 2]) if (this.fits(e, variant)) return { x: e.x, y: e.y, size: 'small', variant, end: e };
    for (let i = -ROOM; i < ROOM; i++) {
      const x = first[0] + dx * i, y = first[1] + dy * i; if (!w.map.inside(x, y)) continue;
      for (let variant = 0; variant < 4; variant++) { const a = anchorAt(w.track, x, y, variant & 1); if (a?.h === h && a.x === x && a.y === y && this.fits(headAt(a), variant)) return { x, y, size: 'small', variant, end: null }; }
    }
    return null;
  }

  /** The best tile of track network n for a station at village v (a tap there), or null. */
  place(n, v) {
    const w = this.world, free = w.stations.depotEnds().map(({ from }) => from); let best = null;
    for (const [x, y] of tilesNear(w, n, v)) {
      const p = w.stations.plan({ x, y, cls: 'station' }); if ((p.why && !SHORT.includes(p.why)) || !p.result || p.result.axis > 1 || catchment(w, p.result).villages[0]?.id !== v.id) continue;
      const s = p.result, ends = [w.stations.tiles(s)[0], w.stations.tiles(s).at(-1)], open = free.some(([i, j]) => w.stations.tiles(s).some(([a, b]) => a === i && b === j));
      const bad = Math.hypot((ends[0][0] + ends[1][0]) / 2 - v.cx, (ends[0][1] + ends[1][1]) / 2 - v.cy) + (open ? 20 : 0) + (4 - s.len) * 5;
      if (!best || bad < best.bad) best = { x, y, v: v.id, bad };
    }
    return best && { x: best.x, y: best.y, v: best.v };
  }

  export() { return { on: this.on, plan: this.plan && { ...this.plan } }; }
  import(o) {
    const at = q => Array.isArray(q) && q.length === 2 && q.every(Number.isInteger), p = o?.plan;
    if (!o || typeof o.on !== 'boolean' || (p && !(this.village(p.a) && this.village(p.b) && at(p.start) && at(p.goal) && Array.isArray(p.via) && p.via.every(at)))) throw new Error('its guided start is damaged');
    this.on = o.on; this.plan = p || null; this.looking = this.on && !this.plan;
  }
}

/** Is a straight end level over enough tiles for a platform beside a free tile at both ends? */
function level(pieces, { far, near }) {
  const at = new Map(pieces.map(q => [`${q.x},${q.y}`, q])), dx = Math.sign(near[0] - far[0]), dy = Math.sign(near[1] - far[1]);
  let run = 0, best = 0;
  for (let k = 1; k <= END; k++) { const q = at.get(`${far[0] + dx * k},${far[1] + dy * k}`), ok = q && q.p === (dx ? 0 : 1) && q.za === q.zb && q.span === undefined; run = ok ? run + 1 : 0; best = Math.max(best, run); }
  return best >= STATION_CLASSES.station.defLen + 1;
}

/** The tiles of network n near enough to village v for a station to serve it. */
function tilesNear(w, n, v) {
  const r = STATION_CLASSES.station.reach, m = w.map, out = [];
  for (let y = Math.max(0, v.y - r); y < Math.min(m.h, v.y + v.h + r); y++) for (let x = Math.max(0, v.x - r); x < Math.min(m.w, v.x + v.w + r); x++) if (n.has(y * m.w + x)) out.push([x, y]);
  return out;
}

/** Track that hangs together: a set of tile numbers each. */
export function networks(w) {
  const g = w.graph, at = new Map(), done = new Set(), out = [];
  for (const [id, e] of g.edges) for (const k of [e.a, e.b]) { if (!at.has(k)) at.set(k, []); at.get(k).push(id); }
  for (const id of g.edges.keys()) {
    if (done.has(id)) continue; const tiles = new Set(), todo = [id]; done.add(id);
    while (todo.length) { const e = g.edges.get(todo.pop()); for (const q of e.pieces) tiles.add(q[1] * w.map.w + q[0]); for (const k of [e.a, e.b]) for (const o of at.get(k)) if (!done.has(o)) { done.add(o); todo.push(o); } }
    out.push(tiles);
  }
  return out;
}
