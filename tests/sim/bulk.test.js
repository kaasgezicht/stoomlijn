// Coal, iron and factories, fuel and upkeep (PLAN §25): unlock, loading and unloading exact amounts,
// pay by distance, iron only from both inputs, depots' coal stages, engines running dry, iron for
// new engines, wear, breakdowns, overhauls, saves (v11 and the v10 migration), sliders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO, STOCK, UPKEEP, STATION_CLASSES } from '../../sim/data.js';
import { haulPay } from '../../sim/rail/gantry.js';
import { siteCounts } from '../../sim/gen/index.js';
import { defaultGen, normGen } from '../../sim/gen/params.js';

/** A line L tiles long: a mine of `type` at the west, a factory at the east, a depot at the west end. */
function setup(type = 'coalmine', L = 80, unlock = true) {
  const size = Math.ceil((L + 40) / 16) * 16, map = new TileMap(size, 48); map.heights.fill(4);
  map.sites = { villages: [], industries: [
    { id: 0, type, x: 12, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [12, 20, 19, 20] },
    { id: 1, type: 'factory', x: L - 8, y: 17, w: 10, h: 4, rot: 0, z: 4, track: [L - 8, 20, L + 1, 20] }] };
  const w = new World('bulk', { map });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, `${L + 4}S`);
  const d = w.stations.addDepot(5, 20);
  if (unlock) w.industries.wood = 200;
  w.money.cash = 1e6; w.upkeep.iron = 500;
  return { w, d, L };
}
const run = (w, n, until = () => false) => { for (let i = 0; i < n && !until(); i++) w.step(); };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} and ${b}`);

test('coal and iron stations unlock after 200 t of logs, one per industry, on its row', () => {
  const { w } = setup('coalmine', 80, false);
  assert.equal(w.stations.add(13, 20, 0, 'bulk').why, 'bulkLocked');
  w.industries.wood = STATION_CLASSES.bulk.unlock;
  assert.equal(w.stations.add(40, 20, 0, 'bulk').why, 'bulkRow');
  assert.equal(w.stations.add(13, 20, 0, 'bulk').len, 8);
  assert.equal(w.stations.add(13, 20, 0, 'bulk').why, 'yardTaken');
});

test('hoppers get what leaves the bunker, the factory gets what leaves the hoppers, longer pays more', () => {
  const pays = [];
  for (const L of [60, 140]) {
    const { w, d } = setup('coalmine', L);
    w.stations.add(13, 20, 0, 'bulk'); w.stations.add(L, 20, 0, 'bulk');
    const tr = w.trains.buy(d.id, 'tank', ['hopper', 'hopper', 'coach']), mine = w.industries.get(0), fac = w.industries.get(1);
    const goods = () => mine.stock + w.gantry.onBoard(tr);
    run(w, 5000, () => tr.load);
    assert.ok(tr.load, 'held at the mine');
    while (tr.load) {                                      // every step: bunker + train only grow by whole skips
      const g = goods(), p = mine.prog; w.step();
      near(goods(), g + (mine.prog < p ? CARGO.coalmine.skip * mine.level : 0), 'nothing lost or made while pouring');
    }
    near(w.gantry.onBoard(tr), 40, 'both hoppers full');
    run(w, 20000, () => tr.load);
    const c0 = w.money.total.freight, y0 = fac.stock;
    run(w, 5000, () => !tr.load);
    near(w.gantry.onBoard(tr), 0, 'empty'); near(fac.stock - y0, 40, 'all of it in the yard');
    assert.equal(fac.ore, 0);
    pays.push(w.money.total.freight - c0);
  }
  assert.ok(pays[0] > 0 && pays[1] > pays[0] * 1.5, `longer pays more (${pays})`);
});

test('an ore train fills the ore yard', () => {
  const { w, d, L } = setup('ironmine');
  w.stations.add(13, 20, 0, 'bulk'); w.stations.add(L, 20, 0, 'bulk');
  w.trains.buy(d.id, 'tank', ['hopper']);
  run(w, 30000, () => w.industries.get(1).ore >= 20 - 1e-6);
  near(w.industries.get(1).ore, 20, 'ore'); assert.equal(w.industries.get(1).stock, 0);
});

test('iron comes only when both coal and ore are there', () => {
  const { w } = setup(), f = w.industries.get(1), i0 = w.upkeep.iron, C = CARGO.factory;
  f.stock = 50; run(w, 1000);
  assert.equal(w.upkeep.iron, i0); assert.equal(f.stock, 50); assert.equal(w.industries.idleWhy(f), 'ore');
  f.stock = 0; f.ore = 50; run(w, 1000);
  assert.equal(w.upkeep.iron, i0); assert.equal(w.industries.idleWhy(f), 'coal');
  f.stock = 50; run(w, C.heat);
  near(w.upkeep.iron, i0 + C.iron, 'one heat'); near(f.stock, 50 - C.coal, 'coal used'); near(f.ore, 50 - C.ore, 'ore used');
});

test('a full bunker stops the winding; a full yard sends the train on with the rest', () => {
  const { w, d, L } = setup(), m = w.industries.get(0), f = w.industries.get(1);
  run(w, 5000);
  assert.ok(m.stock <= w.industries.cap(m) && m.prog === 0); assert.equal(w.industries.idleWhy(m), 'full');
  w.stations.add(L, 20, 0, 'bulk');
  const tr = w.trains.buy(d.id, 'tank', ['hopper']);
  w.gantry.loadsOf(tr)[0] = { t: 20, from: 99, tick: 0, k: 'coal' };
  run(w, 20000, () => tr.load); assert.ok(tr.load);
  f.level = CARGO.growth.max; f.stock = w.industries.cap(f) - 5;             // at the top level it can't grow meanwhile
  run(w, CARGO.wait.unload + 200, () => !tr.load);
  assert.equal(tr.load, 0); near(w.gantry.onBoard(tr), 15, 'the rest stays on the train');
});

test('a coal train fills a depot stage and the next train refills there', () => {
  const { w, d } = setup();
  const a = w.trains.buy(d.id, 'tank', ['hopper']);
  w.gantry.loadsOf(a)[0] = { t: 20, from: 99, tick: 0, k: 'coal' };
  a.coal = 1;
  w.upkeep.depot(a, d);
  near(w.upkeep.stage(d.id), 19, 'stage after its own bunker'); near(a.coal, 2, 'full'); assert.equal(w.gantry.onBoard(a), 0);
  w.trains.sell(a.id);
  const b = w.trains.buy(d.id, 'mixed', ['coach']); b.coal = 0.5; const paid = w.money.total.coal;
  w.upkeep.depot(b, d);
  near(b.coal, 5, 'refilled'); near(w.upkeep.stage(d.id), 14.5, 'from the stage'); assert.equal(w.money.total.coal, paid, 'at no cost');
});

test('an engine burns coal, crawls when dry, and buys at a depot when low', () => {
  const { w, d } = setup();
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  run(w, 400); assert.ok(tr.coal < 2 && tr.coal > 1.8, `burnt a little (${tr.coal})`);
  tr.coal = 0; run(w, 200);
  assert.ok(Math.abs(w.trains.speedKmh(tr) - UPKEEP.crawl) < 0.5, `crawls (${w.trains.speedKmh(tr)})`);
  tr.coal = 0.1; run(w, 30000, () => tr.coal === 2);
  assert.equal(tr.coal, 2, 'back at the depot it fills up'); assert.ok(w.money.total.coal < 0);
});

test('no iron, no engine; selling gives it back', () => {
  const { w, d } = setup(); w.upkeep.iron = 10;
  assert.equal(w.trains.buy(d.id, 'tank', []).why, 'iron');
  assert.ok(w.upkeep.buyIron()); assert.equal(w.money.total.iron, -UPKEEP.iron.lot * UPKEEP.iron.price);
  const tr = w.trains.buy(d.id, 'tank', []);
  assert.ok(tr.id); assert.equal(w.upkeep.iron, 0);
  assert.equal(w.trains.recompose(tr.id, ['hopper']).why, 'iron');
  w.trains.sell(tr.id); assert.equal(w.upkeep.iron, STOCK.locos.tank.iron);
});

test('a worn engine breaks down, limps, and an overhaul makes it new', () => {
  const { w, d } = setup();
  const tr = w.trains.buy(d.id, 'tank', ['coach']); tr.auto = false; tr.wear = 1.4;
  assert.ok(w.trains.valueOf(tr) < STOCK.locos.tank.price);
  run(w, 60000, () => { tr.coal = 2; return tr.broke > 0; });
  assert.ok(tr.broke > 0, 'it broke down');
  run(w, 400, () => tr.broke === 0); assert.ok(tr.limp > 0, 'mended, for now');
  let top = 0; run(w, 100, () => { if (tr.limp > 0) top = Math.max(top, w.trains.speedKmh(tr)); return tr.limp === 0; });
  assert.ok(top > 5 && top <= UPKEEP.limp.kmh + 0.01, `then it limps (${top} km/h)`);
  assert.equal(w.upkeep.overhaul(tr), 'notInDepot');
  tr.auto = true; const iron = w.upkeep.iron;
  run(w, 60000, () => tr.wear === 0);
  assert.equal(tr.wear, 0); assert.equal(tr.work, 'overhaul'); assert.equal(w.upkeep.iron, iron - 5); assert.ok(w.money.total.upkeep < 0);
});

test('a heavy train still gets over a steep hill', () => {
  const map = new TileMap(96, 48); map.heights.fill(4); map.sites = { villages: [], industries: [] };
  const w = new World('hill', { map }); w.money.cash = 1e6; w.upkeep.iron = 500;
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '20S 8S++ 20S');
  const d = w.stations.addDepot(5, 20), tr = w.trains.buy(d.id, 'tank', Array(6).fill('hopper'));
  w.gantry.loadsOf(tr).forEach(l => { l.t = 20; l.k = 'coal'; });
  run(w, 20000, () => tr.path[tr.path.length - 1].x > 45);
  assert.ok(tr.path[tr.path.length - 1].x > 45);
});

test('save and load keep machines, yards, coal and iron mid-pour; a v10 save gets full bunkers', () => {
  const { w, d } = setup(); w.stations.add(13, 20, 0, 'bulk');
  const tr = w.trains.buy(d.id, 'tank', ['hopper', 'hopper']);
  run(w, 5000, () => [...w.bulk.machines.values()].some(m => m.f)); run(w, 20);
  const save = JSON.parse(JSON.stringify(w.toSave())), again = World.fromSave(save, w.map);
  assert.equal(again.hash(), w.hash());
  run(w, 800); run(again, 800); assert.equal(again.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(save)); old.v = 10;
  for (const k of ['delivered', 'bulk', 'upkeep']) delete old.game.wood[k];
  old.game.wood.industries = old.game.wood.industries.map(i => i.slice(0, 4));
  for (const t of old.game.rail.trains.trains) { t.load = 0; for (const k of ['coal', 'wear', 'broke', 'limp', 'auto', 'work']) delete t[k]; }
  const m = World.fromSave(old, w.map);
  assert.equal(m.trains.list.get(tr.id).coal, 2); assert.equal(m.upkeep.iron, UPKEEP.iron.start); run(m, 200);
});

test('a slider per kind of industry; older settings take the industries slider', () => {
  const c = siteCounts(2048, { ...defaultGen(), coalmines: 10, factories: 0 });
  assert.deepEqual([c.industries, c.coalmines, c.ironmines, c.factories], [6, 12, 6, 0]);
  const { coalmines, ironmines, factories, ...old } = defaultGen();
  assert.equal(normGen({ ...old, industries: 3 }).ironmines, 3);
  const s = x => ({ x, y: 0, len: 4, axis: 0, tracks: [0], side: -1 });
  assert.ok(haulPay('ore', s(0), s(100), 10, 2000) > haulPay('coal', s(0), s(100), 10, 2000));
});
