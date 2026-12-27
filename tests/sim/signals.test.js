// Path and one-way signals, and the Signals tool's planner (PLAN §27.3, §27.4): crossing routes pass each
// other, a train takes a free platform, one-way track is not entered from behind, three trains on a line
// with a loop, what drags, whole lines and taps place, price, undo, random layouts, saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { flatWorld, lay, touching, randomLayout } from './layouts.js';
import { World, wander } from './wander.js';
import { chainTo, wholeLine, planSignals, cycle } from '../../sim/build/signalplan.js';

const run = (w, n, f = () => false) => { let i = 0; for (; i < n; i++) { w.step(); assert.equal(touching(w).length, 0, `touching at ${w.tick}`); if (f()) break; } return i; };
const head = tr => tr.path.at(-1);

/** Two through lines (y 44 and 48) joined by a crossover between x 50 and 60; signals of `kind` before it. */
function station(kind) {
  const w = wander(flatWorld('two lines')); lay(w, 4, 44, 2, 0, '110S'); lay(w, 4, 48, 2, 0, '110S'); lay(w, 50, 44, 2, 0, 'R 7S L 4S');
  for (const y of [44, 48]) { assert.equal(w.signals.add(44, y, 0, 0, kind), null); w.signals.add(90, y, 0, 0, kind); }
  const ts = [44, 48].map(y => w.trains.buy(w.stations.addDepot(4, y).id, 'tank', ['coach']));
  return { w, ts };
}

test('path signals let two trains whose ways do not touch through one junction together; block signals do not', () => {
  const together = kind => {
    const { w, ts } = station(kind), parts = w.signals.parts();
    assert.equal(parts.get(w.trains.key(48, 44, 0)), parts.get(w.trains.key(48, 48, 0)), 'one block');
    let both = 0; run(w, 2500, () => { if (ts.every(t => head(t).x > 45 && head(t).x < 88)) both++; return false; }); return both;
  };
  assert.ok(together('path') > 50); assert.equal(together('block'), 0);
});

test('a path signal: all of the way or nothing, and it shows clear only for the train that has its way', () => {
  const { w, ts: [a, b] } = station('path'); b.hold = true;
  const g = w.signals.get(44, 44, 0, 0); assert.deepEqual(w.signals.shows(g), { go: false, id: 0, wait: true });
  run(w, 3000, () => w.signals.shows(g).go); assert.ok(head(a).x <= 44, 'before it gets there');
  assert.equal(w.claims.owner({ x: 90, y: 44, p: 0 }, 0), a.id, 'as far as the next signal'); assert.equal(w.claims.owner({ x: 91, y: 44, p: 0 }, 0), 0);
  run(w, 500, () => head(a).x > 47); assert.equal(w.signals.shows(g).go, false, 'red behind it');
});

test('red, yellow, green: a path signal rests at yellow while a way behind it is free, and at red when all are taken', () => {
  const w = wander(flatWorld('lamps')); lay(w, 4, 44, 2, 0, '110S'); lay(w, 60, 44, 2, 0, 'R S L 14S L S R');
  const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12 / 160))), s = w.stations.add(66, 44, 4), far = w.stations.add(100, 44, 4); w.stations.add(66, y2, 4);
  for (const y of [44, y2]) assert.equal(w.signals.add(72, y, 0, 0, 'path'), null); w.signals.add(50, 44, 0, 0, 'path'); w.signals.add(30, 44, 0, 0, 'block');
  const g = w.signals.get(50, 44, 0, 0), seen = () => { const s = w.signals.shows(g); return s.go ? 'go' : s.wait ? 'wait' : 'stop'; };
  assert.equal(seen(), 'wait'); assert.equal(w.signals.shows(w.signals.get(30, 44, 0, 0)).go, true, 'a block signal shows green as soon as its block is empty');
  const d = w.stations.addDepot(4, 44), was = [], next = () => { const t = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(t, [{ id: s.id }, { id: far.id }]); run(w, 3000, () => { if (seen() !== was.at(-1)) was.push(seen()); return t.station === s.id && t.v === 0; }); t.hold = true; return t; };
  const a = next(); assert.deepEqual(was, ['wait', 'go', 'stop', 'wait'], 'free, cleared, the train passing it, and free again by the other track');
  const b = next(); assert.notEqual(head(a).y, head(b).y); assert.equal(seen(), 'stop', 'both tracks taken'); const before = w.hash(); seen(); assert.equal(w.hash(), before, 'looking changes nothing');
  a.hold = false; run(w, 3000, () => head(a).x > 90); assert.equal(seen(), 'wait', 'and free when one has left');
});

test('a train takes the free platform, and waits at the signal when both are taken', () => {
  const w = wander(flatWorld('platforms')); lay(w, 4, 44, 2, 0, '110S'); lay(w, 60, 44, 2, 0, 'R S L 14S L S R');
  const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12 / 160)));
  assert.equal(w.signals.add(50, 44, 0, 0, 'path'), null);
  const s = w.stations.add(66, 44, 4), t = w.stations.add(66, y2, 4); assert.ok(s.id && t.id, JSON.stringify([s, t])); assert.equal(s.id, t.id, 'one station, two tracks');
  const d = w.stations.addDepot(4, 44), far = w.stations.add(100, 44, 4), next = () => { const tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(tr.id, tr.why); w.orders.set(tr, [{ id: s.id }, { id: far.id }]); return tr; };
  const a = next(); run(w, 3000, () => a.station === s.id && a.v === 0); a.hold = true;
  const b = next(); run(w, 3000, () => b.station === s.id && b.v === 0); b.hold = true; assert.notEqual(head(a).y, head(b).y, 'the other platform');
  const c = next(); run(w, 3000, () => c.atRed); assert.equal(head(c).x, 50); run(w, 600); assert.equal(head(c).x, 50, 'both taken: it waits');
  a.hold = false; run(w, 3000, () => c.station === s.id); assert.equal(c.station, s.id, 'and comes in when one is free');
});

test('a one-way signal keeps trains out from behind, and routes go round it', () => {
  const w = wander(flatWorld('one way')); lay(w, 4, 44, 2, 0, '110S'); lay(w, 40, 44, 2, 0, 'R 3S L 30S L 3S R');
  w.signals.add(60, 44, 0, 2, 'oneway');                    // the straight is for trains to -x only
  const d = w.stations.addDepot(4, 44), s = w.stations.add(100, 44, 4), tr = w.trains.buy(d.id, 'tank', ['coach']);
  w.orders.set(tr, [{ id: s.id }]); let up = 0;
  run(w, 4000, () => { if (head(tr).x === 60) up = head(tr).y; return tr.station === s.id; }); assert.ok(up > 44, `by the other track (${up})`);
  const v = wander(flatWorld('dead')); lay(v, 4, 44, 2, 0, '60S'); v.signals.add(30, 44, 0, 2, 'oneway');
  const t = v.trains.buy(v.stations.addDepot(4, 44).id, 'tank', []); let far = 0; run(v, 3000, () => { far = Math.max(far, head(t).x); return false; });
  assert.equal(far, 29, 'without another way it turns there');
});

// With two platforms at one end only, three trains lock sooner or later, by when the third sets out (PLAN §121): two in the loop, one at the single platform.
test('three trains keep running past each other: a passing loop, two platforms at both ends, path signals, whenever the third sets out', () => {
  for (const wait of [150, 400, 700, 1100, 1700]) {
    const w = wander(flatWorld('loop')); lay(w, 4, 44, 2, 0, '130S'); lay(w, 60, 44, 2, 0, 'R 7S L 20S L 7S R'); lay(w, 24, 44, 0, 4, 'L S R 14S'); lay(w, 108, 44, 2, 0, 'R S L 16S');
    const beside = X => [...w.graph.pieceEdge.keys()].map(k => [Math.floor(k / 12) % 160, Math.floor(k / 12 / 160)]).find(([x, y]) => x === X && y !== 44)[1], y2 = beside(14), y3 = beside(118);
    const a = w.stations.add(12, 44, 4), a2 = w.stations.add(12, y2, 4), b = w.stations.add(118, 44, 4), b2 = w.stations.add(118, y3, 4); assert.equal(a.id, a2.id); assert.equal(b.id, b2.id);
    for (const [x, y, s] of [[86, 44, 0], [63, 44, 2], [80, 48, 0], [69, 48, 2], [18, 44, 0], [18, y2, 0], [115, 44, 2], [115, y3, 2]]) assert.equal(w.signals.add(x, y, 0, s, 'path'), null, `${x},${y}`);
    const d1 = w.stations.addDepot(4, 44), d2 = w.stations.addDepot(133, 44), calls = [0, 0, 0], was = [], ts = [];
    const buy = (d, o) => { const t = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(t.id, t.why); w.orders.set(t, o.map(s => ({ id: s.id }))); ts.push(t); };
    buy(d1, [b, a]); buy(d2, [a, b]); run(w, wait); run(w, 2000, () => !w.trains.occupied(5, 44) && !w.claims.owner({ x: 5, y: 44, p: 0 }, 0)); buy(d1, [b, a]);
    run(w, 9000, () => { ts.forEach((t, k) => { if (t.calling && !was[k]) calls[k]++; was[k] = t.calling; }); return false; });
    assert.ok(Math.min(...calls) >= 6, `third after ${wait}: calls ${calls}`);
  }
});

test('a drag places signals every so many tiles, path signals before switches and at platforms', () => {
  const w = wander(flatWorld('drag')); lay(w, 4, 44, 2, 0, '110S'); lay(w, 60, 44, 2, 0, 'R 3S L 20S'); const s = w.stations.add(30, 44, 4);
  const chain = chainTo(w, { x: 10, y: 44, p: 0, s: 2 }, 80, 44), p = planSignals(w, chain, 'block', 8), platform = Math.max(...w.stations.tiles(s).map(t => t[0]));
  const node = [...w.graph.nodes.values()].find(n => n.kind === 'switch');
  assert.equal(p.why, null); assert.ok(p.signals.every(g => g.s === 0 && g.y === 44), 'for the way of the drag');
  const paths = p.signals.filter(g => g.kind === 'path').map(g => g.x); assert.equal(paths[0], platform); assert.ok(paths[1] < node.x + 1 && paths[1] >= node.x - 3, `${paths} switch at ${node.x}`); assert.equal(paths.length, 2);
  const xs = p.signals.map(g => g.x); assert.deepEqual(xs.slice(0, 3), [10, 18, 26]); for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 3, `${xs}`);
  const cash = w.money.cash, r = w.builder.signals(p.signals); assert.equal(r.cost, p.cost); assert.equal(w.money.cash, cash - p.cost); assert.equal(w.signals.size, xs.length);
  assert.equal(planSignals(w, chain, 'block', 8).why, 'thereAlready');
  assert.equal(w.builder.undo(), 'signals'); assert.equal(w.signals.size, 0); assert.equal(w.money.cash, cash);
  const back = planSignals(w, chainTo(w, { x: 25, y: 44, p: 0, s: 2 }, 12, 44), 'oneway', 4); assert.ok(back.signals.length > 2 && back.signals.every(g => g.s === 2 && g.kind === 'oneway'), 'the other way');
  w.money.cash = 100; assert.equal(planSignals(w, chain, 'block', 8).why, 'money'); assert.equal(w.builder.signals(p.signals).why, 'money'); assert.equal(w.signals.size, 0);
});

test('a whole line runs from switch to switch, also round a ring', () => {
  const w = wander(flatWorld('whole')); lay(w, 4, 44, 2, 0, '110S'); lay(w, 60, 44, 2, 0, 'R 3S L 20S');
  const line = wholeLine(w, { x: 20, y: 44, p: 0, s: 2 }); assert.equal(line[0].x, 4); assert.ok(line.at(-1).x >= 57 && line.at(-1).x <= 60, `${line.at(-1).x}`);
  assert.equal(planSignals(w, line, 'block', 12).signals.at(-1).kind, 'path');
  const r = wander(flatWorld('ring')); lay(r, 40, 40, 2, 0, '10S R R 10S R R 10S R R 10S R R'); const e = [...r.graph.edges.values()][0], [x, y, p, s] = e.pieces[3];
  assert.ok(wholeLine(r, { x, y, p, s }).length <= e.pieces.length + 2, 'once round');
});

test('taps go round: one way, the other way, both, none; from either side; the kind is changed first', () => {
  const ends = [{ x: 20, y: 44, p: 0, s: 0 }, { x: 21, y: 44, p: 0, s: 2 }];
  for (const [a, b] of [ends, [...ends].reverse()]) {
    const w = wander(flatWorld('taps')); lay(w, 4, 44, 2, 0, '40S'); const cash = w.money.cash, seen = [];
    for (let i = 0; i < 4; i++) { w.builder.signals(cycle(w, a, b, 'block')); seen.push([a, b].map(q => (w.signals.get(q.x, q.y, q.p, q.s) ? 1 : 0)).join('')); }
    assert.equal(seen.at(-1), '00', `${seen}`); assert.deepEqual(seen, ['10', '01', '11', '00'], 'the tapped side first');
    assert.ok(w.money.cash < cash, 'half comes back'); for (let i = 0; i < 4; i++) w.builder.undo(); assert.equal(w.money.cash, cash); assert.equal(w.signals.size, 0);
    w.builder.signals(cycle(w, a, b, 'block')); w.builder.signals(cycle(w, a, b, 'path')); assert.deepEqual([...w.signals.list.values()].map(g => g.kind), ['path']); assert.equal(w.signals.size, 1);
  }
});

test('path and one-way signals at random on random layouts: nothing touches, and a save goes on the same', () => {
  for (const seed of [21, 24, 27]) {
    const L = randomLayout(seed, 6, 10), w = L.w, kinds = ['path', 'oneway', 'block', 'path'];
    [...w.signals.list.values()].forEach((g, i) => w.signals.add(g.x, g.y, g.p, g.s, kinds[i % 4]));
    L.run(9000, () => assert.equal(touching(w).length, 0, `seed ${seed} step ${w.tick}`));
    const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); assert.equal(v.signals.size, w.signals.size);
    for (let i = 0; i < 600; i++) { w.step(); v.step(); }
    assert.equal(JSON.stringify(v.toSave().game), JSON.stringify(w.toSave().game), `seed ${seed}`);
  }
});

test('a save from before path signals (v15) loads and goes on the same', () => {
  const L = randomLayout(21, 5, 8), w = L.w; L.run(3000);
  const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 15; for (const t of old.game.rail.trains.trains) { delete t.behind; delete t.atRed; }
  const v = World.fromSave(old, w.map); assert.equal(v.signals.size, w.signals.size); assert.equal(v.trains.list.size, w.trains.list.size);
  for (let i = 0; i < 600; i++) { v.step(); assert.equal(touching(v).length, 0); }
});
