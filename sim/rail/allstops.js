// "All suitable stations" (PLAN §119): fills a train's route with every station that suits its wagons and that it can get to. It goes to
// the nearest one it hasn't had each time, by track, and calls at those it passes on the way too: on a line there and back, on a ring round
// and round. What comes out is a plain list of stops (orders.js), which the player can change; later stations and wagons don't change it.
import { STOCK } from '../data.js';
import { PIECES } from '../track/bits.js';
import { isYard } from './yardplan.js';
import { findWay } from './wayfind.js';
import { MAX_ORDERS } from './orders.js';

/** Does station s suit a train with these wagons? Coaches: where people get on; timber wagons: wood; hoppers: coal and iron. The seats in the brake van of a goods train don't count. */
export function suits(wagons, s) {
  const specs = wagons.map(k => [k, STOCK.wagons[k]]), goods = specs.some(([, o]) => o.cargo);
  return isYard(s.cls) ? specs.some(([, o]) => o.cargo === s.cls) : specs.some(([k, o]) => o.seats > 0 && !(goods && k === 'brake'));
}

/** The stations on a way that findWay found, in the order the train comes to them (ids). */
function passed(w, way) {
  const chain = [], out = []; for (let n = way.node; n; n = n.prev) chain.unshift(n);
  for (const { e, dir, off, at = e.len } of chain) {
    let d = 0;
    for (const [x, y, p] of dir ? [...e.pieces].reverse() : e.pieces) {
      const L = PIECES[p].len; if (d + L > off + 1e-6 && d < at - 1e-6) { const s = w.stations.stationAt(x, y); if (s && out.at(-1) !== s.id) out.push(s.id); }
      d += L;
    }
  }
  return out;
}

/** Give train tr all suitable stations as its stops. Returns { n (stations), left (suitable ones it can't get to, or too many) }; with none it leaves the route as it was. */
export function visitAll(w, tr) {
  const all = [...w.stations.list.values()].filter(s => suits(tr.wagons, s)), left = new Set(all), first = [], legs = [];
  const mid = s => { const t = w.stations.tiles(s); return t[t.length >> 1]; };
  const wayTo = (s, node) => findWay(w, tr, w.orders.goals(tr, s.id), { free: true, mind: true, ...(node ? { from: node } : { turn: true }) });
  let node = null, [x, y] = [tr.path.at(-1).x, tr.path.at(-1).y];
  while (left.size && first.length < MAX_ORDERS) {
    let best = null;                                         // the nearest by track: never nearer than as the crow flies
    for (const { s, d } of [...left].map(s => { const [a, b] = mid(s); return { s, d: Math.hypot(a - x, b - y) - s.len }; }).sort((a, b) => a.d - b.d || a.s.id - b.s.id)) {
      if (best && d > best.way.tiles) break;
      const way = wayTo(s, node); if (way && (!best || way.tiles < best.way.tiles)) best = { s, way };
    }
    if (!best) break;
    if (first.length) legs.push(best.way);
    first.push(best.s.id); left.delete(best.s); node = best.way.node; [x, y] = mid(best.s);
  }
  if (!first.length) return { n: 0, left: left.size };
  const home = first.length > 1 && wayTo(w.stations.list.get(first[0]), node); if (home) legs.push(home);
  const ok = new Set(first), stops = [first[0]];
  legs.forEach((way, i) => { const to = first[(i + 1) % first.length]; for (const id of [...passed(w, way), to]) if (ok.has(id) && id !== stops.at(-1)) stops.push(id); });
  if (stops.length > 1 && stops.at(-1) === stops[0]) stops.pop();
  w.orders.set(tr, (stops.length > MAX_ORDERS ? first : stops).map(id => ({ id, mode: 'auto' }))); tr.at = 0;
  return { n: first.length, left: left.size };
}
