// Coal is a resource (PLAN §125): nothing is bought by itself; without coal a train waits where coal will come and goes on when there is some, those that wait
// longest first; one that runs dry on the way stands still until a crew brings a tonne; the player is told in time; there is always a way on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { STOCK, TRACK, UPKEEP } from '../../sim/data.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { layPath } from '../../sim/track/lay.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const again = w => World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
const flat = () => { const map = new TileMap(160, 64); map.heights.fill(4); map.sites = { villages: [], industries: [] }; return map; };
/** A line with a depot at x = 5 and stations at 20 and 100 (cls), a train between them; no coal in store. */
function setup({ cls = ['station', 'station'], wagons = ['coach', 'coach'], loco = 'tank' } = {}) {
  const w = new World('coal', { map: flat() }); w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 0 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '130S'); const d = w.stations.addDepot(5, 20), [a, b] = [20, 100].map((x, i) => w.stations.add(x, 20, 4, cls[i])), tr = w.trains.buy(d.id, loco, wagons);
  assert.ok(d.id && a.id && b.id && tr.id); if (loco !== 'crane') w.orders.set(tr, [{ id: a.id }, { id: b.id }]); return { w, d, a, b, tr };
}
const learned = s => { run(s.w, 20000, () => Object.keys(s.tr.hauls).length >= 2 && s.tr.station === s.a.id); assert.equal(Object.keys(s.tr.hauls).length, 2, 'from a and from b'); return s; };

test('with no coal in store a train waits at a station and goes on when some is bought; people still get on', () => {
  const { w, tr } = learned(setup()), cash = w.money.cash; tr.coal = w.coaling.need(tr) * 1.05; const bought = w.money.total.market;
  run(w, 20000, () => tr.nocoal); assert.ok(tr.nocoal, 'it waits'); assert.ok(tr.station && tr.coal > 0, 'at a station, before it is dry'); const at = tr.station, x = tr.path.at(-1).x;
  run(w, 3000); assert.equal(tr.station, at); assert.equal(tr.path.at(-1).x, x); assert.equal(w.money.total.market, bought, 'nothing bought by itself');
  assert.deepEqual(w.stuck.list.map(q => [q.kind, q.ids]), [['coal', [tr.id]]]);
  const twin = again(w); assert.equal(twin.hash(), w.hash()); assert.equal(twin.trains.list.get(tr.id).nocoal, tr.nocoal);
  assert.equal(w.stores.buy('coal', 50), null); run(w, 60); assert.equal(tr.nocoal, 0); assert.ok(tr.coal > STOCK.locos.tank.bunker - 0.5, 'filled up'); assert.equal(w.stuck.list.length, 0);
  run(w, 3000, () => tr.station && tr.station !== at); assert.ok(tr.station && tr.station !== at, 'and off to the other'); assert.ok(cash > 0);
});

test('enough for the way to the next coal: it goes on; the way there and what it takes are learned from the last round', () => {
  const { w, tr, a } = learned(setup()), need = w.coaling.need(tr); assert.ok(need > 0.1 && need < 3, `${need}`);
  tr.coal = need * 1.02; run(w, 200); assert.equal(tr.nocoal, 0); run(w, 6000, () => tr.station && tr.station !== a.id); assert.ok(tr.coal > 0, 'it got there');
  const s = learned(setup()); s.tr.coal = need * 0.9; run(s.w, 200); assert.ok(s.tr.nocoal); assert.equal(s.tr.station, s.a.id);
});

test('who waits longest is filled first', () => {
  const { w, d, tr, a, b } = setup(), t2 = tr; run(w, 4000, () => t2.path.at(-1).x > 60); const t3 = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(t3, [{ id: a.id }, { id: b.id }]);
  run(w, 6000, () => t2.station === b.id && t2.v === 0); t2.coal = 0.05; run(w, 100); assert.ok(t2.nocoal); run(w, 6000, () => t3.station === a.id && t3.v === 0); t3.coal = 0.05; run(w, 100); assert.ok(t3.nocoal > t2.nocoal);
  w.stores.have.coal = 6; run(w, 30); assert.equal(t2.nocoal, 0); assert.ok(t3.nocoal && t3.coal < 0.1, 'the other still waits'); assert.equal(w.stores.have.coal, 0);
  w.stores.have.coal = 6; run(w, 30); assert.equal(t3.nocoal, 0);
});

test('halts only: dry on the way it stands still; a crew brings a tonne once there is coal, without a bill, and it goes to a depot', () => {
  const { w, tr, d } = setup({ cls: ['halt', 'halt'] }); run(w, 6000, () => tr.path.at(-1).x > 60); tr.coal = 0; run(w, 100); assert.equal(tr.v, 0); assert.ok(tr.nocoal); const x = tr.path.at(-1).x;
  run(w, 2000); assert.equal(tr.path.at(-1).x, x, 'no crawling'); assert.equal(tr.rescue, null, 'no crew without coal'); assert.equal(w.stuck.list[0].kind, 'coal');
  w.stores.have.coal = 30; const upkeep = w.money.total.upkeep; run(w, 5); assert.ok(tr.rescue?.way.length, 'the crew is on its way over the track'); assert.equal(w.stores.have.coal, 29); assert.equal(again(w).hash(), w.hash());
  run(w, 3000, () => !tr.rescue); assert.ok(tr.coal > 0.9 && tr.coal <= 1); assert.equal(w.money.total.upkeep, upkeep, 'no bill'); assert.equal(tr.hurt, 0);
  run(w, 6000, () => w.trains.inDepot(tr)?.id === d.id && tr.coal > 5); assert.ok(tr.coal > 5, 'filled up in the depot'); run(w, 3000, () => tr.path.at(-1).x > 60); assert.ok(tr.path.at(-1).x > 60, 'and back on its route');
});

test('at a coal stage it waits too, when it can\'t reach the next', () => {
  const { w, tr } = setup({ cls: ['halt', 'halt'] }); assert.ok(!w.builder.lineside(w.lineside.plan('coal', 60, 20)).why); w.stores.have.coal = 100; run(w, 30000, () => tr.served && tr.v === 0 && tr.work === 'coal' && tr.hauls && Object.keys(tr.hauls).length >= 2); w.stores.have.coal = 0;
  run(w, 200); tr.coal = 0.2; run(w, 8000, () => tr.nocoal); assert.ok(tr.served && tr.coal > 0, `at the stage ${tr.coal}`); w.stores.have.coal = 50; run(w, 20); assert.equal(tr.nocoal, 0); assert.ok(tr.coal > 9);
});

test('driven by hand it stops when dry as well, and the crew comes', () => {
  const { w, tr } = setup(); run(w, 6000, () => tr.path.at(-1).x > 50); w.driving.take(tr); assert.ok(tr.drive); tr.coal = 0; run(w, 200); assert.equal(tr.v, 0); assert.ok(tr.nocoal);
  w.stores.have.coal = 20; run(w, 4000, () => !tr.rescue && tr.coal > 0.5); assert.ok(tr.coal > 0.5 && tr.drive, 'still the player\'s'); assert.equal(tr.depotRun, '');
});

test('the repair engine waits for coal in its depot, stored or not', () => {
  const { w, tr, d } = setup({ loco: 'crane', wagons: [] }); for (let x = 60; x < 64; x++) { w.wear.set(w.trains.key(x, 20, 0), TRACK.life * 0.8); w.repair.add(tr, w.trains.key(x, 20, 0)); }
  tr.coal = 1; run(w, 500); assert.ok(w.trains.inDepot(tr) && tr.nocoal, 'waits'); w.stores.have.coal = 30; run(w, 9000, () => !tr.job.size); assert.equal(tr.job.size, 0, 'mended');
  w.orders.toDepot(tr); run(w, 6000, () => w.storage.has(tr)); assert.ok(w.storage.has(tr)); tr.coal = 0.5; w.stores.have.coal = 0; assert.equal(w.storage.send(tr), 'noCoal'); run(w, 200); assert.ok(w.storage.has(tr)); assert.equal(tr.depot, d.id);
  w.stores.have.coal = 30; run(w, 30); assert.ok(!w.storage.has(tr) && w.trains.list.get(tr.id).coal > 5, 'out with a full bunker');
});

test('each warning at its time and not twice: under six months, under two, none left', () => {
  const { w } = learned(setup()), C = w.coaling, S = w.stores, look = coal => { S.have.coal = coal; w.tick -= w.tick % 10; C.look(); return C.count.join(); }; let use = 3;
  S.months = [1, 2, 3].map(m => ({ m, have: {}, ...Object.fromEntries(['in', 'out', 'bought', 'sold'].map(f => [f, { wood: 0, iron: 0, coal: f === 'out' ? use : 0 }])) })); C.told = [false, false, false]; C.count = [0, 0, 0]; const t = w.tick; w.tick = 7000;
  assert.equal(look(30), '0,0,0'); assert.ok(Math.abs(C.lasts() - 10) < 0.01); assert.equal(look(17), '1,0,0'); assert.equal(look(16), '1,0,0', 'not twice'); assert.equal(look(20), '1,0,0'); assert.equal(look(17), '1,0,0', 'not before it was above nine');
  assert.equal(look(28), '1,0,0'); assert.equal(look(17), '2,0,0'); assert.equal(look(5), '2,1,0'); assert.equal(look(7), '2,1,0'); assert.equal(look(5), '2,1,0'); assert.equal(look(13), '2,1,0'); assert.equal(look(5), '2,2,0'); assert.equal(look(0), '2,2,1'); assert.equal(look(10), '2,2,1'); assert.equal(look(0), '2,2,1'); assert.equal(look(20), '2,2,1'); assert.equal(look(0), '2,2,2');
  C.told = [false, false, false]; w.tick = 500; assert.equal(look(5), '2,2,2', 'not in the first ten minutes'); assert.equal(look(0), '2,2,3', 'but none left is told at once'); w.tick = t;
  for (const e of S.months) e.in.coal = 5; S.have.coal = 9; assert.equal(C.lasts(), Infinity, 'lines bring more than is used'); for (const q of w.trains.list.values()) w.orders.set(q, []); for (const e of S.months) e.in.coal = 0; assert.equal(C.lasts(), Infinity, 'nothing runs');
});

test('a company with nothing left gets going again: a train without coal is sold where it stands, the start may be sold', () => {
  const { w, tr } = setup({ cls: ['halt', 'halt'] }), S = w.stores; run(w, 6000, () => tr.path.at(-1).x > 60); assert.equal(w.trains.sell(tr.id), false, 'not on the line');
  Object.assign(S.have, { wood: 200, iron: 200 }); Object.assign(S.kept, { wood: 200, iron: 200 }); assert.equal(S.free('wood'), 0); w.money.cash = 100; w.money.loan = w.money.loanMax; tr.coal = 0; run(w, 100);
  assert.ok(w.coaling.broke()); assert.equal(S.free('wood'), 200); assert.equal(S.sell('wood', 50), null); assert.ok(!w.coaling.broke()); assert.equal(S.free('iron'), 0, 'only as long as it is so'); assert.equal(S.buy('coal', 10), null);
  const s = setup(); run(s.w, 6000, () => s.tr.path.at(-1).x > 60); s.tr.coal = 0; run(s.w, 100); const cash = s.w.money.cash; assert.ok(s.w.trains.sell(s.tr.id)); assert.ok(s.w.money.cash > cash); assert.equal(s.w.trains.list.size, 0); assert.equal(s.w.claims.res.size, 0); run(s.w, 100);
});

test('the player\'s save with no coal: told at once, its trains go on with what they have, and run when coal is bought', () => {
  const w = World.fromSave(JSON.parse(gunzipSync(readFileSync(new URL('players/fenley.stoom', import.meta.url))))); assert.ok(w.stores.have.coal < 0.05); assert.deepEqual(w.coaling.count, [0, 0, 0]); run(w, 20); assert.deepEqual(w.coaling.count, [0, 0, 1]);
  const total = w.money.total.market; run(w, 6000); assert.equal(w.money.total.market, total); w.stores.buy('coal', 50); w.stores.buy('coal', 50); const t = w.trains.list.get(1); let calls = 0, was = t.station; run(w, 18000, () => { if (t.station && t.station !== was) calls++; was = t.station; }); assert.ok(calls >= 8, `${calls}`);
});
