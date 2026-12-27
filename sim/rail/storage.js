// Trains stored in a depot (PLAN §122): `world.trains.stored`, beside the list of trains on the line. A stored train is off the map: it holds no
// track, claims none, and nothing that goes over `trains.list` sees it: it doesn't run, wear, burn or cost. It keeps its name, route, wagons, wear and
// goods. On paper it stands on the tile of its depot (`depot`), facing out, so all that needs a train in a depot takes it too. Go to depot
// (orders.toDepot) brings it here; `send` lets it out by the door as soon as the track there is free (`out`: it waits for that).
// Without a limit, and per train saved: out; depotTo (the depot chosen for Go to depot) and home (where the track office took an engine from) belong to trains on the line.
import { otherSide } from '../track/bits.js';
import { findWay } from './wayfind.js';

const EVERY = 5;

export class Storage {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.coming = []; }
  has(tr) { return this.world.trains.stored.get(tr?.id) === tr && !!tr; }
  /** The trains stored in depot id, the last one in first. */
  at(id) { return [...this.world.trains.stored.values()].filter(t => t.depot === id).reverse(); }

  // ---- in ----
  /** Train tr has come to depot d to stay: it fills up and goes in, at the end of this step if the trains are running just now. */
  enter(tr, d) { tr.wait = 0; tr.work = ''; this.world.upkeep.depot(tr); if (this.world.trains.stepping) this.coming.push([tr, d]); else this.put(tr, d); }
  /** Off the line, into depot d. People on board get out and pay nothing; work it had is dropped; goods stay on the wagons. */
  put(tr, d) {
    const w = this.world, T = w.trains;
    w.claims.release(tr); w.passengers.empty(tr.id); T.list.delete(tr.id);
    tr.job.clear();
    Object.assign(tr, { depot: d.id, path: [this.door(d)], d: 0, v: 0, flip: false, turn: false, blocked: 0, station: 0, calling: false, plan: null, lost: false, lastMove: 0, res: [], behind: 0, atRed: false, pull: 0,
      load: 0, served: 0, drive: null, hold: false, any: false, mending: 0, sent: 0, nocoal: 0, home: 0, depotRun: '', depotTo: 0, out: false });
    T.stored.set(tr.id, tr); T.refreshOcc(); w.passengers.journeys.touch();
  }
  /** The piece on a depot's tile, as a train leaving it runs over it. */
  door(d) { return { x: d.x, y: d.y, p: d.p, s: otherSide(d.p, d.out) }; }

  // ---- out ----
  /** Let it out, now or as soon as it can. Returns null, or why it waits: see `why`. */
  send(tr) { tr.out = true; this.world.coaling.ready(tr); const why = this.why(tr); if (!why) this.leave(tr); return why; }
  /** Not after all; an engine sent to mend track gives that up. */
  keep(tr) { tr.out = false; tr.nocoal = 0; if (tr.job.size) this.world.repair.clear(tr); }
  /** Why it can't come out now: 'work' (an overhaul or service goes on), 'noCoal' (too little in its bunker, none in store), 'depotBusy' (a train on the track there, or coming in), 'noRoom' (too little track for its length); null: it can. */
  why(tr) {
    const w = this.world, d = w.stations.depots.get(tr.depot); if (tr.wait > 0) return 'work'; if (tr.nocoal) return 'noCoal';
    const e = w.graph.at.get(w.trains.key(d.x, d.y, d.p))?.e;                     // one on its way in, on the last stretch: the two would stand nose to nose
    for (const o of w.trains.list.values()) if (o.depotRun && o.path.some(q => w.graph.at.get(w.trains.key(q.x, q.y, q.p))?.e === e)) return 'depotBusy';
    return w.trains.place(tr, d, true).why || null;
  }
  leave(tr) {
    const w = this.world; w.trains.stored.delete(tr.id);
    const r = w.trains.place({ ...tr, out: false }, w.stations.depots.get(tr.depot)); w.passengers.journeys.touch(); return r;
  }

  step() {
    for (const [tr, d] of this.coming.splice(0)) this.put(tr, d);
    const S = this.world.trains.stored; if (!S.size) return;
    for (const tr of S.values()) if (tr.wait > 0 && --tr.wait === 0) tr.work = '';
    if (this.world.tick % EVERY) return; const tried = new Set();
    for (const tr of [...S.values()]) if (tr.out && this.world.coaling.ready(tr) && !tried.has(tr.depot)) { if (this.why(tr)) { if (tr.wait <= 0) tried.add(tr.depot); } else { this.leave(tr); tried.add(tr.depot); } }
  }

  // ---- which depot ----
  /**
   * The depots on the track that hangs together with where train tr is: [{ d, tiles (by track; null: no way there now), n (trains stored there) }], the nearest first,
   * those it has no way to at the end.
   */
  choices(tr) {
    const w = this.world, g = w.graph, head = tr.path.at(-1), from = g.at.get(w.trains.key(head.x, head.y, head.p))?.e; if (!from) return [];
    const seen = new Set([from.id]), todo = [from], out = [];
    while (todo.length) { const e = todo.pop(); for (const n of [e.a, e.b]) for (const id of g.pointEdges.get(n) || []) if (!seen.has(id)) { seen.add(id); todo.push(g.edges.get(id)); } }
    for (const d of w.stations.depots.values()) {
      if (!seen.has(g.at.get(w.trains.key(d.x, d.y, d.p))?.e.id)) continue;
      const way = findWay(w, tr, [{ x: d.x, y: d.y, p: d.p }], { turn: true, free: true });
      out.push({ d, tiles: way ? way.tiles : null, n: this.at(d.id).length });
    }
    return out.sort((a, b) => (a.tiles === null) - (b.tiles === null) || a.tiles - b.tiles || a.d.id - b.d.id);
  }
}
