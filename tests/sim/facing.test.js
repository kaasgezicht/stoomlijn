// The engine in front (N1, PLAN §100.1): with loops at both ends, built in any way, a train that starts backwards is right within a round and
// stays so; a loop at one end is used; riders and depots go with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { lengthOf, partsOf } from '../../sim/rail/trains.js';
import { flipPiece } from '../../sim/rail/path.js';
import { layPath } from '../../sim/track/lay.js';
import { RailPlayer, field } from './railplayer.js';
import { build, run } from './loopcases.js';

const BOTH = { 'on the line\'s ends': {}, 'without signals': { signals: false }, 'from single pieces': { hand: 'pear' }, 'to the left': { hand: 'left' }, 'the line goes on past it': { stub: 3 }, 'and far past it': { stub: 12, n: 72 },
  'a third station on the line past it': { stub: 12, n: 76, third: true }, 'a long train': { cars: 8, n: 90, b: 100, size: 'large' }, 'far from the station': { n: 110, b: 80 }, 'a tank engine': { loco: 'tank' } };
for (const route of [true, false]) test(`loops at both ends, ${route ? 'with' : 'without'} a route: starting forwards or backwards the engine is in front within a round and stays there`, () => {
  for (const [what, o] of Object.entries(BOTH)) for (const back of [false, true]) {
    const r = run({ ...o, route, back }, 9000); assert.equal(r.tender, 0, `${what}, back ${back}: ${JSON.stringify(r)}`); assert.equal(r.spots, 0, what); assert.ok(r.loops && r.calls > 5, `${what}: ${JSON.stringify(r)}`);
  }
});

test('a loop at one end only: the train goes round it, and is backwards about half the way, as without one', () => {
  for (const back of [false, true]) { const r = run({ ends: 'east', route: false, back }); assert.ok(r.loops, 'round the loop'); assert.ok(r.tender > 0.4 && r.tender < 0.6, `${r.tender}`); assert.ok(r.calls > 15); }
  const none = run({ ends: '' }); assert.ok(none.tender < 0.6 && !none.loops);
  // with a route it never leaves the end with the loop backwards: round the loop when it came in front, turned on the spot when not (PLAN §112)
  for (const back of [false, true]) {
    const r = run({ ends: 'east', back }); assert.ok(r.tender > 0.4 && r.tender < 0.6, `${r.tender}`); assert.ok(r.calls > 15);
    const { w, tr, a, b } = build({ ends: 'east', back }); let was = 0, all = 0, wrong = 0, legs = 0, round = false;
    for (let i = 0; i < 12000; i++) {
      w.step(); if (Math.abs(tr.path.at(-1).y - 64) > 3 && tr.path.at(-1).x > 90) round = true; if (tr.station && tr.station !== was) { if (tr.station === a.id && was === b.id) { legs++; assert.ok(wrong < 1, `leg ${legs}: ${wrong.toFixed(1)} of ${all.toFixed(1)} tiles backwards`); } was = tr.station; all = wrong = 0; }
      all += tr.lastMove; if (tr.flip) wrong += tr.lastMove;
    }
    assert.ok(legs > 6); if (back) assert.ok(round, 'round the loop when it comes with the engine in front');
  }
});

test('a train without a route sets the switch into the loop itself', () => {
  const { w, tr } = build({ stub: 12, n: 72, route: false }), ahead = () => JSON.stringify([...w.trains.switches]), before = ahead(); assert.equal(tr.orders.length, 0);
  for (let i = 0; i < 3000 && ahead() === before; i++) w.step(); assert.notEqual(ahead(), before, 'set by the train');
});

test('a loop too short for the train is known to be, one that fits is not', () => {
  for (const [car, cars, short] of [['coach', 2, false], ['longCoach', 10, true]]) { const { w, tr } = build({ n: 90, b: 100 }); tr.wagons = Array(cars).fill(car); tr.len = lengthOf(partsOf(tr.loco, tr.wagons)); const q = [tr.path.at(-1), flipPiece(tr.path[0])], round = Math.min(...q.map(p => w.facing.loop(p))); assert.equal(round < tr.len + 0.5, short, `${tr.len}`); }
});

test('a depot with a loop behind it: a train sent there stops in it, and goes on', () => {
  for (const route of [true, false]) {
    const { w, tr } = build({ route, ends: 'west', n: 60, depotEnd: true }); for (let i = 0; i < 1500; i++) w.step(); assert.equal(w.stations.depots.size, 2);
    w.orders.toDepot(tr); let i = 0; for (; i < 6000 && !tr.hold; i++) w.step(); assert.ok(tr.hold && w.trains.inDepot(tr), `it stands in a depot (${i})`);
    tr.hold = false; tr.wear = 0.9; for (i = 0; i < 9000 && tr.wear > 0.5; i++) w.step(); assert.ok(tr.wear < 0.5, 'overhauled by itself when due');
    const x = tr.path.at(-1).x; let far = 0; for (i = 0; i < 4000; i++) { w.step(); far = Math.max(far, Math.abs(tr.path.at(-1).x - x)); } assert.ok(far > 20, 'and on its way again');
  }
});

test('riders of a train without a route get off before a loop would only take them back', () => {
  const { w, tr } = build({ route: false }), stale = () => (w.passengers.riders.get(tr.id) || []).filter(g => w.tick - g.t > 3000).length;
  for (const s of w.stations.list.values()) w.passengers.queue(s.id).n = 60;
  for (let i = 0; i < 9000; i++) { w.step(); if (i % 500 === 0) { for (const s of w.stations.list.values()) w.passengers.queue(s.id).n = 60; assert.equal(stale(), 0, `at ${i}`); } }
});

test('a save on the way goes on the same', () => {
  for (const route of [true, false]) {
    const { w } = build({ route, back: true, stub: 12, n: 72 }); for (let i = 0; i < 700; i++) w.step();
    const r = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); for (let i = 0; i < 3000; i++) { w.step(); r.step(); } assert.equal(r.hash(), w.hash());
  }
});

test('a loop drawn in one go with the Draw tool closes on its own line, in every direction, and never the way that leads round for ever', () => {
  let good = 0; const all = 48;
  for (let n = 0; n < all; n++) {
    const w = field(n % 2 ? (x, y) => 8 + 1.5 * Math.sin(x / 9) + 1.5 * Math.cos(y / 11) : () => 8, null, 128), p = new RailPlayer(w), a = n / all * Math.PI * 2, r = 5 + n % 6, [ux, uy] = [Math.cos(a), Math.sin(a)], j = k => 0.35 * Math.sin(k * 7.3 + n), pts = [];
    for (let s = 0; s <= 18; s += 1.5) pts.push([64 - ux * (18 + r - s) + j(s), 64 - uy * (18 + r - s) + j(s + 1)]);
    for (let i = 1; i <= 30; i++) { const b = a + Math.PI + i / 30 * Math.PI * 2 * (n % 4 < 2 ? 1 : -1); pts.push([64 + r * Math.cos(b) + j(i), 64 + r * Math.sin(b) + j(i + 2)]); }
    assert.notEqual(p.draw(pts).state, 'red', `stroke ${n}`); assert.notEqual(p.build().status, 'red');
    const ends = [...w.graph.nodes.values()].filter(q => q.kind === 'end'), e = ends[0].ends[0], round = w.facing.loop({ x: e.x, y: e.y, p: e.p, s: e.s }) < Infinity;
    if (ends.length === 1) assert.ok(round, `${n}: a way back out`); if (round) good++;
  }
  assert.ok(good >= all * 0.9, `${good} of ${all}`);
});

test('a loop drawn from a line\'s end back to the line: whatever its size, a train goes round it', () => {
  for (const r of [5, 6, 7, 8, 9, 10]) {
    const w = field(() => 8, null, 128); layPath(w.track, { x: 20, y: 60, side: 2, h: 0, z: 16 }, '50S'); const p = new RailPlayer(w), pts = [[70, 60.5]];
    for (let i = 0; i <= 26; i++) { const a = -Math.PI / 2 + i / 26 * Math.PI * 1.75; pts.push([76 + r * Math.cos(a), 60.5 + r + r * Math.sin(a)]); } pts.push([68.5, 60.6]);
    assert.notEqual(p.draw(pts).state, 'red'); p.build(); const d = w.stations.addDepot(20, 60), s = w.stations.add(60, 60, 4), tr = w.trains.buy(d.id, 'mixed', ['coach', 'coach']); w.stations.add(24, 60, 4);
    let calls = 0, was = 0, spots = 0; for (let i = 0; i < 4000; i++) { const f = tr.flip; w.step(); if (tr.flip !== f && tr.path.at(-1).x > 55) spots++; if (tr.station === s.id && was !== s.id) calls++; was = tr.station; } assert.ok(calls > 6 && !spots, `radius ${r}: ${calls} calls, turned ${spots}`);
  }
});
