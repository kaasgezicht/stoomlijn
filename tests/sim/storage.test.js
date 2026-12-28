// Trains stored in a depot (PLAN §122): Go to depot takes a train off the line, into the depot chosen, as many as come; Send out brings it back when there is
// room; what a depot does for a train it does for a stored one; in there nothing costs, wears or counts against it; without orders the repair engine stands still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { STOCK, TRACK } from '../../sim/data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../../sim/clock.js';
import { layPath } from '../../sim/track/lay.js';
import { touching } from './layouts.js';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const PEOPLE = [{ n: 12, from: 1, t: 0, stops: 2, to: null }];
const again = w => World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
/** A line of 90 tiles, a depot at x = 5, stations at 20 and 60; more: other depots on it. */
function setup({ more = [], path = '90S' } = {}) {
  const map = new TileMap(128, 64); map.heights.fill(4); map.sites = { villages: [], industries: [] };
  const w = new World('storage', { map }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, path); const d = w.stations.addDepot(5, 20), a = w.stations.add(20, 20, 4), b = w.stations.add(60, 20, 4), ds = more.map(x => w.stations.addDepot(x, 20)); assert.ok(d.id && a.id && b.id && ds.every(q => q.id), JSON.stringify([d, a, b, ds]));
  const buy = (wagons = ['coach'], loco = 'tank', at = d) => { const tr = w.trains.buy(at.id, loco, wagons); assert.ok(tr.id, tr.why); return tr; };
  const go = (tr, stops = [a, b]) => { w.orders.set(tr, stops.map(s => ({ id: s.id }))); return tr; };
  const wear = (x0, x1, v = 0.8) => { for (let x = x0; x <= x1; x++) w.wear.set(w.trains.key(x, 20, 0), TRACK.life * v); };
  return { w, d, a, b, ds, buy, go, wear, key: x => w.trains.key(x, 20, 0) };
}
/** Bought, run to station b, sent to the depot, stored. */
const stored = (s, tr = s.go(s.buy())) => { run(s.w, 6000, () => tr.path.at(-1).x > 30); s.w.orders.toDepot(tr, s.d.id); const n = run(s.w, 6000, () => s.w.storage.has(tr)); assert.ok(n < 6000, 'stored'); return tr; };

test('three trains sent to one depot are all stored, and the line is free', () => {
  const s = setup(), { w, d } = s, ts = [];
  for (let i = 0; i < 3; i++) { const tr = s.go(s.buy()); ts.push(tr); run(w, 6000, () => tr.path.at(-1).x > 30 + 8 * (2 - i)); tr.hold = true; run(w, 200); }
  for (const tr of ts) { tr.hold = false; w.orders.toDepot(tr); }
  run(w, 9000, () => { assert.ok(!touching(w).length); return ts.every(t => w.storage.has(t)); });
  assert.deepEqual(w.storage.at(d.id).map(t => t.id).sort(), ts.map(t => t.id)); assert.equal(w.trains.list.size, 0); assert.equal(w.trains.occ.size, 0); assert.equal(w.claims.res.size, 0);
  assert.ok(s.buy().id, 'the next train can be bought there'); assert.equal(w.stuck.list.length, 0);
});

test('the repair engine stands still when done or when its work is taken away; the player sends it back', () => {
  const s = setup(), { w, key } = s, tr = s.buy([], 'crane'); s.wear(40, 44); for (let x = 40; x <= 44; x++) w.repair.add(tr, key(x));
  run(w, 9000, () => !tr.job.size); assert.equal(tr.job.size, 0); const x = tr.path.at(-1).x; run(w, 1000); assert.equal(tr.path.at(-1).x, x); assert.ok(x > 30 && !tr.v && !tr.depotRun);
  s.wear(70, 74); for (let q = 70; q <= 74; q++) w.repair.add(tr, key(q)); run(w, 150); w.repair.clear(tr); run(w, 1500); const y = tr.path.at(-1).x; run(w, 500); assert.equal(tr.path.at(-1).x, y); assert.ok(!tr.v && !tr.depotRun);
  w.orders.toDepot(tr); run(w, 9000, () => w.storage.has(tr)); assert.ok(w.storage.has(tr));
  // work for one in storage: it comes out by itself, does it, and stays out
  s.wear(40, 42); for (let q = 40; q <= 42; q++) assert.ok(w.repair.add(tr, key(q))); assert.equal(tr.out, true); run(w, 20); const out = w.trains.list.get(tr.id); assert.ok(out, 'out'); assert.equal(out.job.size, 3); run(w, 9000, () => !out.job.size); run(w, 600); assert.ok(!out.job.size && !w.storage.has(out) && !out.v, 'the player took it out, it stays out');
  assert.equal(w.repair.nearest([key(41)])?.id ?? tr.id, tr.id);
});

test('given work in storage and that taken away again: it stays in', () => {
  const s = setup(), { w, key } = s, tr = s.buy([], 'crane'); w.orders.toDepot(tr); assert.ok(tr.inside > 0, 'at once: it stood in the depot'); run(w, 100, () => w.storage.has(tr)); assert.ok(w.storage.has(tr)); const o = s.buy(); s.wear(40, 42); w.repair.add(tr, key(40)); run(w, 50); assert.ok(w.storage.has(tr) && tr.out, 'another stands before the door');
  w.storage.keep(tr); assert.equal(tr.job.size, 0); s.go(o); run(w, 900); assert.ok(w.storage.has(tr));
});

test('the track office takes an engine from storage and has it brought back; one the player sent out stays out', () => {
  const s = setup({ more: [94] }), { w, d } = s, tr = s.buy([], 'crane'); w.orders.toDepot(tr); w.office.built = true; w.office.set('least', 1); s.wear(82, 86, 0.95);
  run(w, 300); assert.ok(w.trains.list.has(tr.id) && w.trains.get(tr.id).job.size, `it went (${w.office.why})`); run(w, 15000, () => w.trains.stored.has(tr.id)); assert.equal(w.storage.at(d.id)[0]?.id, tr.id, 'to the depot it came from, not the nearer one'); assert.equal(w.wear.stages[3], 0);
  const v = again(w); s.wear(82, 84, 0.95); w.storage.send(w.trains.get(tr.id)); run(w, 60); const o = w.trains.list.get(tr.id); run(w, 15000, () => !o.job.size && w.tick % 100 === 0 && !w.wear.stages[3]); assert.ok(v.storage.at(d.id).length === 1);
  // the track at the depot itself is mended too, with another train stored there
  const m = setup(), k = m.go(m.buy()), r = m.buy; run(m.w, 6000, () => k.path.at(-1).x > 40); const q = r([], 'crane'); m.w.orders.toDepot(q); m.w.orders.toDepot(k); run(m.w, 6000, () => m.w.storage.has(k)); m.w.office.built = true; m.w.office.set('least', 1); m.wear(5, 8, 0.95); run(m.w, 12000, () => !m.w.wear.stages[3] && m.w.trains.stored.size === 2 && m.w.tick % 50 === 0); assert.ok(m.w.wear.of(m.key(5)) < 0.05 && m.w.trains.stored.size === 2, `${m.w.wear.of(m.key(5))}`);
  const c = setup(), e = c.buy([], 'crane'); c.w.office.built = true; c.w.office.set('least', 1); c.w.orders.toDepot(e); e.gang = false; c.wear(40, 44, 0.95); run(c.w, 500); assert.ok(c.w.storage.has(e), 'not one kept out of it');
});

test('sent out: by the door, on with its route, its things as they were', () => {
  const s = setup(), { w, a, b } = s; let tr = stored(s); tr.name = 'Betsy'; const was = { wagons: tr.wagons.join(), orders: JSON.stringify(tr.orders), at: tr.at, wear: tr.wear, coal: tr.coal, id: tr.id };
  assert.equal(w.storage.send(tr), null); tr = w.trains.list.get(was.id); assert.ok(tr); assert.equal(w.trains.stored.size, 0); assert.equal(w.trains.inDepot(tr).id, s.d.id); assert.deepEqual({ wagons: tr.wagons.join(), orders: JSON.stringify(tr.orders), at: tr.at, wear: tr.wear, coal: tr.coal, id: tr.id }, was); assert.equal(tr.name, 'Betsy');
  const calls = new Set(); run(w, 9000, () => { if (tr.station) calls.add(tr.station); return calls.size > 1; }); assert.deepEqual([...calls].sort(), [a.id, b.id].sort());
  // without stops it stands before the depot
  let n = s.buy(['coach']); w.orders.toDepot(n); run(w, 100, () => w.storage.has(n)); w.storage.send(n); run(w, 200); n = w.trains.list.get(n.id); assert.ok(n && n.v === 0 && !n.hold);
});

test('with the track before the door taken it waits inside, one at a time; it can be called off', () => {
  const s = setup(), { w } = s, x = stored(s), y = stored(s), o = s.buy(); o.hold = true; run(w, 20);
  assert.equal(w.storage.send(x), 'depotBusy'); assert.equal(w.storage.send(y), 'depotBusy'); run(w, 300); assert.equal(w.trains.stored.size, 2); w.storage.keep(y); const v = again(w); assert.deepEqual([...v.trains.stored.values()].map(t => t.out), [true, false]);
  for (const q of [w, v]) { const p = q.trains.list.get(o.id); q.orders.set(p, [{ id: s.a.id }, { id: s.b.id }]); p.hold = false; run(q, 3000, () => { assert.ok(!touching(q).length); return q.trains.stored.size === 1; }); assert.ok(q.trains.list.has(x.id) && q.trains.stored.has(y.id)); run(q, 600); assert.equal(q.trains.stored.size, 1); } assert.equal(v.hash(), w.hash());
});

test('a train on its way in is not met by one that comes out', () => {
  const s = setup(), { w } = s, x = stored(s), o = s.go(s.buy()); run(w, 6000, () => o.path.at(-1).x > 40); w.orders.toDepot(o); run(w, 3000, () => o.path.at(-1).x < 16);
  const why = w.storage.send(x); assert.equal(why, 'depotBusy'); run(w, 6000, () => { assert.ok(!touching(w).length); return w.storage.has(o) && !w.storage.has(x); }); assert.ok(w.storage.has(o) && w.trains.list.has(x.id)); assert.equal(w.stuck.list.length, 0);
});

test('sold, other wagons, an overhaul, a copy: from storage as in a depot', () => {
  const s = setup(), { w, d } = s, tr = stored(s); tr.wear = 0.6; const o = s.buy(), cash = w.money.cash;
  const r = w.trains.recompose(tr.id, ['coach', 'coach']); assert.ok(r.tr, r.why); assert.equal(r.cost, STOCK.wagons.coach.price); assert.equal(w.money.cash, cash - r.cost); assert.ok(w.storage.has(tr) && tr.wagons.length === 2 && w.trains.list.has(o.id), 'the track before the door is taken: no matter');
  assert.equal(w.upkeep.overhaul(tr), null); run(w, TICKS_PER_MONTH, () => tr.wear < 0.01 && !tr.wait); assert.ok(tr.wear < 0.01 && w.storage.has(tr)); assert.equal(w.storage.why(tr), 'depotBusy');
  s.go(o); run(w, 900, () => o.path.at(-1).x > 25); const c = w.trains.clone(tr.id); assert.ok(c.id && w.trains.list.has(c.id), c.why); assert.deepEqual([c.wagons, c.orders.length], [tr.wagons, tr.orders.length]);
  const m = w.money.cash; assert.ok(w.trains.sell(tr.id)); assert.ok(w.money.cash > m); assert.equal(w.trains.stored.size, 0); assert.equal(w.trains.get(tr.id), undefined); assert.equal(w.storage.at(d.id).length, 0);
  // an overhaul in there takes its time also when it is sent out
  const q = setup(), e = stored(q); e.wear = 0.6; assert.equal(q.w.upkeep.overhaul(e), null); assert.ok(e.wait > 0); assert.equal(q.w.storage.send(e), 'work'); run(q.w, 20); assert.ok(q.w.storage.has(e)); run(q.w, 6000, () => !q.w.storage.has(e)); assert.ok(q.w.trains.list.has(e.id) && q.w.trains.list.get(e.id).wear < 0.01);
});

test('storing costs nothing and changes nothing on paper: value, figures, running costs, wear', () => {
  const s = setup(), { w } = s, tr = s.go(s.buy()); run(w, 6000, () => tr.path.at(-1).x > 40); w.orders.toDepot(tr); let before = 0; run(w, 6000, () => { before = w.books.value(w); return w.storage.has(tr); });
  assert.ok(Math.abs(w.books.value(w) - before) < 200, `${before} ${w.books.value(w)}`); const run0 = w.money.total.running, wear = tr.wear, coal = tr.coal, km = JSON.stringify(w.money.trains.get(tr.id)), iron = w.stores.have.iron;
  run(w, TICKS_PER_MONTH * 2 - w.tick % TICKS_PER_MONTH); assert.equal(w.money.total.running, run0); assert.deepEqual([tr.wear, tr.coal, w.stores.have.iron], [wear, coal, iron]); assert.ok(w.money.trains.get(tr.id) && km, 'its figures are kept'); assert.ok(w.books.trains.size === 0 || w.books.trains.has(tr.id));
  w.storage.send(tr); run(w, TICKS_PER_DAY * 2); assert.ok(w.money.total.running < run0, 'out again it costs');
});

test('people on board get out and pay nothing; the load stays', () => {
  const s = setup(), { w } = s, tr = s.go(s.buy(['coach', 'bigHopper'])); run(w, 6000, () => tr.path.at(-1).x > 40);
  s.w.passengers.riders.set(tr.id, structuredClone(PEOPLE)); assert.ok(w.passengers.onBoard(tr.id) > 0); w.gantry.loadsOf(tr)[1].t = 20; Object.assign(w.gantry.loadsOf(tr)[1], { k: 'coal' }); const fares = w.money.total.fares;
  w.orders.toDepot(tr); run(w, 6000, () => w.storage.has(tr)); assert.equal(w.passengers.onBoard(tr.id), 0); assert.equal(w.money.total.fares, fares); assert.equal(w.gantry.onBoard(tr), 20); w.storage.send(tr); assert.equal(w.gantry.onBoard(w.trains.list.get(tr.id)), 20);
});

test('which depot: all on this track, the nearest first, with what is stored there; the one chosen is where it goes', () => {
  const s = setup({ more: [94] }), { w, d, ds: [far] } = s, tr = s.go(s.buy()); layPath(w.track, { x: 5, y: 40, side: 2, h: 0, z: 16 }, '30S'); const off = w.stations.addDepot(5, 40); assert.ok(off.id);
  run(w, 6000, () => tr.path.at(-1).x > 30); const c = w.storage.choices(tr); assert.deepEqual(c.map(q => q.d.id), [d.id, far.id], 'not the one on other track'); assert.ok(c[0].tiles > 15 && c[0].tiles < c[1].tiles && c.every(q => q.n === 0), JSON.stringify(c.map(q => q.tiles)));
  w.orders.toDepot(tr, far.id); assert.equal(tr.depotTo, far.id); run(w, 100); assert.ok(!w.storage.has(tr)); assert.equal(again(w).trains.get(tr.id).depotTo, far.id); run(w, 9000, () => w.storage.has(tr)); assert.equal(w.storage.at(far.id)[0], tr); assert.equal(w.storage.choices(tr)[0].n, 1);
  // called off, chosen anew, and the nearest without a choice
  const o = s.go(s.buy()); run(w, 6000, () => o.path.at(-1).x > 30); w.orders.toDepot(o, far.id); w.orders.toDepot(o, d.id); assert.deepEqual([o.depotRun, o.depotTo], ['stay', d.id]); w.orders.toDepot(o); assert.deepEqual([o.depotRun, o.depotTo], ['', 0]); w.orders.toDepot(o); assert.equal(o.depotTo, d.id);
});

test('none on this track, and one it has no way to: said so, not chosen', () => {
  const s = setup({ more: [94] }), { w, d, ds: [far] } = s, tr = s.go(s.buy()); run(w, 6000, () => tr.path.at(-1).x > 30); tr.hold = true; run(w, 200);
  for (const m of [0, 2]) if (!w.signals.whyNot(75, 20, 0, m)) { w.signals.add(75, 20, 0, m, 'oneway'); const c = w.storage.choices(tr); if (c.at(-1).tiles === null) { assert.deepEqual(c.map(q => q.d.id), [d.id, far.id]); assert.ok(c[0].tiles > 0); break; } w.signals.remove(75, 20, 0, m); }
  assert.equal(w.storage.choices(tr).at(-1).tiles, null, 'the one-way signal shuts the way'); w.stations.dropDepot(far.id); w.stations.dropDepot(d.id); assert.deepEqual(w.storage.choices(tr), []);
});

test('the chosen depot taken away on the way: it stands still and is told of; with another choice it goes on', () => {
  const s = setup({ more: [94] }), { w, d, ds: [far] } = s, tr = s.go(s.buy()); run(w, 6000, () => tr.path.at(-1).x > 30); w.orders.toDepot(tr, far.id); run(w, 30); assert.ok(w.builder.demolish(far.x, far.y) !== null);
  run(w, 900); assert.ok(tr.v === 0 && tr.lost, 'it stands'); assert.ok(w.stuck.list.some(q => q.ids?.includes(tr.id) || q.id === tr.id), JSON.stringify(w.stuck.list)); w.orders.toDepot(tr, d.id); run(w, 6000, () => w.storage.has(tr)); assert.ok(w.storage.has(tr));
  const o = s.go(s.buy()); run(w, 6000, () => o.path.at(-1).x > 30); w.orders.toDepot(o, d.id); w.storage.at(d.id).forEach(t => w.trains.sell(t.id)); w.builder.demolish(d.x, d.y); run(w, 600); assert.ok(o.lost); w.builder.undo(); run(w, 6000, () => w.storage.has(o)); assert.ok(w.storage.has(o), 'put back by undo it goes there after all');
});

test('a depot with trains in it is not demolished, nor its buying undone', () => {
  const s = setup(), { w, d } = s, tr = stored(s); assert.equal(w.builder.demolish(d.x, d.y), null); assert.ok(w.stations.depots.has(d.id)); w.trains.sell(tr.id); assert.ok(w.builder.demolish(d.x, d.y) !== null); assert.ok(!w.stations.depots.has(d.id));
  const u = setup(); layPath(u.w.track, { x: 5, y: 40, side: 2, h: 0, z: 16 }, '30S'); assert.ok(!u.w.builder.depot(5, 40).why); const e = [...u.w.stations.depots.values()].at(-1), t = u.buy(['coach'], 'tank', e); u.w.orders.toDepot(t); run(u.w, 100, () => u.w.storage.has(t)); assert.ok(u.w.storage.has(t)); assert.equal(u.w.builder.undo(), 'depotUsed'); assert.ok(u.w.stations.depots.has(e.id));
});

test('a station taken away leaves the list of a stored train; undo brings it back', () => {
  const s = setup(), { w, a, b } = s, tr = stored(s); assert.deepEqual(tr.orders.map(o => o.id), [a.id, b.id]); assert.ok(w.builder.demolish(b.x ?? 60, b.y ?? 20) !== null); assert.deepEqual(tr.orders.map(o => o.id), [a.id]); w.builder.undo(); assert.deepEqual(tr.orders.map(o => o.id), [a.id, b.id]);
});

test('saved with trains in storage and on the way there it goes on the same; a store without its depot is refused', () => {
  const s = setup({ more: [94] }), { w } = s, x = stored(s), y = s.go(s.buy()); run(w, 6000, () => y.path.at(-1).x > 40); w.orders.toDepot(y, s.ds[0].id); w.trains.recompose(x.id, ['bigHopper']); const v = again(w); assert.equal(v.hash(), w.hash());
  for (const q of [w, v]) run(q, 4000); assert.equal(v.hash(), w.hash()); assert.equal(v.trains.stored.size, 2);
  const o = JSON.parse(JSON.stringify(w.toSave())); o.game.rail.trains.stored[0].depot = 99; assert.throws(() => World.fromSave(o, w.map));
});

test('names, engines and plans in use count those in storage', () => {
  const s = setup(), { w } = s, tr = stored(s); const n = s.buy(); assert.notEqual(n.name, tr.name); assert.notEqual(n.id, tr.id); assert.equal(w.trains.all().length, 2); assert.equal(w.trains.get(tr.id), tr); assert.ok(w.trains.sell(n.id)); assert.equal(w.roster.used('tank'), true);
});

test('the player\'s save: the repair train on its way to the depot goes in, and no longer holds up train 1 (one call in 18,000 steps before); with coal in store, which it has bought by hand since (PLAN §125)', () => {
  const w = World.fromSave(JSON.parse(gunzipSync(readFileSync(new URL('players/fenley.stoom', import.meta.url))))), t = w.trains.get(1), r = w.trains.get(3); assert.equal(r.depotRun, 'stay'); w.stores.have.coal = 200; let calls = 0, was = t.station;
  run(w, 18000, () => { if (t.station && t.station !== was) calls++; was = t.station; }); assert.ok(w.storage.has(r)); assert.ok(calls >= 8, `${calls} calls`);
  assert.deepEqual(w.stuck.list.map(a => [a.kind, a.ids, a.reason]), [['unpaid', [1], 'one']]);      // nothing stands in its way; since PLAN §124 it is told that it stops at one station only (wrong.test.js)
});
