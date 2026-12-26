// Turning loops (V3, PLAN §66): every size, side and heading closes and can be built in one go with its signals; a
// train goes round and back at full speed with its engine in front, also with a route instead of turning on the
// spot; two trains don't lock each other in; one too long for the loop backs out; undo takes all of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layPath } from '../../sim/track/lay.js';
import { openEnds } from '../../sim/build/pieces.js';
import { anchorAt } from '../../sim/build/templates.js';
import { planLoop, headAt, LOOP_SIZES } from '../../sim/build/turnloop.js';
import { lockRisks } from '../../sim/rail/lockrisk.js';
import { World } from '../../sim/world.js';
import { flatWorld, touching } from './layouts.js';

const rich = w => { w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e5 }); return w; };
const ends = w => openEnds(w.track, w.graph);
/** A line along y = 40 from x = 5, `n` long, with a depot at its start. */
function line(name, n = 70) {
  const w = rich(flatWorld(name, 160, 96)); layPath(w.track, { x: 5, y: 40, side: 2, h: 0, z: 16 }, `${n}S`);
  return { w, d: w.stations.addDepot(5, 40) };
}
const atEnd = (w, size, mirror) => planLoop(w.track, ends(w).find(e => e.x > 20), size, mirror);
const loops = w => [...w.graph.edges.values()].filter(e => e.a === e.b);

test('all sizes, both sides, all eight headings: it closes, is green, has one switch and two signals, and undo takes it away', () => {
  for (const size of LOOP_SIZES) for (const mirror of [false, true]) for (let h = 0; h < 8; h++) for (const side of h % 2 ? [[2, 3], [3, 0], [0, 1], [1, 2]][(h - 1) / 2] : [[2, 3, 0, 1][h / 2]]) {
    const w = rich(flatWorld('shapes', 160, 160)), what = `${size} ${mirror} ${h} ${side}`;
    layPath(w.track, { x: 80, y: 80, side, h, z: 16 }, '6S');
    const e = ends(w).find(e => e.h === h), n0 = w.track.count, cash = w.money.cash, p = planLoop(w.track, e, size, mirror);
    assert.equal(p.error, null, what);
    const r = w.builder.loop(p); assert.equal(r.status, 'green', `${what} ${JSON.stringify(r.reasons)}`);
    assert.equal(cash - w.money.cash, r.cost.total, what); assert.ok(r.cost.signals > 0);
    const own = loops(w); assert.equal(own.length, 1, what); assert.ok(own[0].len <= p.ring + 1.1, what); assert.equal(w.signals.size, 2, what);
    assert.equal([...w.graph.nodes.values()].filter(q => q.kind === 'switch').length, 1, what); assert.equal(ends(w).length, 1, what);
    assert.ok(p.room > (size === 'small' ? 8 : size === 'medium' ? 12.5 : 19), `${what}: room ${p.room}`);
    assert.equal(w.builder.undo(), 'works'); assert.deepEqual([w.track.count, w.signals.size, w.money.cash], [n0, 0, cash], what);
  }
});

test('beside a line that goes on, along the grid and diagonal: its switch stays set for the line', () => {
  for (const diag of [false, true]) for (const mirror of [false, true]) {
    const w = rich(flatWorld('beside', 160, 160)); layPath(w.track, diag ? { x: 40, y: 40, side: 3, h: 1, z: 16 } : { x: 40, y: 80, side: 2, h: 0, z: 16 }, diag ? '100S' : '70S');
    const a = diag ? anchorAt(w.track, 55, 55) || anchorAt(w.track, 55, 56) : anchorAt(w.track, 60, 80), p = planLoop(w.track, headAt(a), 'small', mirror);
    assert.equal(p.error, null); assert.ok(p.set, 'its switch is known'); const r = w.builder.loop(p); assert.equal(r.status, 'green', JSON.stringify(r.reasons));
    const [node, i] = [...w.graph.nodes.values()].flatMap(n => n.ends.map((e, i) => [n, i, `${e.x},${e.y},${e.p}`])).find(q => q[2] === p.set[0]), to = w.trains.way(node, i);
    assert.equal(`${to.x},${to.y},${to.p}`, p.set[1]);
  }
});

test('in, round, and back at full speed, its engine in front; whatever the switch is set to', () => {
  for (const flip of [false, true]) {
    const { w, d } = line('round'), p = atEnd(w, 'small', false); w.builder.loop(p);
    const tr = w.trains.buy(d.id, 'mixed', ['coach', 'coach']); assert.ok(tr.id, tr.why);
    if (flip) for (const s of w.trains.switchList()) w.trains.flip(s.node, s.i);
    let far = 0, back = 0, stood = 0;
    for (let i = 0; i < 4000 && !back; i++) { w.step(); const h = tr.path.at(-1); far = Math.max(far, h.x); if (far > 76 && tr.v === 0) stood++; if (far > 76 && h.x < 45 && h.y === 40) back = w.trains.speedKmh(tr); }
    assert.ok(far > 80, `into the loop (${far})`); assert.equal(stood, 0, 'without standing still'); assert.equal(tr.flip, false, 'engine in front'); assert.ok(back > 46, `faster than tender first (${back} km/h)`);
  }
});

test('a train with a route takes the loop rather than turn on the spot, when it is within reach', () => {
  for (const near of [true, false]) {
    const { w, d } = line('route', near ? 60 : 130); w.builder.loop(atEnd(w, 'small', true));
    const a = w.stations.add(12, 40, 4), b = w.stations.add(50, 40, 4), tr = w.trains.buy(d.id, 'mixed', ['coach', 'coach']);
    w.orders.set(tr, [{ id: b.id, mode: 'auto' }, { id: a.id, mode: 'auto' }]);
    let calls = 0, was = 0, flips = 0, far = 0; for (let i = 0; i < 9000 && calls < 3; i++) { const f = tr.flip; w.step(); far = Math.max(far, tr.path.at(-1).x); if (tr.station === b.id && was !== b.id) calls++; was = tr.station || was; if (tr.flip !== f && !f && tr.path.at(-1).x > 30) flips++; }      // with the engine at the back turning on the spot is right: it leaves in front (PLAN §112)
    assert.ok(calls >= 2, `it keeps calling (${calls})`); assert.ok(!near || flips === 0, 'round the loop'); assert.ok(near || far < 80, `too far off: on the spot (${far})`);
  }
});

test('two trains on the line don\'t lock each other in: at one end a loop, or at both; with and without a route', () => {
  for (const both of [false, true]) for (const routed of [false, true]) {
    const w = rich(flatWorld('two', 160, 96)); layPath(w.track, { x: 40, y: 40, side: 2, h: 0, z: 16 }, '70S');
    const what = `${both ? 'both ends' : 'one end'} ${routed ? 'routed' : 'free'}`;
    for (const e of ends(w)) if (both || e.x > 60) assert.equal(w.builder.loop(planLoop(w.track, e, 'medium', false)).status, 'green');
    let d; if (both) { layPath(w.track, { x: 70, y: 40, side: 2, h: 0, z: 16 }, 'R 4S'); const e = ends(w)[0]; d = w.stations.addDepot(e.from[0], e.from[1]); } else d = w.stations.addDepot(40, 40);
    const a = w.stations.add(48, 40, 4), b = w.stations.add(95, 40, 4), T = []; assert.ok(d.id && a.id && b.id, `${d.why} ${a.why} ${b.why}`);
    for (let k = 0; k < 2; k++) { const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(tr.id, tr.why); T.push(tr); if (routed) w.orders.set(tr, [{ id: a.id, mode: 'auto' }, { id: b.id, mode: 'auto' }]); for (let i = 0; i < 400; i++) w.step(); }
    const n = T.map(() => 0), was = T.map(() => 0); let still = 0, worst = 0;
    for (let i = 0; i < 20000; i++) {
      w.step(); T.forEach((t, k) => { if (t.station && t.station !== was[k]) { n[k]++; was[k] = t.station; } });
      still = T.every(t => t.v === 0 && !t.wait) ? still + 1 : 0; worst = Math.max(worst, still); if (i % 50 === 0) assert.equal(touching(w).length || 0, 0, `${what}: apart`);
    }
    assert.ok(Math.min(...n) > 12, `${what}: both keep going to and fro (${n})`); assert.ok(worst < 200, `${what}: never both waiting for long (${worst})`); assert.equal(w.stuck.list.length, 0, what);
  }
});

test('too long for the loop: it backs out again, and a route turns it on the spot', () => {
  const { w, d } = line('long', 90), p = atEnd(w, 'small', false); w.builder.loop(p);
  const tr = w.trains.buy(d.id, 'mixed', Array(8).fill('longCoach')); assert.ok(tr.len > p.ring, `${tr.len} ${p.ring} ${tr.why}`);
  let turned = 0, back = false; for (let i = 0; i < 9000 && !back; i++) { const f = tr.flip; w.step(); if (f !== tr.flip) turned++; back = turned > 0 && tr.path.at(-1).x < 60; }
  assert.ok(back && turned % 2 === 1, `out again (${turned})`);
  const a = w.stations.add(20, 40, 8), b = w.stations.add(60, 40, 8); w.orders.set(tr, [{ id: b.id, mode: 'auto' }, { id: a.id, mode: 'auto' }]);
  let n = 0, was = 0; for (let i = 0; i < 20000; i++) { w.step(); if (tr.station && tr.station !== was) { n++; was = tr.station; } } assert.ok(n > 5, `it goes on calling (${n})`);
});

test('a save in the middle of the loop goes on the same', () => {
  const { w, d } = line('saved'); w.builder.loop(atEnd(w, 'medium', false)); const tr = w.trains.buy(d.id, 'tank', ['coach']);
  for (let i = 0; i < 4000 && tr.path.at(-1).y === 40; i++) w.step();
  const r = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); for (let i = 0; i < 1500; i++) { w.step(); r.step(); } assert.equal(r.hash(), w.hash());
});

test('the warning for lines that can lock counts a loop as room for two trains', () => {
  const { w, d } = line('risk'); w.builder.loop(atEnd(w, 'medium', false));
  const a = w.stations.add(20, 40, 4), b = w.stations.add(60, 40, 4), rounds = new Map();
  for (let k = 0; k < 3; k++) {
    const tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(tr.id, tr.why); w.orders.set(tr, [{ id: a.id, mode: 'auto' }, { id: b.id, mode: 'auto' }]); rounds.set(tr.id, w.orders.round(tr));
    const r = lockRisks(w, rounds); assert.equal(r.length, k < 2 ? 0 : 1, `${k + 1} trains`); if (k === 2) assert.equal(r[0].most, 2);
    for (let i = 0; i < 300; i++) w.step();
  }
});

test('no room: red with the reason, and nothing is built or paid', () => {
  for (const what of ['water', 'edge']) {
    const { w } = line('full', what === 'edge' ? 150 : 70), n = w.track.count, cash = w.money.cash;
    if (what === 'water') for (let y = 42; y < 50; y++) for (let x = 60; x < 110; x++) w.map.setFlags(x, y, 1);
    const p = planLoop(w.track, ends(w).find(e => e.x > 20), 'large', false), r = w.builder.loop(p);
    assert.equal(r.status, 'red', what); assert.ok(r.reasons.length > 0, `${what}: with a reason`);
    assert.deepEqual([w.track.count, w.signals.size, w.money.cash], [n, 0, cash], what);
  }
});
