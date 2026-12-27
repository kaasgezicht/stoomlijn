// Coal, iron and factories, fuel and upkeep (PLAN §25): unlock, loading and unloading exact amounts,
// pay by distance, the stores (coal and iron), factories, engines running dry, iron for
// new engines, wear, breakdowns, overhauls, saves (and the v10 migration), sliders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO, STOCK, STORES, UPKEEP } from '../../sim/data.js';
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
  if (unlock) { w.industries.wood = 200; w.goals.done.add('bulk'); }
  w.money.cash = 1e6; w.stores.have.iron = 500;
  return { w, d, L };
}
const run = (w, n, until = () => false) => { for (let i = 0; i < n && !until(); i++) w.step(); };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} and ${b}`);

test('coal stations wait for their stage; one per industry, on its row', () => {
  const { w } = setup('coalmine', 80, false); w.stages.all = false;
  assert.equal(w.stations.add(13, 20, 0, 'bulk').why, 'coalLocked');
  w.stages.at.set('coal', 0);
  assert.equal(w.stations.add(40, 20, 0, 'bulk').why, 'bulkRow');
  assert.equal(w.stations.add(13, 20, 0, 'bulk').len, 8);
  assert.equal(w.stations.add(13, 20, 0, 'bulk').why, 'yardTaken');
});

test('hoppers get what leaves the bunker, the factory gets what leaves the hoppers, longer pays more', () => {
  const pays = [];
  for (const L of [60, 140]) {
    const { w, d } = setup('coalmine', L);
    w.stations.add(13, 20, 0, 'bulk'); w.stations.add(L, 20, 0, 'bulk');
    const tr = w.trains.buy(d.id, 'tank', ['bigHopper', 'coach']), mine = w.industries.get(0), fac = w.industries.get(1);
    const goods = () => mine.stock + w.gantry.onBoard(tr);
    run(w, 5000, () => tr.load);
    assert.ok(tr.load, 'held at the mine');
    while (tr.load) {                                      // every step: bunker + train only grow by whole skips
      const g = goods(), p = mine.prog; w.step();
      near(goods(), g + (mine.prog < p ? CARGO.coalmine.skip * mine.level : 0), 'nothing lost or made while pouring');
    }
    near(w.gantry.onBoard(tr), 40, 'both its hoppers full');
    run(w, 20000, () => tr.load);
    const c0 = w.money.total.freight, s0 = w.stores.have.coal; tr.coal = 4;
    run(w, 5000, () => !tr.load);
    near(w.gantry.onBoard(tr), 0, 'empty'); near(w.stores.have.coal - s0, 40 * STORES.yield.coal, 'its share in the stores');
    assert.ok(fac.stock > 20); assert.equal(fac.iron, 0);
    pays.push(w.money.total.freight - c0);
  }
  assert.ok(pays[0] > 0 && pays[1] > pays[0] * 1.5, `longer pays more (${pays})`);
});

test('an iron train fills the iron yard and the stores, and is paid as well', () => {
  const { w, d, L } = setup('ironmine');
  w.stations.add(13, 20, 0, 'bulk'); w.stations.add(L, 20, 0, 'bulk');
  const tr = w.trains.buy(d.id, 'tank', ['bigHopper']), i0 = w.stores.have.iron, f = w.industries.get(1);
  run(w, 30000, () => w.stores.have.iron > i0); run(w, 5000, () => !tr.load);
  near(w.stores.have.iron, i0 + 40 * STORES.yield.iron, 'iron in the stores'); near(w.stores.month.in.iron + w.stores.last.in.iron, 40 * STORES.yield.iron, 'in the books');
  assert.ok(f.iron > 0 && f.stock === 0, 'in its own yard'); assert.ok(w.money.total.freight > 0);
});

test('a factory works up coal and iron each by itself, and only while it has some', () => {
  const { w } = setup(), f = w.industries.get(1), C = CARGO.factory, have = { ...w.stores.have };
  assert.equal(w.industries.idleWhy(f), 'empty');
  f.stock = 50; run(w, C.heat);
  near(f.stock, 50 - C.use, 'coal alone'); assert.equal(f.iron, 0);
  f.iron = 5; run(w, C.heat);
  assert.equal(f.iron, 0, 'never below nothing'); assert.deepEqual(w.stores.have, have, 'the delivery filled the stores, not the furnace');
});

test('a full bunker stops the winding; a full yard sends the train on with the rest', () => {
  const { w, d, L } = setup(), m = w.industries.get(0), f = w.industries.get(1);
  run(w, 5000);
  assert.ok(m.stock <= w.industries.cap(m) && m.prog === 0); assert.equal(w.industries.idleWhy(m), 'full');
  w.stations.add(L, 20, 0, 'bulk');
  const tr = w.trains.buy(d.id, 'tank', ['bigHopper']);
  w.gantry.loadsOf(tr)[0] = { t: 20, from: 99, tick: 0, k: 'coal' };
  run(w, 20000, () => tr.load); assert.ok(tr.load);
  f.level = CARGO.growth.max; f.stock = w.industries.cap(f) - 5;             // at the top level it can't grow meanwhile
  run(w, CARGO.wait.unload + 200, () => { f.prog = 0.01; return !tr.load; });      // the furnace stands still
  assert.equal(tr.load, 0); near(w.gantry.onBoard(tr), 15, 'the rest stays on the train');
});

test('engines fill up from the stores in a depot and at stations; nothing is bought by itself (PLAN §125)', () => {
  const { w, d } = setup(), cap = STOCK.locos.tank.bunker, S = w.stores;
  const a = w.trains.buy(d.id, 'tank', ['bigHopper']);
  a.coal = 1; S.have.coal = 100; const cash = w.money.cash;
  w.upkeep.depot(a);
  assert.equal(a.coal, cap); near(S.have.coal, 100 - cap + 1, 'from the stores'); assert.equal(w.money.cash, cash);
  a.coal = 1; w.upkeep.call(a, { cls: 'halt' }); assert.equal(a.coal, 1, 'no coal at a halt');
  S.have.coal = 1; w.upkeep.call(a, { cls: 'station' });
  assert.equal(a.coal, 2, 'what there was'); assert.equal(S.have.coal, 0); assert.equal(w.money.total.market, 0);
  a.coal = 1; w.upkeep.depot(a); assert.equal(a.coal, 1, 'none left, and none bought'); assert.equal(w.money.total.market, 0);
});

test('an engine burns coal, stands still when dry, crawls without water, and fills up at a depot', () => {
  const { w, d } = setup(), cap = STOCK.locos.tank.bunker;
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  run(w, 400); assert.ok(tr.coal < cap && tr.coal > cap * 0.8, `burnt a little (${tr.coal})`);
  tr.coal = 0; w.stores.have.coal = 0; run(w, 200); assert.equal(tr.v, 0, 'dry'); assert.equal(tr.lastMove, 0); w.stores.have.coal = 100;
  tr.coal = 5; tr.water = 0; run(w, 200);
  assert.ok(Math.abs(w.trains.speedKmh(tr) - UPKEEP.crawl) < 0.5, `crawls (${w.trains.speedKmh(tr)})`);
  tr.water = 5; tr.coal = 0.5; run(w, 30000, () => tr.coal === cap);
  assert.equal(tr.coal, cap, 'back at the depot it fills up');
});

test('no iron, no engine; selling gives it back', () => {
  const { w, d } = setup(); w.stores.have.iron = STOCK.locos.tank.iron - 10;
  assert.equal(w.trains.buy(d.id, 'tank', []).why, 'iron');
  assert.equal(w.stores.buy('iron', 10), null);
  const tr = w.trains.buy(d.id, 'tank', []);
  assert.ok(tr.id); assert.equal(w.stores.have.iron, 0);
  assert.equal(w.trains.recompose(tr.id, ['bigHopper']).why, 'iron');
  w.trains.sell(tr.id); assert.equal(w.stores.have.iron, STOCK.locos.tank.iron);
});

test('a worn engine breaks down, limps, and an overhaul makes it new', () => {
  const { w, d } = setup();
  const tr = w.trains.buy(d.id, 'tank', ['coach']); tr.auto = false; tr.wear = 1.4;
  assert.ok(w.trains.valueOf(tr) < STOCK.locos.tank.price);
  run(w, 60000, () => { tr.coal = 4; return tr.broke > 0; });
  assert.ok(tr.broke > 0, 'it broke down');
  run(w, 400, () => tr.broke === 0); assert.ok(tr.limp > 0, 'mended, for now');
  let top = 0; run(w, 100, () => { if (tr.limp > 0) top = Math.max(top, w.trains.speedKmh(tr)); return tr.limp === 0; });
  assert.ok(top > 5 && top <= UPKEEP.limp.kmh + 0.01, `then it limps (${top} km/h)`);
  assert.equal(w.upkeep.overhaul(tr), 'notInDepot');
  tr.auto = true; const iron = w.stores.have.iron;
  run(w, 60000, () => tr.wear === 0);
  assert.equal(tr.wear, 0); assert.equal(tr.work, 'overhaul'); assert.equal(w.stores.have.iron, iron - 10); assert.ok(w.money.total.upkeep < 0);
});

test('a heavy train still gets over a steep hill', () => {
  const map = new TileMap(96, 48); map.heights.fill(4); map.sites = { villages: [], industries: [] };
  const w = new World('hill', { map }); w.money.cash = 1e6; w.stores.have.iron = 500;
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '20S 8S++ 20S');
  const d = w.stations.addDepot(5, 20), tr = w.trains.buy(d.id, 'tank', Array(6).fill('bigHopper'));
  w.gantry.loadsOf(tr).forEach(l => { l.t = 20; l.k = 'coal'; });
  run(w, 20000, () => tr.path[tr.path.length - 1].x > 45);
  assert.ok(tr.path[tr.path.length - 1].x > 45);
});

test('save and load keep machines, yards, coal and iron mid-pour; a v10 save gets full bunkers', () => {
  const { w, d } = setup(); w.stations.add(13, 20, 0, 'bulk');
  const tr = w.trains.buy(d.id, 'tank', ['bigHopper', 'bigHopper']);
  run(w, 5000, () => [...w.bulk.machines.values()].some(m => m.f)); run(w, 20);
  const save = JSON.parse(JSON.stringify(w.toSave())), again = World.fromSave(save, w.map);
  assert.equal(again.hash(), w.hash());
  run(w, 800); run(again, 800); assert.equal(again.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(save)); old.v = 10;
  for (const k of ['delivered', 'bulk', 'upkeep']) delete old.game.wood[k];
  old.game.wood.industries = old.game.wood.industries.map(i => i.slice(0, 4));
  for (const t of old.game.rail.trains.trains) { t.load = 0; for (const k of ['coal', 'wear', 'broke', 'limp', 'auto', 'work']) delete t[k]; }
  const m = World.fromSave(old, w.map);
  assert.equal(m.trains.list.get(tr.id).coal, STOCK.locos.tank.bunker); assert.equal(m.stores.have.iron, STORES.start.iron); assert.equal(m.stores.level.coal, 1); run(m, 200);
});

test('a slider per kind of industry; older settings take the industries slider', () => {
  const c = siteCounts(2048, { ...defaultGen(), coalmines: 10, factories: 0 });
  assert.deepEqual([c.industries, c.coalmines, c.ironmines, c.factories], [6, 12, 6, 0]);
  const { coalmines, ironmines, factories, ...old } = defaultGen();
  assert.equal(normGen({ ...old, industries: 3 }).ironmines, 3);
  const s = x => ({ x, y: 0, len: 4, axis: 0, tracks: [0], side: -1 });
  assert.ok(haulPay('iron', s(0), s(100), 10, 2000) > haulPay('coal', s(0), s(100), 10, 2000));
});
