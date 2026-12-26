// Where a train could have its engine in front (Q1, PLAN §111.1): lines, loops, triangles and rings of every sort, each with a train that starts
// either way round, with a route or without. share(): how much of the way it runs with its engine at the back once it has settled.
import { layPath } from '../../sim/track/lay.js';
import { openEnds } from '../../sim/build/pieces.js';
import { anchorAt } from '../../sim/build/templates.js';
import { planLoop, headAt } from '../../sim/build/turnloop.js';
import { flatWorld } from './layouts.js';

const Y = 64, at = (x, y, side, h) => ({ x, y, side, h, z: 16 });
const lay = (w, x, y, side, h, t) => layPath(w.track, at(x, y, side, h), t);
const world = () => { const w = flatWorld('front', 256, 160); w.money.cash = 1e8; return w; };
/** A loop beside the line at x, for trains that go east (or west). */
function loop(w, x, east, size = 'small', mirror = false) {
  const end = openEnds(w.track, w.graph).find(e => e.y === Y && Math.abs(e.x - x) <= 1), a = end || headAt({ ...anchorAt(w.track, x, Y), side: east ? 2 : 0, h: east ? 0 : 4 }), p = planLoop(w.track, a, size, mirror); if (p.error) throw new Error(`loop at ${x}: ${p.error}`);
  const r = w.builder.loop(p); if (r.status !== 'green') throw new Error(`loop at ${x}: ${JSON.stringify(r.reasons)}`);
}
/** A triangle south of the line round x, its third arm `arm` tiles long: the middle of the line stays. */
function wye(w, x, arm = 14) { lay(w, x - 3, Y, 2, 0, `R 6S R ${arm}S`); lay(w, x + 3, Y, 0, 4, `L 6S L ${arm}S`); }
const line = (w, x0, x1) => lay(w, x0, Y, 2, 0, `${x1 - x0 + 1}S`);
const station = (w, x, y = Y) => { const s = w.stations.add(x, y, 4); if (!s.id) throw new Error(`station ${x}: ${s.why}`); return s.id; };

/** name: [what it builds: returns the stations in order, best (the share at the back that can't be avoided)] */
export const LAYS = {
  'no loop': [w => { line(w, 40, 139); return [station(w, 48), station(w, 130)]; }, 0.5],
  'loops past both stations': [w => { line(w, 40, 139); loop(w, 139, true); loop(w, 40, false); return [station(w, 48), station(w, 130)]; }, 0],
  'loop past one station': [w => { line(w, 40, 139); loop(w, 139, true); return [station(w, 48), station(w, 130)]; }, 0.5],
  'loops before both stations': [w => { line(w, 40, 159); loop(w, 125, true); loop(w, 74, false); return [station(w, 42), station(w, 156)]; }, 0.25],
  'one before, one past': [w => { line(w, 40, 159); loop(w, 159, true); loop(w, 74, false); return [station(w, 42), station(w, 146)]; }, 0.25],
  'loop halfway, for both ways': [w => { line(w, 40, 179); loop(w, 100, true); loop(w, 118, false, 'small', true); return [station(w, 42), station(w, 176)]; }, 0.35],
  'triangles past both stations': [w => { line(w, 20, 179); wye(w, 160); wye(w, 40); return [station(w, 62), station(w, 134)]; }, 0.2],
  'triangles before both stations': [w => { line(w, 30, 189); wye(w, 160); wye(w, 65); return [station(w, 42), station(w, 180)]; }, 0.25],
  'loops before both, a long line': [w => { line(w, 30, 249); loop(w, 210, true); loop(w, 74, false); return [station(w, 42), station(w, 240)]; }, 0.25],
  'triangle past one, loop past the other': [w => { line(w, 20, 159); loop(w, 159, true); wye(w, 40); return [station(w, 62), station(w, 146)]; }, 0.2],
  'triangle halfway': [w => { line(w, 40, 199); wye(w, 120); return [station(w, 42), station(w, 196)]; }, 0.35],
  ring: [w => { lay(w, 50, Y, 2, 0, '60S R 2S R 2S R 2S R 60S R 2S R 2S R 2S R'); return [station(w, 60), station(w, 96)]; }, 0],
  'ring, stations on both sides': [w => { lay(w, 50, Y, 2, 0, '60S R 6S R 6S R 6S R 60S R 6S R 6S R 6S R'); const ys = new Set([...w.graph.pieceEdge.keys()].map(k => Math.floor(Math.floor(k / 12) / 256))); return [station(w, 70), station(w, 80, Math.max(...ys))]; }, 0],
  'ring with a branch to a terminus': [w => { lay(w, 90, Y, 2, 0, '40S R 2S R 2S R 2S R 40S R 2S R 2S R 2S R'); line(w, 40, 89); return [station(w, 44), station(w, 112)]; }, 0.5],
  'double track, loops at both ends': [w => { line(w, 40, 139); lay(w, 60, Y, 2, 0, 'R S L 56S L S R'); loop(w, 139, true); loop(w, 40, false); return [station(w, 47), station(w, 129)]; }, 0],
  'three stations, loops past the outer': [w => { line(w, 40, 139); loop(w, 139, true); loop(w, 40, false); return [station(w, 48), station(w, 90), station(w, 130)]; }, 0],
  'loop past a middle station': [w => { line(w, 40, 189); loop(w, 189, true); loop(w, 110, false); return [station(w, 42), station(w, 130), station(w, 174)]; }, 0.25],
  'loop past both, a stub of 60 on': [w => { line(w, 10, 229); loop(w, 170, true); loop(w, 70, false); return [station(w, 90), station(w, 150)]; }, 0],
  'very large loops': [w => { line(w, 80, 169); loop(w, 169, true, 'large'); loop(w, 80, false, 'large'); return [station(w, 90), station(w, 158)]; }, 0],
};

export function setUp(name, { route = true, back = false, loco = 'mixed', cars = 2, signals = true, trains = 1, open = null } = {}) {
  const w = world(), st = LAYS[name][0](w); if (!signals) for (const g of [...w.signals.list.values()]) w.signals.remove(g.x, g.y, g.p, g.s);
  open?.(w);
  const s = w.stations.list.get(st[0]), out = [];            // the depot on a branch of its own beside the first station
  const x = s.x + 12; lay(w, x, Y, 2, 0, 'L 3S'); const e = openEnds(w.track, w.graph).find(q => q.y < Y && Math.abs(q.x - x) < 5); let d = null;
  for (const [i, j] of [[0, 0], [1, 0], [0, -1], [1, -1], [-1, 0], [0, 1]]) if (!d?.id) d = w.stations.addDepot(e.x + i, e.y + j); if (!d.id) throw new Error(`depot: ${d.why}`);
  for (let n = 0; n < trains; n++) {
    let tr = null; for (let i = 0; i < 4000 && !tr?.id; i++) { tr = w.trains.buy(d.id, loco, Array(cars).fill('coach')); if (!tr.id) w.step(); } if (!tr.id) throw new Error(tr.why);
    if (route) w.orders.set(tr, st.map(id => ({ id, mode: 'auto' }))); if (back) tr.flip = true; out.push(tr);
  }
  return { w, trs: out, st };
}

/** After `settle` steps: { back (share of the tiles run with the engine at the back), calls (per 1000 steps, all stations), spots (turns), stuck (longest time without moving, steps) }. */
export function share(name, o = {}, settle = 6000, steps = 9000) {
  const { w, trs } = setUp(name, o); let back = 0, all = 0, calls = 0, spots = 0, stuck = 0; const was = trs.map(t => [t.station, t.flip, 0]);
  for (let i = 0; i < settle + steps; i++) {
    w.step();
    trs.forEach((t, k) => { const [s, f, n] = was[k], on = i >= settle; if (on) { if (t.station && t.station !== s) calls++; if (t.flip !== f) spots++; all += t.lastMove; if (t.flip) back += t.lastMove; } const still = t.lastMove > 0 ? 0 : n + 1; stuck = Math.max(stuck, still); was[k] = [t.station, t.flip, still]; });
  }
  return { back: all ? back / all : 1, calls: calls / steps * 1000 / trs.length, spots, stuck };
}
