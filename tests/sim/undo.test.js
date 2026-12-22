// Undo for stations and depots (PLAN §4.3, §29.1): placed, lengthened, widened, upgraded or taken away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';

const base = () => { const w = flatWorld('undo'); lay(w, 4, 44, 2, 0, '110S'); lay(w, 4, 46, 2, 0, '110S'); return w; };
const state = w => JSON.stringify([w.stations.export().stations, w.stations.export().depots, w.money.cash, w.stores.have, w.builder.spent, [...w.stations.tileOf].sort(), [...w.stations.depotOf].sort()]);
const place = (w, spec) => w.builder.station(w.stations.plan(spec));

test('every way to place a station or depot is undone to the pound and the tonne', () => {
  const w = base(), was = [state(w)], did = [];
  const act = (name, f) => { const r = f(); assert.ok(!r?.why, `${name}: ${r?.why}`); did.push(name); was.push(state(w)); assert.notEqual(was.at(-1), was.at(-2), name); };
  act('halt', () => place(w, { x: 20, y: 44, len: 2, cls: 'halt' }));
  act('upgrade', () => place(w, { x: 20, y: 44, cls: 'station' }));
  act('longer', () => place(w, { x: 22, y: 44, x2: 24, y2: 44, cls: 'station' }));
  act('second track', () => place(w, { x: 21, y: 46, cls: 'station' }));
  assert.equal(w.stations.list.size, 1); assert.equal([...w.stations.list.values()][0].tracks.length, 2);
  act('depot', () => w.builder.depot(4, 44));
  act('gone', () => { w.builder.demolish(21, 44); }); assert.equal(w.stations.list.size, 0);
  act('depot gone', () => { w.builder.demolish(4, 44); });
  const kinds = []; while (w.builder.canUndo) { was.pop(); kinds.push(w.builder.undo()); assert.equal(state(w), was.at(-1), `undoing ${did.pop()}`); }
  assert.deepEqual(kinds, ['depotGone', 'stationGone', 'depot', 'station', 'station', 'station', 'station']);
});

test('a red plan is not on the list; a name the player gave stays', () => {
  const w = base(); assert.ok(place(w, { x: 20, y: 50, cls: 'station' }).why); assert.equal(w.builder.canUndo, false);
  const s = place(w, { x: 20, y: 44, len: 3, cls: 'halt' }); place(w, { x: 20, y: 44, cls: 'station' }); w.stations.rename(s.id, 'Home');
  w.builder.undo(); assert.equal(s.cls, 'halt'); assert.equal(s.name, 'Home');
});

test('taken away and back: trains get their routes again, unless they were changed since', () => {
  const w = base(), a = place(w, { x: 20, y: 44, cls: 'station' }), b = place(w, { x: 90, y: 44, cls: 'station' }), c = place(w, { x: 60, y: 44, cls: 'station' }), d = w.builder.depot(4, 44);
  const t = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(t, [{ id: a.id }, { id: b.id, lane: 44 }, { id: c.id }]); t.at = 2;
  const orders = JSON.stringify(t.orders);
  w.builder.demolish(90, 44); assert.equal(t.orders.length, 2); w.builder.undo(); assert.equal(JSON.stringify(t.orders), orders); assert.equal(t.at, 2);
  w.builder.demolish(90, 44); w.orders.set(t, [{ id: c.id }]); w.builder.undo(); assert.equal(t.orders.length, 1); assert.ok(w.stations.list.has(b.id));
  for (let i = 0; i < 2000; i++) w.step();
});

test('a depot with trains of its own stays', () => {
  const w = base(), d = w.builder.depot(4, 44), t = w.trains.buy(d.id, 'tank', []); assert.ok(t.id);
  assert.equal(w.builder.undo(), 'depotUsed'); assert.ok(w.stations.depots.has(d.id)); assert.ok(w.builder.canUndo);
  w.trains.sell(t.id); assert.equal(w.builder.undo(), 'depot'); assert.equal(w.stations.depots.size, 0);
});

test('a station taken away outside the list is not paid back twice', () => {
  const w = base(), s = place(w, { x: 20, y: 44, cls: 'station' }); w.stations.remove(s.id); const cash = w.money.cash;
  assert.equal(w.builder.undo(), null); assert.equal(w.money.cash, cash); assert.equal(w.builder.canUndo, false);
});
