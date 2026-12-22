// Journeys (G2b, PLAN §9.1, §39): how to get from a station to a village with the trains there are. Every
// route (orders.js) of a train with seats that isn't stopped by the player is a line; its stops are those
// where people can get on or off. Distances are in tiles as the crow flies from stop to stop; changing
// trains counts as `change` tiles more. dist(station, village): the shortest way, changes included.
// One rule says who rides: a train is good for a village if going on with it from this stop costs no more
// than dist + change. So whoever gets on or stays on is always closer after the next change, and nobody
// goes round in circles. Worked out again when routes, trains or stations change; not saved.
import { MONEY, VILLAGES } from '../data.js';
import { isYard } from './yardplan.js';
import { seatsOf, centre } from './passengers.js';

const P = MONEY.passengers, EPS = 1e-6;
export const demand = v => v.built * VILLAGES.travel[v.level || 0];

export class Journeys {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.net = null; this.key = ''; this.edits = 0; }
  /** Routes or trains changed. */
  touch() { this.edits++; }

  /** The network as it is now: { lines: train id -> line, dist: station id -> [per village], villages, wants: station id -> { list, sum, not } }. */
  now() {
    const w = this.world; let held = ''; for (const tr of w.trains.list.values()) if (tr.hold) held += tr.id + ',';
    const key = `${w.stations.version}|${this.edits}|${w.trains.next}|${w.trains.list.size}|${held}`; if (this.net && key === this.key) return this.net;
    this.key = key; return (this.net = this.build());
  }

  build() {
    const w = this.world, vs = w.map.sites?.villages || [], N = vs.length, st = w.stations.list, serves = w.passengers.servesNow(), kinds = new Map(), lines = new Map(), dist = new Map(), index = new Map(vs.map((v, k) => [v.id, k]));
    for (const tr of w.trains.list.values()) {
      if (tr.hold || !seatsOf(tr.wagons).all) continue;
      const stops = []; tr.orders.forEach((o, i) => { const s = st.get(o.id); if (s && !isYard(s.cls) && o.mode !== 'none' && o.mode !== 'pass') stops.push({ i, id: s.id, on: o.mode !== 'unload', at: centre(s) }); });
      if (new Set(stops.map(q => q.id)).size < 2) continue;
      const name = stops.map(q => `${q.i}:${q.id}${q.on ? '' : '-'}`).join();
      if (!kinds.has(name)) kinds.set(name, { stops, ride: stops.map(() => new Float64Array(N).fill(Infinity)) });
      lines.set(tr.id, kinds.get(name));
    }
    for (const l of kinds.values()) {
      l.len = l.stops.map((q, i) => { const r = l.stops[(i + 1) % l.stops.length]; return Math.hypot(q.at[0] - r.at[0], q.at[1] - r.at[1]); });
      for (const q of l.stops) if (!dist.has(q.id)) { const d = new Float64Array(N).fill(Infinity); for (const v of serves.get(q.id) || []) d[index.get(v.id)] = 0; dist.set(q.id, d); }
    }
    // ride[stop][village]: the cost of staying on after that stop; round until nothing gets shorter
    for (let more = true, n = 0; more && n < 50; n++) {
      more = false;
      for (const l of kinds.values()) for (let k = l.stops.length * 2 - 1; k >= 0; k--) {
        const i = k % l.stops.length, j = (i + 1) % l.stops.length, here = l.ride[i], next = l.ride[j], there = dist.get(l.stops[j].id), mine = dist.get(l.stops[i].id), on = l.stops[i].on;
        for (let v = 0; v < N; v++) {
          const c = l.len[i] + (there[v] === 0 ? 0 : Math.min(next[v], there[v] + P.change));
          if (c < here[v] - EPS) { here[v] = c; more = true; }
          if (on && here[v] < mine[v] - EPS) { mine[v] = here[v]; more = true; }
        }
      }
    }
    // where people from each station want to go: big places more, far ones less; `not`: the ones no train gets them to
    const wants = new Map();
    for (const [id, own] of serves) {
      const s = st.get(id), d = dist.get(id), list = [], not = []; let sum = 0; if (!own.length) continue;
      const [x, y] = centre(s);
      vs.forEach((v, k) => {
        if (own.includes(v) || !v.built) return;
        const weight = demand(v) / (Math.hypot((v.cx ?? v.x + v.w / 2) - x, (v.cy ?? v.y + v.h / 2) - y) + P.near);
        if (d && d[k] < Infinity) { sum += weight; list.push({ v: v.id, sum }); } else not.push({ v: v.id, weight });
      });
      wants.set(id, { list, sum, not: not.sort((a, b) => b.weight - a.weight || a.v - b.v).map(q => q.v) });
    }
    return { lines, dist, index, wants };
  }

  // In all of these: net is what now() gives, for a caller that asks many times.
  /** The nth passenger's village from station id, or null (no train goes to another village: they go anywhere). */
  pick(id, n, net = this.now()) {
    const q = net.wants.get(id); if (!q?.list.length) return null;
    const x = (n * 0.6180339887498949 % 1) * q.sum; return (q.list.find(e => x < e.sum) || q.list.at(-1)).v;
  }
  /** Can people get from station id to village v at all? */
  reach(id, v, n = this.now()) { const d = n.dist.get(id); return !!d && d[n.index.get(v)] < Infinity; }
  /** Is this train, going on from the stop it stands at (its order number `at`, station id), good for village v? */
  good(tr, at, id, v, n = this.now()) {
    const l = n.lines.get(tr.id), i = l ? l.stops.findIndex(q => q.i === at && q.id === id) : -1; if (i < 0) return false;
    const k = n.index.get(v), c = l.ride[i][k]; return c < Infinity && c <= n.dist.get(id)[k] + P.change + EPS;
  }
  /** Where to change first on the way from station id to village v: a station id, or 0 (one train goes there). */
  changeAt(id, v) {
    const n = this.now(), k = n.index.get(v), d = n.dist.get(id); if (!d || d[k] === 0 || d[k] === Infinity) return 0;
    for (const l of new Set(n.lines.values())) for (let i = 0; i < l.stops.length; i++) {
      if (l.stops[i].id !== id || !l.stops[i].on || l.ride[i][k] > d[k] + EPS) continue;
      for (let j = (i + 1) % l.stops.length, m = 0; m < l.stops.length; j = (j + 1) % l.stops.length, m++) { const q = l.stops[j], there = n.dist.get(q.id)[k]; if (there === 0) return 0; if (there + P.change < l.ride[j][k] - EPS) return q.id; }
    }
    return 0;
  }
}
