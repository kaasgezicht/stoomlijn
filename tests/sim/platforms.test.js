// Which platform a train takes (PLAN §99): one with a train anywhere on it is taken, however much of it is free, and a train under
// way keeps to the track it has claimed when it plans again (track laid somewhere, another platform named): it could not stop for a change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { STOCK } from '../../sim/data.js';

/** A line from the west into a station with two tracks, the second made by Add track with its turnout and signals. */
function two() {
  const w = flatWorld('two'); lay(w, 10, 40, 2, 0, '70S'); w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 500, iron: 500 });
  const d = w.stations.addDepot(10, 40), B = w.stations.add(20, 40, 6), A = w.stations.add(66, 40, 8), p = w.builder.addTracks(A.id, 1, 1, true);
  assert.ok(!p.why, p.why); const s = w.stations.list.get(A.id), y = 40 + s.tracks.find(t => t); return { w, d, A: s, B, y };
}
const lanes = t => t.path.at(-1).y;

test('a platform with a train at its far end is taken, though its first tiles are free', () => {
  const { w, d, A, B, y } = two(), t1 = w.trains.buy(d.id, 'tank', ['coach']);
  w.orders.set(t1, [{ id: A.id, lane: 40 }, { id: B.id }]); for (let i = 0; i < 4000 && t1.station !== A.id; i++) w.step();
  assert.equal(t1.station, A.id); assert.equal(lanes(t1), 40); t1.hold = true; for (let i = 0; i < 60; i++) w.step();
  assert.ok(!w.trains.occ.has(w.trains.key(A.x, 40, 0)), 'the near tile is free');
  const t2 = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(t2, [{ id: A.id }, { id: B.id }]);
  for (let i = 0; i < 4000 && t2.station !== A.id; i++) w.step();
  assert.equal(t2.station, A.id, 'it gets there'); assert.equal(lanes(t2), y, 'on the free one');
  // with both taken there is no way for a third that keeps clear of trains, so one that gives up looks elsewhere, not at the free tile before the other's nose
  t2.hold = true; const t3 = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(t3, [{ id: A.id }, { id: B.id }]);
  assert.equal(w.orders.way(t3, { turn: true, avoid: true }, 0, true), null); assert.ok(w.orders.way(t3, {}, 0, true), 'waiting for one of them is a way');
});

test('a train under way keeps to what it has claimed when it plans again', () => {
  for (const change of ['platform', 'track']) {
    const { w, d, A, B, y } = two(), t = w.trains.buy(d.id, 'tank', ['coach']), brake = STOCK.locos.tank.brake;
    w.orders.set(t, [{ id: A.id, lane: y }, { id: B.id }]);
    const over = () => t.res.some(k => { const n = Math.floor(k / 12); return Math.floor(n / w.map.w) === y; });
    for (let i = 0; i < 4000 && !over(); i++) w.step();
    assert.ok(over() && t.v > 3, `it has claimed the turnout at speed (${t.v})`); const had = [...t.res];
    if (change === 'platform') w.orders.set(t, [{ id: A.id, lane: 40 }, { id: B.id }]); else lay(w, 10, 10, 2, 0, '6S');
    let v = t.v, hard = 0; const ran = new Set();
    for (let i = 0; i < 3000 && t.station !== A.id; i++) { w.step(); hard = Math.max(hard, v - t.v); v = t.v; ran.add(w.claims.key(t.path.at(-1))); }
    assert.equal(t.station, A.id); assert.ok(had.every(k => ran.has(k)), `${change}: it ran over all it had claimed`); assert.equal(lanes(t), y);
    assert.ok(hard <= brake * 2 * 0.4 + 0.3, `${change}: no sudden stop (${hard.toFixed(2)} m/s in a step)`);
  }
});
