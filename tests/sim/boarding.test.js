// Getting off and on timed at the doors (PLAN §22.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { World } from '../../sim/world.js';
import { DWELL } from '../../sim/rail/trains.js';
import { MONEY } from '../../sim/data.js';

const DOOR = MONEY.passengers.door;
/** A train standing at b (platform `len`), with everyone from a getting off and `on` waiting to get on. */
function stop(wagons, len, off, on) {
  const w = flatWorld('doors'); lay(w, 4, 44, 2, 0, '110S');
  const d = w.stations.addDepot(4, 44), a = w.stations.add(20, 44, 8), b = w.stations.add(90, 44, len), tr = w.trains.buy(d.id, 'tank', wagons); assert.ok(tr.id, tr.why);
  w.orders.set(tr, [{ id: a.id }, { id: b.id }]); w.passengers.waiting.set(a.id, { n: off, acc: 0 }); w.passengers.waiting.set(b.id, { n: on, acc: 0 });
  for (let i = 0; i < 9000 && tr.station !== b.id; i++) w.step(); assert.equal(tr.station, b.id);
  return { w, a, b, tr, pax: w.passengers, doors: w.passengers.boarding.get(tr.id)?.doors };
}

test('first off, then on, through every coach along the platform; the train waits for it', () => {
  const { w, b, tr, pax, doors } = stop(Array(4).fill('coach'), 8, 128, 128);
  assert.deepEqual(doors, [1, 2, 3], 'the fourth coach stands past the platform');
  assert.equal(tr.wait, Math.max(DWELL, Math.ceil(256 * DOOR / 3)));
  assert.deepEqual(pax.exchange(tr.id), { id: b.id, off: 128, on: 128 }); assert.equal(pax.inside(tr.id), 128); assert.equal(pax.standingAt(b.id), 128); assert.equal(pax.waitingAt(b.id), 0);
  let was = { off: 128, on: 128 }, n = 0;
  while (pax.exchange(tr.id)) {
    const e = pax.exchange(tr.id); assert.ok(e.off <= was.off && e.on <= was.on && (!e.off || e.on === 128), 'nobody gets on before the last is off');
    assert.equal(tr.v, 0); assert.equal(pax.inside(tr.id), e.off + 128 - e.on); assert.equal(pax.standingAt(b.id), e.on); was = e; w.step(); n++;
  }
  assert.equal(n, Math.ceil(256 * DOOR / 3)); assert.equal(pax.inside(tr.id), 128); assert.equal(pax.standingAt(b.id), 0);
  for (let i = 0; i < 60; i++) w.step(); assert.equal(pax.boarding.size, 0, 'cleared away');
});

test('few people: the usual stop; fewer coaches along the platform: longer', () => {
  assert.equal(stop(['coach', 'coach'], 8, 5, 5).tr.wait, DWELL);
  const long = stop(['coach', 'coach'], 8, 64, 64), short = stop(['coach', 'coach'], 4, 64, 64);
  assert.equal(long.doors.length, 2); assert.deepEqual(short.doors, [1]); assert.equal(long.tr.wait, DWELL); assert.equal(short.tr.wait, 128 * DOOR);
  assert.deepEqual(stop(['longTimber', 'coach'], 2, 10, 10).doors, [2], 'none along it: the nearest');
  assert.equal(stop(['longTimber'], 4, 10, 10).doors, undefined, 'no seats, nobody');
});

test('kept in a save half way; a v17 save loads', () => {
  const { w, tr } = stop(['coach', 'coach'], 4, 64, 64); for (let i = 0; i < 30; i++) w.step();
  const save = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(save, w.map);
  assert.deepEqual(v.passengers.exchange(tr.id), w.passengers.exchange(tr.id)); assert.equal(v.hash(), w.hash());
  for (let i = 0; i < 1500; i++) { w.step(); v.step(); } assert.equal(v.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(save)); old.v = 17; delete old.game.pax.boarding;
  const o = World.fromSave(old, w.map); assert.equal(o.passengers.exchange(tr.id), null); for (let i = 0; i < 500; i++) o.step();
});
