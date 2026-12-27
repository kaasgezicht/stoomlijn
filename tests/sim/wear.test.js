// Track wear and the repair train (PLAN §26.6): heavy trains wear more, worn track is slower but never
// closes, new track is fresh (undoing a demolition is not), a selected stretch gets mended completely
// for iron and other trains wait for it, no iron no repair, saves in the middle of the work.
import { oldTrain } from './oldworks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { TRACK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
function setup(pace = 'normal') {
  const map = new TileMap(128, 64); map.heights.fill(4); map.sites = { villages: [], industries: [] };
  const w = new World('wear', { map, pace }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '80S');
  const d = w.stations.addDepot(5, 20), key = x => w.trains.key(x, 20, 0);
  const wear = (a, b, v) => { for (let x = a; x <= b; x++) w.wear.set(key(x), TRACK.life * v); };
  return { w, d, key, wear };
}

test('a train wears the track by its weight, half as fast in a long game', () => {
  const got = (pace, wagons) => { const { w, d, key } = setup(pace), tr = w.trains.buy(d.id, 'tank', wagons); run(w, 900, () => tr.path.at(-1).x > 45); return [w.wear.tonnes.get(key(40)) * PACE, w.trains.massOf(tr) / 1000]; };
  const [light, m1] = got('normal', []), [heavy, m2] = got('normal', ['coach', 'coach']), [long] = got('long', []);
  assert.ok(Math.abs(light - m1) < 0.5 && Math.abs(heavy - m2) < 0.5 && heavy > light, `${light} ${heavy}`);
  assert.ok(Math.abs(long - light / 2) < 0.5);
});

test('three stages, each slower; worn-out track still carries trains', () => {
  const { w, d, key, wear } = setup(), tr = w.trains.buy(d.id, 'tank', []);
  for (const [i, f] of TRACK.from.entries()) { wear(30, 30, f + 0.01); assert.equal(w.wear.stage(key(30)), i + 1); assert.ok(Math.abs(w.wear.limit(key(30)) * 3.6 - TRACK.kmh[i]) < 1e-6); }
  assert.deepEqual(w.wear.stages, [0, 0, 0, 1], 'counted once');
  wear(30, 50, 1); let top = 0;
  run(w, 3000, () => { const x = tr.path.at(-1).x; if (x > 31 && x < 50) top = Math.max(top, w.trains.speedKmh(tr)); return x > 55; });
  assert.ok(tr.path.at(-1).x > 55, 'it got across'); assert.ok(top > 5 && top <= TRACK.kmh[2] + 0.1, `at ${top} km/h`);
});

test('the drawing gets the stage of each piece', () => {
  const { w, wear } = setup(); wear(17, 17, 0.75);
  const t = w.track.area(16, 16, 16, 3), at = x => t.worn[(20 - 13) * t.an + x - 13];
  assert.equal(at(17), 2); assert.equal(at(18), 0);
});

test('lifted track is new when laid again, but not when the lifting is undone', () => {
  const { w, key, wear } = setup(); wear(40, 41, 0.6);
  w.builder.demolish(40, 20); assert.equal(w.wear.of(key(40)), 0); assert.deepEqual(w.wear.stages, [0, 1, 0, 0]);
  w.builder.undo(); assert.ok(Math.abs(w.wear.of(key(40)) - 0.6) < 1e-3);
  w.builder.demolish(41, 20); layPath(w.track, { x: 41, y: 20, side: 2, h: 0, z: 16 }, 'S'); assert.equal(w.wear.of(key(41)), 0);
});

test('a repair train mends all of the selected track for iron, then stands still', () => {
  const { w, d, key, wear } = setup(); wear(30, 50, 0.8);
  const tr = oldTrain(w, d.id, 'tank', ['works']), plain = { ...tr, wagons: ['coach'] };
  assert.equal(w.repair.add(plain, key(30)), false, 'only with a works wagon');
  assert.equal(w.repair.add(tr, key(20)), false, 'good track needs nothing');
  for (let x = 30; x <= 50; x++) assert.ok(w.repair.add(tr, key(x)));
  const need = w.repair.need(tr), iron = w.stores.have.iron;
  assert.ok(Math.abs(need - 21 * 0.8 * TRACK.repair.iron) < 0.01);
  delete w.orders.idle;      // as in the game: without stops it stands
  const n = run(w, 6000, () => !tr.job.size);
  assert.equal(tr.job.size, 0, `all done (${n} steps)`);
  for (let x = 30; x <= 50; x++) assert.ok(w.wear.of(key(x)) < 0.05, `piece ${x}: ${w.wear.of(key(x))}`);
  assert.ok(Math.abs(iron - w.stores.have.iron - need) < 0.6, 'the iron it said');
  run(w, 600); assert.equal(tr.v, 0); assert.ok(!tr.depotRun && !tr.hold && !w.trains.inDepot(tr), 'it stands where it was done'); w.orders.toDepot(tr); run(w, 6000, () => w.storage.has(tr)); assert.ok(w.storage.has(tr), 'sent home it is stored');
});

test('track up to the buffers, behind the train and at the depot is mended too', () => {
  const { w, d, key, wear } = setup(); wear(5, 12, 0.6); wear(80, 84, 0.6);
  const tr = oldTrain(w, d.id, 'tank', ['works', 'works']), ks = [...w.wear.tonnes.keys()].filter(k => w.wear.of(k) > 0.5);
  for (const k of ks) w.repair.add(tr, k);
  run(w, 9000, () => !tr.job.size);
  assert.equal(tr.job.size, 0); for (const k of ks) assert.ok(w.wear.of(k) < 0.05);
});

test('selected under a moving train: it stops, comes back and does it', () => {
  const { w, d, key, wear } = setup(); wear(20, 60, 0.6);
  const tr = oldTrain(w, d.id, 'tank', ['works']); run(w, 3000, () => tr.path.at(-1).x === 45);
  w.repair.add(tr, key(44)); w.repair.add(tr, key(25));
  run(w, 4000, () => !tr.job.size); assert.equal(tr.job.size, 0); assert.ok(w.wear.of(key(44)) < 0.05 && w.wear.of(key(25)) < 0.05);
});

test('without iron it waits at the work, and goes on when there is some', () => {
  const { w, d, key, wear } = setup(); wear(30, 34, 0.9); w.stores.have.iron = 100;
  const tr = oldTrain(w, d.id, 'tank', ['works']); w.stores.have.iron = 0;
  for (let x = 30; x <= 34; x++) w.repair.add(tr, key(x));
  run(w, 3000); assert.equal(tr.job.size, 5); assert.equal(w.repair.state(tr), 'iron');
  w.stores.have.iron = 10; run(w, 1500, () => !tr.job.size); assert.equal(tr.job.size, 0);
});

test('with a route it goes on with it; other trains wait behind it; lifted track leaves the job', () => {
  const { w, d, key, wear } = setup(); wear(40, 60, 0.6);
  const a = w.stations.add(20, 20, 4), b = w.stations.add(70, 20, 4), tr = oldTrain(w, d.id, 'tank', ['works']);
  w.orders.set(tr, [{ id: a.id }, { id: b.id }]);
  for (let x = 40; x <= 60; x++) w.repair.add(tr, key(x));
  run(w, 200 / PACE); const o = w.trains.buy(d.id, 'tank', []); assert.ok(o.id, o.why);
  let waited = 0; run(w, 5000, () => { if (tr.job.size && o.v === 0 && o.path.at(-1).x > 35) waited++; return !tr.job.size; });
  assert.ok(waited > 30, `waited ${waited}`); assert.equal(tr.depotRun, '');
  w.claims.release(o); w.trains.list.delete(o.id);
  run(w, 4000, () => tr.station === b.id); assert.equal(tr.station, b.id, 'calls at its stop');
  wear(30, 31, 0.6); w.repair.add(tr, key(30)); w.repair.add(tr, key(31)); w.builder.demolish(30, 20);
  run(w, 300, () => tr.job.size === 1); assert.deepEqual([...tr.job.keys()], [key(31)]);
});

test('a save in the middle of the work goes on the same', () => {
  const { w, d, key, wear } = setup(); wear(30, 50, 0.8);
  const tr = oldTrain(w, d.id, 'tank', ['works']); for (let x = 30; x <= 50; x++) w.repair.add(tr, key(x));
  run(w, 5000, () => tr.job.size === 12 && tr.mending === 5); assert.equal(tr.job.size, 12);
  const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), (() => { const m = new TileMap(128, 64); m.heights.fill(4); m.sites = { villages: [], industries: [] }; return m; })());
  for (const x of [w, v]) run(x, 2500);
  assert.equal(JSON.stringify(v.toSave().game), JSON.stringify(w.toSave().game));
});
