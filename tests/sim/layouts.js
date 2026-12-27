// Random track layouts with trains for the tests of claims, signals and routing: a main line with passing loops,
// lines crossing it on the level, branches, stations, a depot at every line end, signals here and there.
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { wander } from './wander.js';
import { Rng } from '../../sim/rng.js';
import { layPath } from '../../sim/track/lay.js';
import { planSignals } from '../../sim/build/signalplan.js';
import { flipPiece } from '../../sim/rail/path.js';
import { PIECES } from '../../sim/track/bits.js';

export function flatWorld(name, W = 160, H = 96) {
  const map = new TileMap(W, H); map.heights.fill(4); map.sites = { villages: [], industries: [] };
  const w = new World(name, { map }); w.money.cash = 1e8; Object.assign(w.stores.have, { wood: 1e6, iron: 1e6, coal: 1e6 });
  return w;
}
export const lay = (w, x, y, side, h, moves) => { try { layPath(w.track, { x, y, side, h, z: 16 }, moves); return true; } catch { return false; } };

export function randomLayout(seed, trains, signals = 0) {
  const w = wander(flatWorld(`layout ${seed}`)), r = new Rng(`layout ${seed}`), int = (a, b) => a + r.int(b - a + 1), ids = [];
  const Y = 44;
  lay(w, 4, Y, 2, 0, '150S');
  for (let x = int(14, 22); x < 118; x += int(38, 50)) lay(w, x, Y, 2, 0, r.next() < 0.5 ? `R 7S L ${int(12, 18)}S L 7S R` : `L 7S R ${int(12, 18)}S R 7S L`);
  for (let k = int(1, 3), x = int(8, 40); k-- && x < 150; x += int(30, 45)) lay(w, x, 6, 3, 2, '80S');       // straight over everything
  for (let k = 3; k--;) lay(w, int(20, 100), Y, 2, 0, r.next() < 0.5 ? `R ${int(8, 14) * 2 + 1}S L 25S` : `L ${int(8, 14) * 2 + 1}S R 25S`);
  const ends = [...w.graph.nodes.values()].filter(n => n.kind === 'end').map(n => n.ends[0]);
  for (const e of ends) { const d = w.stations.addDepot(e.x, e.y); if (d.id) ids.push(d.id); }
  const stations = [];
  for (let k = 60; k-- && stations.length < 7;) {
    const pieces = [...w.graph.pieceEdge.keys()], key = pieces[int(0, pieces.length - 1)], p = key % 12, t = (key - p) / 12;
    if (p > 1) continue;
    const s = w.stations.add(t % 160, Math.floor(t / 160), 4); if (s.id) stations.push(s.id);
  }
  for (let k = signals * 8; k-- && w.signals.size < signals;) {
    const pieces = [...w.graph.pieceEdge.keys()], key = pieces[int(0, pieces.length - 1)], p = key % 12, t = (key - p) / 12, x = t % 160, y = Math.floor(t / 160), two = r.next() < 0.5;
    for (const s of two ? PIECES[p].sides : [PIECES[p].sides[int(0, 1)]]) w.signals.add(x, y, p, s, 'block');
  }
  const add = () => {
    const tr = w.trains.buy(ids[int(0, ids.length - 1)], r.next() < 0.6 ? 'tank' : 'mixed', Array(int(0, 5)).fill('coach'));
    if (!tr.id) return;
    if (r.next() < 0.75 && stations.length > 1) w.orders.set(tr, Array.from({ length: int(2, 4) }, () => ({ id: stations[int(0, stations.length - 1)] })));
    const { missing } = w.orders.round(tr); w.orders.set(tr, tr.orders.filter((_, i) => !missing.includes(i)));      // only what it can reach
  };
  /** Run n steps, buying the trains one after another as the depots come free; f(w) after every step. */
  const run = (n, f = () => {}) => { for (let i = 0; i < n; i++) { if (i % 150 === 0 && w.trains.list.size < trains) add(); w.step(); f(w); } };
  return { w, run, stations, depots: ids };
}

/**
 * A large network at (x0, y0) of world w, W by H tiles of level land at height z (quarters): lines every 22 to 30
 * tiles with passing loops, branches from line to line, two lines straight across, a depot at every
 * end, a station every 30 to 60 tiles; signals: '' or a kind, along every stretch, both ways.
 * Returns { stations, depots, add() (one more random train with a route it can run) }. Used by the
 * test with 200 trains and by tools/bench.js --trains.
 */
export function bigNetwork(w, seed, { x0 = 0, y0 = 0, W = 512, H = 512, z = 16, signals = '' } = {}) {
  const r = new Rng(`big ${seed}`), int = (a, b) => a + r.int(b - a + 1), rows = [], near = (x, y) => x >= x0 && y >= y0 && x < x0 + W && y < y0 + H;
  const put = (x, y, side, h, moves) => { try { layPath(w.track, { x: x0 + x, y: y0 + y, side, h, z }, moves); } catch { /* in the way of another: left out */ } };
  for (let y = 24; y < H - 24; y += int(22, 30)) {
    rows.push(y); put(4, y, 2, 0, `${W - 10}S`);
    for (let x = int(14, 22); x < W - 60; x += int(38, 60)) put(x, y, 2, 0, r.next() < 0.5 ? `R 7S L ${int(12, 18)}S L 7S R` : `L 7S R ${int(12, 18)}S R 7S L`);
  }
  for (let i = 0; i + 1 < rows.length; i++) for (let x = int(10, 40); x < W - 70; x += int(90, 160)) put(x, rows[i], 2, 0, `R ${2 * (rows[i + 1] - rows[i]) - 2}S L`);
  for (const f of [0.25, 0.65]) put(Math.floor(W * f) + int(0, 20), 6, 3, 2, `${H - 20}S`);
  const depots = [], stations = [];
  for (const n of [...w.graph.nodes.values()]) if (n.kind === 'end' && near(n.x, n.y)) { const d = w.stations.addDepot(n.ends[0].x, n.ends[0].y); if (d.id) depots.push(d.id); }
  for (const y of rows) for (let x = int(6, 30); x < W - 20; x += int(30, 60)) { const s = w.stations.add(x0 + x, y0 + y, 4); if (s.id) stations.push(s.id); }
  if (signals) for (const e of [...w.graph.edges.values()]) {
    const c = e.pieces.map(([x, y, p, s]) => ({ x, y, p, s })); if (c.length < 8 || !near(c[0].x, c[0].y)) continue;
    for (const way of [c, [...c].reverse().map(flipPiece)]) w.builder.signals(planSignals(w, way, signals, 12).signals);
  }
  const add = () => {
    const tr = w.trains.buy(depots[int(0, depots.length - 1)], r.next() < 0.6 ? 'tank' : 'mixed', Array(int(0, 5)).fill('coach')); if (!tr.id) return;
    const a = int(0, stations.length - 1), some = () => stations[Math.max(0, Math.min(stations.length - 1, a + int(-12, 12)))];
    w.orders.set(tr, Array.from({ length: int(2, 4) }, () => ({ id: some() })));
    const { missing } = w.orders.round(tr); if (missing.length) w.orders.set(tr, tr.orders.filter((_, i) => !missing.includes(i)));
  };
  return { stations, depots, add };
}

/** The pairs of trains that touch: on the same piece, or on pieces of a tile that cross or split. */
export function touching(w) {
  const at = new Map(), out = [];
  for (const tr of w.trains.list.values()) {
    let back = tr.d;                                       // where the piece starts, behind the head
    for (let i = tr.path.length - 1; i >= 0; i--) {
      const q = tr.path[i], L = PIECES[q.p].len, key = w.claims.key(q);
      if (back - L < tr.len - 1e-6 && back > 1e-6) {
        for (const p of [q.p, ...w.claims.crossing(q)]) { const o = at.get(key - q.p + p); if (o && o !== tr.id) out.push([o, tr.id, q]); }
        at.set(key, tr.id);
      }
      if (i) back += PIECES[tr.path[i - 1].p].len;
    }
  }
  return out;
}
