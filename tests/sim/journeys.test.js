// Passengers with a village to go to: which trains they take, changing, fares (G2b, PLAN §39).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { World } from '../../sim/world.js';
import { MONEY } from '../../sim/data.js';
import { fareOf, crowdCap } from '../../sim/rail/passengers.js';
import { TICKS_PER_DAY } from '../../sim/clock.js';

const days = (w, n) => { for (let i = 0; i < n * TICKS_PER_DAY; i++) w.step(); };
const total = q => [...q.to.values()].reduce((s, n) => s + n, 0);
const village = (w, name, cx, y, built = 6) => { const v = { id: w.map.sites.villages.length, x: cx - 1, y, w: 3, h: 3, cx, cy: y + 1, built, name }; w.map.sites.villages.push(v); return v; };
/** Stations along one line at the given x, each with a village (named A, B, ...) unless its x is below 0. */
function row(xs) {
  const w = flatWorld('row', 256, 96), vs = []; lay(w, 4, 44, 2, 0, '240S'); xs.forEach((x, i) => { if (x > 0) vs.push(village(w, 'ABCDEF'[i], x + 2, 46)); });
  const st = xs.map(x => w.stations.add(Math.abs(x), 44, 4)), d = w.stations.addDepot(4, 44); st.forEach(s => assert.ok(s.id, s.why));
  return { w, vs, st, d, train(orders, wagons = ['coach', 'coach']) { const tr = w.trains.buy(d.id, 'tank', wagons); if (!tr.id) { const o = [...w.trains.list.values()][0], c = { ...o, id: w.trains.next++, wagons }; w.trains.list.set(c.id, c); w.orders.set(c, orders); return c; } w.orders.set(tr, orders); return tr; } };
}
const call = (w, tr, at, opts = {}) => { tr.at = at; return w.passengers.call(tr, tr.orders[at].id, { next: w.orders.nextFor(tr), ...opts }); };
const put = (w, s, to) => w.passengers.waiting.set(s.id, { n: Object.values(to).reduce((a, b) => a + b, 0), acc: 0, to: new Map(Object.entries(to).filter(([k]) => k !== 'any').map(([k, n]) => [+k, n])) });

test('they board the trains that go to their village, and get off there', () => {
  const { w, vs, st: [a, b, c], train } = row([20, 80, 140]), [, B, C] = vs, ab = train([{ id: a.id }, { id: b.id }]), all = train([{ id: a.id }, { id: b.id }, { id: c.id }]);
  put(w, a, { [B.id]: 10, [C.id]: 20 }); w.passengers.carried = 0;
  call(w, all, 0); assert.deepEqual(w.passengers.goingIn(all.id), [[C.id, 20], [B.id, 10]]); assert.equal(w.passengers.waitingAt(a.id), 0);
  const r = call(w, all, 1); assert.equal(r.off, 10); assert.ok(r.paid > 0); assert.deepEqual(w.passengers.goingIn(all.id), [[C.id, 20]]); assert.equal(w.passengers.carried, 10);
  assert.equal(call(w, all, 2).off, 20); assert.equal(w.passengers.goingIn(all.id).length, 0);
  assert.equal(w.passengers.waitingAt(b.id), 0, 'nobody changed'); assert.ok(ab.id);
});

test('the wrong way round is not taken: there and back on a line, people for home wait for the train back', () => {
  const { w, vs: [A, , C], st: [a, b, c], train } = row([20, 80, 180]), tr = train([{ id: a.id }, { id: b.id }, { id: c.id }, { id: b.id }]);
  put(w, b, { [A.id]: 7, [C.id]: 9 }); call(w, tr, 1); assert.deepEqual(w.passengers.goingIn(tr.id), [[C.id, 9]]);
  call(w, tr, 2); call(w, tr, 3); assert.deepEqual(w.passengers.goingIn(tr.id), [[A.id, 7]]);
});

test('they change at a shared station and pay for each ride; who changes counts as carried once', () => {
  const { w, vs: [, , C], st: [a, b, c], train } = row([20, 80, 180]), one = train([{ id: a.id }, { id: b.id }]), two = train([{ id: b.id }, { id: c.id }]);
  const J = w.passengers.journeys; assert.ok(J.reach(a.id, C.id)); assert.equal(J.changeAt(a.id, C.id), b.id); assert.equal(J.changeAt(b.id, C.id), 0);
  put(w, a, { [C.id]: 30 }); w.passengers.carried = 0; call(w, one, 0); assert.equal(w.passengers.onBoard(one.id).n, 30); w.tick += 600;
  const r1 = call(w, one, 1); assert.equal(r1.off, 30); assert.equal(r1.on, 0, 'not back into the same train'); assert.deepEqual(w.passengers.goingFrom(b.id), [[C.id, 30]]); assert.equal(w.passengers.carried, 0);
  assert.equal(r1.paid, Math.round(30 * fareOf(a, b, 600, false, w.money.factor)));
  assert.equal(call(w, two, 0).on, 30); assert.deepEqual(w.passengers.goingFrom(b.id, true), [[C.id, 30]], 'on the platform until they are in'); assert.deepEqual(w.passengers.goingFrom(b.id), []); w.tick += 900; const r2 = call(w, two, 1); assert.equal(r2.off, 30); assert.equal(r2.paid, Math.round(30 * fareOf(b, c, 900, false, w.money.factor))); assert.equal(w.passengers.carried, 30);
});

test('full trains take a fair share; first class too; nobody is lost', () => {
  const { w, vs: [, B, C], st: [a, b, c], train } = row([20, 80, 140]), tr = train([{ id: a.id }, { id: b.id }, { id: c.id }], ['coach', 'first']);
  put(w, a, { any: 40, [B.id]: 100, [C.id]: 60 }); const n = call(w, tr, 0).on, on = new Map(w.passengers.goingIn(tr.id)), q = w.passengers.waiting.get(a.id);
  assert.equal(n + q.n, 200); assert.ok(Math.abs(on.get(null) - n * 0.2) <= 1 && Math.abs(on.get(B.id) - n * 0.5) <= 1 && Math.abs(on.get(C.id) - n * 0.3) <= 1, `${[...on]}`);
  const { first } = w.passengers.onBoard(tr.id); assert.ok(first > 0 && first < n); assert.equal(w.passengers.goingFrom(a.id).reduce((s, e) => s + e[1], 0), q.n);
});

test('new people choose only places they can get to, near and big ones more; without a route, or in a train without one, anywhere', () => {
  const { w, vs: [, B, C, D], st: [a, b, c, d], train } = row([20, 60, 120, 200]); w.passengers.queue(a.id); days(w, 2);
  assert.deepEqual(w.passengers.goingFrom(a.id).map(e => e[0]), [null]); assert.deepEqual(w.passengers.journeys.now().wants.get(a.id).not, [B.id, C.id, D.id]);
  const tr = train([{ id: a.id }, { id: b.id }, { id: c.id }]); tr.hold = false; w.passengers.waiting.clear();
  const at = {}; for (let i = 0; i < 1000; i++) { const v = w.passengers.journeys.pick(a.id, i); at[v] = (at[v] || 0) + 1; }
  assert.deepEqual(Object.keys(at).map(Number), [B.id, C.id]); assert.ok(at[B.id] > at[C.id] * 1.3 && at[C.id] > 100, JSON.stringify(at)); assert.deepEqual(w.passengers.journeys.now().wants.get(a.id).not, [D.id]);
  C.built = 60; w.stations.version++; let big = 0; for (let i = 0; i < 1000; i++) big += w.passengers.journeys.pick(a.id, i) === C.id; assert.ok(big > 700, `${big}`); assert.ok(d.id);
  put(w, a, { [B.id]: 12, [C.id]: 12 }); w.orders.set(tr, []); const r = w.passengers.call(tr, a.id); assert.equal(r.on, 24); assert.deepEqual(w.passengers.goingIn(tr.id), [[null, 24]]);
});

test('a stop that only lets off takes nobody; a train the player stopped takes nobody anywhere; routes changed on the way end well', () => {
  const { w, vs: [, B, C], st: [a, b, c], train } = row([20, 80, 180]), one = train([{ id: a.id }, { id: b.id }]), two = train([{ id: b.id, mode: 'unload' }, { id: c.id }]), J = w.passengers.journeys;
  assert.equal(J.reach(a.id, C.id), false); w.orders.set(two, [{ id: b.id }, { id: c.id }]); assert.ok(J.reach(a.id, C.id)); two.hold = true; assert.equal(J.reach(a.id, C.id), false); two.hold = false;
  put(w, a, { [C.id]: 10, [B.id]: 5 }); call(w, one, 0); w.orders.set(two, []); w.passengers.carried = 0;
  assert.equal(call(w, one, 1).off, 15); assert.equal(w.passengers.waitingAt(b.id), 0, 'no train goes on: that was it'); assert.equal(w.passengers.carried, 15);
  put(w, b, { [C.id]: 9 }); for (let i = 0; i < 30; i++) w.step(); assert.ok(w.passengers.goingFrom(b.id).every(e => e[0] !== C.id), 'those who waited for it go anywhere');
});

test('two lines that share a station, run for real: people cross the change, nobody piles up or circles, saved half way', () => {
  const w = flatWorld('hub'); lay(w, 4, 44, 2, 0, '78S'); village(w, 'West', 14, 47); village(w, 'Hub', 76, 47); village(w, 'East', 142, 47);
  const h = w.stations.add(75, 44, 6), d = -h.site.side; lay(w, 72, 44 + d, 2, 0, '80S'); w.builder.addTracks(h.id, d, 1); assert.equal(h.tracks.length, 2);
  const a = w.stations.add(12, 44, 4), c = w.stations.add(140, 44 + d, 4), d1 = w.stations.addDepot(4, 44), d2 = w.stations.addDepot(151, 44 + d), t1 = w.trains.buy(d1.id, 'tank', ['coach', 'coach']), t2 = w.trains.buy(d2.id, 'tank', ['coach', 'coach']);
  assert.ok(t1.id && t2.id && a.id && c.id, `${[t1.why, t2.why, a.why, c.why]}`); w.orders.set(t1, [{ id: a.id }, { id: h.id }]); w.orders.set(t2, [{ id: h.id }, { id: c.id }]);
  let rode = 0; const E = 2; for (let i = 0; i < 20 * TICKS_PER_DAY; i++) { w.step(); if (i % 30 === 0) rode = Math.max(rode, (w.passengers.riders.get(t2.id) || []).filter(g => g.to === E).reduce((s, g) => s + g.n, 0)); }
  assert.ok(rode > 0); assert.ok(w.passengers.goingIn(t1.id).concat(w.passengers.goingFrom(a.id)).some(e => e[0] === E), 'from West to East'); assert.ok(w.ratings.of(h.id) > 50);
  const s = JSON.parse(JSON.stringify(w.toSave())), o = World.fromSave(s, w.map); assert.equal(o.hash(), w.hash()); days(w, 10); days(o, 10); assert.equal(o.hash(), w.hash());
  for (const [id, q] of w.passengers.waiting) assert.ok(q.n <= crowdCap(w.stations.list.get(id)) + 64 && total(q) <= q.n, `${id}: ${q.n} wait`);          // a full platform and a train of people who change
  const old = JSON.parse(JSON.stringify(s)); old.v = 24; old.game.pax.waiting = old.game.pax.waiting.map(q => q.slice(0, 4)); old.game.pax.riders = old.game.pax.riders.map(([id, gs]) => [id, gs.map(g => g.slice(0, 5))]);
  const v = World.fromSave(old, w.map); assert.ok(v.passengers.goingFrom(h.id).every(e => e[0] === null)); days(v, 5); assert.ok(v.passengers.goingIn(t1.id).some(e => e[0] !== null), 'new people have a place in mind');
  assert.ok(MONEY.passengers.change > 0);
});
