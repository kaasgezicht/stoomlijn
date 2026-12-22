// Orders beyond the stop list (PLAN §26.5.7): via points, stations passed without stopping, a platform of
// one's own, trains longer than the platform, and all of it in a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, touching } from './layouts.js';
import { planPieces } from '../../sim/build/pieces.js';
import { World } from '../../sim/world.js';
import { DWELL, carsLen } from '../../sim/rail/trains.js';
import { stops, routed } from '../../sim/rail/orders.js';

const run = (w, n, f = () => false) => { let i = 0; for (; i < n; i++) { w.step(); assert.equal(touching(w).length, 0, `touching at ${w.tick}`); if (f()) break; } return i; };
const head = tr => tr.path.at(-1);

/** A line with a loop beside it between x 40 and 70 (its far track at y 48), stations a and b at the ends. */
function loop() {
  const w = flatWorld('via'); lay(w, 4, 44, 2, 0, '110S'); lay(w, 40, 44, 2, 0, 'R 7S L 20S L 7S R');
  const d = w.stations.addDepot(4, 44), a = w.stations.add(14, 44, 4), b = w.stations.add(95, 44, 4); assert.ok(d.id && a.id && b.id);
  return { w, d, a, b, tr: w.trains.buy(d.id, 'tank', ['coach']) };
}
/** Which track of the loop the train takes on each trip, and the stations it stands at. */
function watch(w, tr, n) {
  const ways = [], at = []; let was = 0;
  run(w, n, () => { const h = head(tr); if (h.x === 55 && was !== 55) ways.push(h.y); was = h.x; if (tr.calling && at.at(-1) !== tr.station) at.push(tr.station); return false; });
  return { ways, at };
}

test('a via point: over that track on the way there, the shortest way back, and no stop at it', () => {
  const { w, a, b, tr } = loop(); w.orders.set(tr, [{ id: b.id }, { id: a.id }]);
  assert.ok(watch(w, tr, 5000).ways.every(y => y === 44), 'without it: straight on');
  w.orders.set(tr, [{ id: a.id }]); assert.equal(w.orders.addVia(tr, 55, 48, 0), true); assert.equal(w.orders.addVia(tr, 55, 48, 0), false, 'not twice'); assert.equal(w.orders.addVia(tr, 55, 60, 0), false, 'no track there');
  w.orders.add(tr, b.id); assert.deepEqual(tr.orders.map(o => o.id), [a.id, 0, b.id]);
  run(w, 4000, () => tr.station === a.id && tr.calling); let stood = 0;
  const { ways, at } = watch(w, tr, 9000); assert.ok(ways.length >= 4, `${ways}`);
  ways.forEach((y, i) => assert.equal(y, i % 2 ? 44 : 48, `${ways}`)); assert.deepEqual(at.slice(0, 4).map(id => id === a.id), [true, false, true, false]);
  run(w, 3000, () => { if (tr.v === 0 && head(tr).x > 41 && head(tr).x < 69) stood++; return false; }); assert.equal(stood, 0, 'it runs through');
  assert.deepEqual(w.orders.round(tr).missing, []); assert.ok([...w.orders.round(tr).edges.values()].some(e => e.pieces.some(([, y]) => y === 48)), 'shown in the round');
});

test('a via point right before the stop, or in its own platform, still lets the train stop there', () => {
  for (const x of [93, 94, 96]) {
    const { w, a, b, tr } = loop(); w.orders.set(tr, [{ id: a.id }, { via: [x, 44, 0] }, { id: b.id }]);
    run(w, 6000, () => tr.station === b.id && tr.calling); assert.equal(tr.station, b.id, `via at ${x}`); const [x0, , ] = w.stations.tiles(b).at(-1); assert.equal(head(tr).x, x0);
    run(w, 6000, () => tr.station === a.id && tr.calling); assert.equal(tr.station, a.id, 'and goes on');
  }
});

test('a via point whose track is lifted is left out, and shown as out of reach', () => {
  const { w, a, b, tr } = loop(); w.orders.set(tr, [{ id: a.id }, { via: [55, 48, 0] }, { id: b.id }]);
  w.builder.demolish(55, 48); assert.deepEqual(w.orders.round(tr).missing, [1]);
  run(w, 6000, () => tr.station === b.id && tr.calling); assert.equal(tr.station, b.id);
  w.orders.set(tr, [{ via: [20, 44, 0] }]); assert.equal(routed(tr), false, 'via points alone are no route'); run(w, 200); assert.equal(tr.lost, false);
});

test('through a station without stopping: the way leads over it; one stop is always left', () => {
  const w = flatWorld('pass'); lay(w, 4, 44, 2, 0, '110S'); lay(w, 40, 44, 2, 0, 'R 7S L 20S L 7S R');
  const d = w.stations.addDepot(4, 44), a = w.stations.add(14, 44, 4), b = w.stations.add(95, 44, 4), m = w.stations.add(55, 48, 4), tr = w.trains.buy(d.id, 'tank', ['coach']);
  w.orders.set(tr, [{ id: a.id }, { id: m.id, mode: 'pass' }, { id: b.id }]); run(w, 4000, () => tr.station === a.id && tr.calling);
  assert.equal(w.orders.nextFor(tr), b.id, 'riders get off at the next stop');
  const { ways, at } = watch(w, tr, 5000); assert.equal(ways[0], 48); assert.ok(!at.includes(m.id), `${at}`);
  w.orders.set(tr, [{ id: a.id, mode: 'none' }]); w.orders.cycle(tr, 0); assert.equal(tr.orders[0].mode, 'auto'); assert.ok(stops(tr.orders[0]));
});

/** Two platforms (y 44 and y2) behind a path signal at x 50. */
function platforms() {
  const w = flatWorld('platforms'); lay(w, 4, 44, 2, 0, '110S'); lay(w, 60, 44, 2, 0, 'R S L 14S L S R');
  const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12 / 160))); w.signals.add(50, 44, 0, 0, 'path');
  const s = w.stations.add(66, 44, 4); assert.equal(w.stations.add(66, y2, 4).id, s.id);
  const d = w.stations.addDepot(4, 44), far = w.stations.add(100, 44, 4);
  const next = lane => { const tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(tr.id, tr.why); w.orders.set(tr, [{ id: s.id, lane }, { id: far.id }]); return tr; };
  return { w, s, y2, next };
}

test('a platform of its own: the train goes there, and to the other when it stays taken for long', () => {
  const { w, s, y2, next } = platforms(); assert.deepEqual(w.orders.lanes(s), [44, y2]);
  const a = next(y2); run(w, 3000, () => a.station === s.id && a.v === 0); assert.equal(head(a).y, y2, 'its own'); a.hold = true;
  const b = next(y2); run(w, 3000, () => b.atRed); assert.equal(head(b).x, 50, 'first it waits'); run(w, 1500, () => b.station === s.id && b.v === 0); assert.equal(head(b).y, 44, 'then takes the other');
  run(w, 200); assert.equal(b.any, false, 'and the next time its own again');
});

test('the platform buttons go round; a platform taken away means any', () => {
  const { w, s, y2, next } = platforms(), tr = next(null), seen = [];
  for (let i = 0; i < 3; i++) { w.orders.nextLane(tr, 0); seen.push(tr.orders[0].lane); } assert.deepEqual(seen, [44, y2, null]);
  assert.equal(w.orders.goals(tr, s.id, y2).length, 4); assert.equal(w.orders.goals(tr, s.id, 99).length, 8);
});

test('a train with more wagons than the platform holds stops with its front at the end and stands longer', () => {
  const wait = n => {
    const { w, d, a, b } = loop(); w.trains.sell([...w.trains.list.keys()][0]); lay(w, 114, 44, 2, 0, '20S');
    const tr = w.trains.buy(d.id, 'tank', Array(n).fill('coach')); assert.ok(tr.id, tr.why); w.orders.set(tr, [{ id: b.id }, { id: a.id }]);
    run(w, 6000, () => tr.station === b.id && tr.calling); assert.equal(head(tr).x, w.stations.tiles(b).at(-1)[0]); return { wait: tr.wait, short: w.orders.tooShort(tr), len: carsLen('tank', tr.wagons), a, b };
  };
  const s = wait(2); assert.equal(s.wait, DWELL); assert.deepEqual(s.short, []);
  const l = wait(4); assert.ok(l.len > 4); assert.equal(l.wait, Math.round(DWELL * l.len / 4)); assert.deepEqual(l.short, [l.b.id, l.a.id]);
});

test('via points, platforms and passed stations are saved; a v16 save loads; a clone has the same route', () => {
  const { w, a, b, tr } = loop(); w.orders.set(tr, [{ id: a.id, lane: 44 }, { via: [55, 48, 0] }, { id: b.id }]);
  for (const n of [500, 200, 900]) {
    run(w, n); const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); assert.equal(v.hash(), w.hash());
    for (let i = 0; i < 1500; i++) { w.step(); v.step(); } assert.equal(v.hash(), w.hash(), `after ${n}`);
  }
  run(w, 3000, () => head(tr).x > 30); const c = w.trains.clone(tr.id); assert.ok(c.id, c.why); assert.deepEqual(c.orders, tr.orders);
  const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 16;
  for (const t of old.game.rail.trains.trains) { delete t.any; delete t.cut; t.orders = t.orders.filter(o => !o[3]).map(([id, m]) => [id, m]); t.at = 0; }
  const v = World.fromSave(old, w.map); assert.deepEqual(v.trains.list.get(tr.id).orders.map(o => o.lane), [null, null]); for (let i = 0; i < 500; i++) v.step();
});

test('a via point on a bridge and in a tunnel', () => {
  for (const kind of ['bridge', 'tunnel']) {
    const w = flatWorld(kind), m = w.map;
    const up = (x0, x1, h) => { for (let y = 40; y <= 48; y++) for (let x = x0; x <= x1; x++) m.setCorner(x, y, h); };
    if (kind === 'bridge') up(50, 56, 1); else up(50, 58, 9);
    const p = planPieces(w.track, { x: 4, y: 44, side: 2, h: 0, z: 16 }, [Array(kind === 'bridge' ? 46 : 45).fill('S'), { span: kind }, Array(30).fill('S')]);
    assert.ok(!p.error, `${kind}: ${p.error}`); const r = w.builder.build(p.pieces, p.spans); assert.notEqual(r.status, 'red', JSON.stringify(r.reasons));
    const q = p.pieces.find(a => a.span !== undefined && a.p >= 6), d = w.stations.addDepot(4, 44), a = w.stations.add(14, 44, 4), b = w.stations.add(74, 44, 4), tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(q && tr.id, `${b.why} ${tr.why}`);
    w.orders.set(tr, [{ id: a.id }]); assert.equal(w.orders.addVia(tr, q.x, q.y, q.p), true); w.orders.add(tr, b.id); assert.deepEqual(w.orders.round(tr).missing, []);
    let over = false; run(w, 6000, () => { over ||= tr.at === 2; return tr.station === b.id && tr.calling; }); assert.equal(tr.station, b.id); assert.ok(over, 'by way of it');
  }
});
