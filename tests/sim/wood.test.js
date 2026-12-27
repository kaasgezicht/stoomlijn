// Wood stations (PLAN §23): unlock, placement, the gantry loading and unloading, pay by distance,
// growth to a plateau, a full yard, save and load, the workshops slider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO } from '../../sim/data.js';
import { woodPay } from '../../sim/rail/gantry.js';
import { normGen } from '../../sim/gen/params.js';
import { siteCounts as counts } from '../../sim/gen/index.js';

/** A straight line L tiles long with a sawmill at the west end and a workshop at the east. */
function setup(L = 80, unlock = true) {
  const size = Math.ceil((L + 40) / 16) * 16, map = new TileMap(size, 48); map.heights.fill(4);
  map.sites = { villages: [], industries: [
    { id: 0, type: 'sawmill', x: 10, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [10, 20, 17, 20] },
    { id: 1, type: 'workshop', x: L - 4, y: 18, w: 6, h: 3, rot: 0, z: 4, track: [L - 4, 20, L + 1, 20] }] };
  const w = new World('wood', { map });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, `${L + 2}S`);
  const d = w.stations.addDepot(5, 20);
  if (unlock) w.passengers.carried = 200;
  return { w, d, L };
}
const run = (w, n, until = () => false) => { for (let i = 0; i < n && !until(); i++) w.step(); };

test('wood stations wait for their stage', () => {
  const { w } = setup(80, false); w.stages.all = false;
  assert.equal(w.stations.add(12, 20, 0, 'wood').why, 'woodLocked');
  w.stages.at.set('wood', 0);
  const s = w.stations.add(12, 20, 0, 'wood');
  assert.ok(s.id, JSON.stringify(s));
});

test('placement: only on an industry row, one per industry, the whole row', () => {
  const { w } = setup();
  assert.equal(w.stations.add(40, 20, 0, 'wood').why, 'woodRow');
  const s = w.stations.add(14, 20, 0, 'wood');
  assert.equal(s.x, 10); assert.equal(s.len, 8);
  assert.equal(w.stations.add(12, 20, 0, 'wood').why, 'yardTaken');
});

test('the gantry loads what it puts on, and the workshop pays more from further away', () => {
  const pays = [];
  for (const L of [60, 120]) {
    const { w, d } = setup(L);
    const a = w.stations.add(12, 20, 0, 'wood'), b = w.stations.add(L, 20, 0, 'wood');
    const tr = w.trains.buy(d.id, 'tank', ['longTimber', 'longTimber']);
    const saw0 = w.industries.get(0).stock;
    run(w, 30000, () => w.gantry.onBoard(tr) === 40 && !tr.load);
    assert.equal(w.gantry.onBoard(tr), 40);
    assert.ok(w.industries.get(0).stock <= saw0 + 200, 'logs came from the yard');
    const c0 = w.money.total.freight;
    run(w, 40000, () => w.gantry.onBoard(tr) === 0 && w.money.total.freight > c0);
    assert.ok(w.money.total.freight > c0, 'paid at the workshop');
    pays.push(w.money.total.freight - c0);
    assert.ok(a.id && b.id);
  }
  assert.ok(pays[1] > pays[0] * 1.3, `longer pays more (${pays})`);
});

test('woodPay grows with distance', () => {
  const s = (x) => ({ x, y: 0, len: 4, axis: 0, tracks: [0], side: -1 });
  assert.ok(woodPay(s(0), s(100), 10, 2000) > woodPay(s(0), s(50), 10, 1000));
});

test('industries grow while served, up to 3×, and drop when neglected', () => {
  const { w } = setup();
  const i = w.industries.get(0);
  for (let m = 0; m < 20; m++) { i.served = true; run(w, 3000); }
  assert.equal(i.level, CARGO.growth.max);
  run(w, 3000 * 3);
  assert.ok(i.level < CARGO.growth.max);
});

test('a full yard stops the crane unloading', () => {
  const { w } = setup();
  const ws = w.industries.get(1);
  ws.stock = w.industries.cap(ws);
  assert.equal(w.industries.room(ws), false);
});

test('save and load keep stock, levels, loads and the crane mid-move', () => {
  const { w, d } = setup();
  w.stations.add(12, 20, 0, 'wood');
  const tr = w.trains.buy(d.id, 'tank', ['longTimber']);
  run(w, 30000, () => [...w.gantry.cranes.values()].some(k => k.moves.length && k.carry));
  const again = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
  run(w, 500); run(again, 500);
  assert.equal(again.hash(), w.hash());
  assert.equal(again.gantry.onBoard(again.trains.list.get(tr.id)), w.gantry.onBoard(tr));
});

test('workshops slider: older settings get as many workshops as other industries', () => {
  const g = normGen({ v: 1, shape: 'continent', water: 5, mountains: 5, hills: 5, rivers: 5, lakes: 5, canyons: 5, forests: 5, villages: 5, industries: 4 });
  assert.equal(g.workshops, 4);
  const c = counts(2048, { ...g, workshops: 8 });
  assert.ok(c.workshops > c.industries);
  assert.equal(counts(2048, { ...g, workshops: 0 }).workshops, 0);
});
