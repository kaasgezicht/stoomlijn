// The track office (PLAN §48): locked until enough track was mended by hand, bought and undone, sends repair trains
// by the conditions the player set (how worn, how many pieces, iron to keep), leaves other trains alone, gives up when stuck; saves.
import { oldTrain } from './oldworks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { TRACK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const flat = () => { const map = new TileMap(128, 64); map.heights.fill(4); map.sites = { villages: [], industries: [] }; return map; };
/** Both kinds of repair train: the engine with the crane, and an old one with a works wagon. */
const KINDS = { 'the repair engine': (w, d) => w.trains.buy(d.id, 'crane', []), 'an old train with a works wagon': (w, d) => oldTrain(w, d.id) }; let get;
const both = (name, f) => { for (const [k, g] of Object.entries(KINDS)) test(`${name} (${k})`, () => { get = g; f(); }); };
function setup({ built = true, wagons = null, ...set } = {}) {
  const w = new World('office', { map: flat() }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '80S'); const d = w.stations.addDepot(5, 20), key = x => w.trains.key(x, 20, 0);
  const wear = (a, b, v) => { for (let x = a; x <= b; x++) w.wear.set(key(x), TRACK.life * v); };
  w.office.built = built; for (const k in set) assert.ok(w.office.set(k, set[k]));
  const tr = wagons ? w.trains.buy(d.id, 'tank', wagons) : get(w, d); w.trains.list.get(tr.id).hold = true;            // waits in the depot
  return { w, d, key, wear, tr };
}

both('without the office nobody goes by itself; it unlocks by mending by hand, costs money and goods, and can be undone', () => {
  const { w, key, wear, tr } = setup({ built: false }); wear(30, 60, 0.9); run(w, 1000); assert.equal(tr.job.size, 0, 'the player sends it');
  assert.equal(w.builder.office(), 'locked'); for (let x = 30; x <= 32; x++) w.repair.add(tr, key(x)); run(w, 6000, () => !tr.job.size); assert.equal(w.office.mended, 3);
  w.office.mended = TRACK.office.unlock; const cash = w.money.cash, iron = w.stores.have.iron; assert.equal(w.builder.office(), null); assert.equal(cash - w.money.cash, TRACK.office.price); assert.equal(iron - w.stores.have.iron, 40);
  assert.equal(w.builder.office(), 'taken'); assert.equal(w.builder.undo(), 'office'); assert.equal(w.office.built, false); assert.equal(w.money.cash, cash);
  w.money.cash = 10; assert.equal(w.builder.office(), 'money');
});

both('it sends a repair train, which mends the stretch with the lighter wear beside it and goes home', () => {
  const { w, key, wear, tr } = setup(); wear(40, 46, 0.55); wear(47, 50, 0.3); wear(70, 72, 0.9);
  run(w, 100); assert.equal(tr.job.size, 11, 'the seven and the four beside them'); assert.equal(tr.job.has(key(70)), false, 'three pieces are too few');
  run(w, 9000, () => w.storage.has(tr)); assert.ok(w.storage.has(tr)); for (let x = 40; x <= 50; x++) assert.ok(w.wear.of(key(x)) < 0.05); assert.ok(w.wear.of(key(71)) > 0.8);
});

both('the conditions: how worn, how many, iron to keep, on or off, and per train', () => {
  const goes = (set, a, b, v, f = () => {}) => { const s = setup(set); s.wear(a, b, v); f(s); run(s.w, 200); return s.tr.job.size; };
  assert.equal(goes({ stage: 2 }, 40, 50, 0.6), 0); assert.equal(goes({ stage: 2 }, 40, 50, 0.75), 11); assert.equal(goes({ stage: 3 }, 40, 50, 0.8), 0); assert.equal(goes({ stage: 3 }, 40, 50, 0.9), 11);
  assert.equal(goes({ least: 20 }, 40, 50, 0.9), 0); assert.equal(goes({ least: 1 }, 40, 40, 0.9), 1); assert.equal(goes({ on: false }, 40, 50, 0.9), 0);
  assert.equal(goes({ keep: 50 }, 40, 50, 0.9, ({ w }) => { w.stores.have.iron = 50; }), 0); const part = goes({ keep: 50 }, 40, 50, 0.9, ({ w }) => { w.stores.have.iron = 52.5; }); assert.ok(part >= 5 && part < 11, `as far as the iron goes (${part})`);
  assert.equal(goes({}, 40, 50, 0.9, ({ tr }) => { tr.gang = false; }), 0); assert.equal(goes({ wagons: ['coach'], on: true }, 40, 50, 0.9), 0);
  const { w } = setup(); assert.equal(w.office.set('least', 7), false); assert.equal(w.office.set('stage', 4), false);
});

both('a train the player stopped on the line is left alone; why nobody goes is told', () => {
  const { w, d, wear, tr } = setup(); w.trains.sell(tr.id); wear(40, 50, 0.9); run(w, 60); assert.equal(w.office.why, 'train');
  const t2 = get(w, d); t2.gang = false; run(w, 1500, () => t2.path.at(-1).x > 20); t2.hold = true; t2.gang = true; run(w, 200); assert.equal(t2.job.size, 0); assert.equal(w.office.why, 'busy');
  t2.hold = false; w.stores.have.iron = 5; run(w, 60); assert.equal(w.office.why, 'iron'); w.stores.have.iron = 500; run(w, 60, () => t2.job.size); assert.equal(w.office.why, ''); assert.ok(t2.job.size);
  wear(60, 70, 0); run(w, 9000, () => !t2.job.size); run(w, 100); assert.equal(w.office.why, 'none');
});

both('stuck behind a standing train it gives up, goes home, and tries again later', () => {
  const { w, d, wear, tr } = setup(); run(w, 5); tr.hold = true; const o = setup().w; assert.ok(o);
  tr.hold = false; w.repair.clear(tr); tr.depotRun = ''; run(w, 3000, () => tr.path.at(-1).x > 40); tr.hold = true; run(w, 200); tr.gang = false; const b = get(w, d); assert.ok(b.id); b.hold = true;      // waits in the depot, where it belongs
  wear(60, 70, 0.9); run(w, 100); assert.ok(b.job.size, 'sent'); const n = run(w, 6000, () => !b.job.size); assert.ok(n < 6000 && w.wear.of(w.trains.key(65, 20, 0)) > 0.8, 'gave up'); run(w, 3000, () => w.storage.has(b)); assert.ok(w.storage.has(b), 'home');
  tr.hold = false; run(w, 20000, () => !w.wear.stages[3]); assert.equal(w.wear.stages[3] >= 0, true);
});

both('saves: in the middle of a job it goes on the same; a v29 save has no office', () => {
  const { w, wear, tr } = setup({ keep: 0 }); wear(40, 50, 0.9); run(w, 800 / PACE); assert.ok(tr.sent); const s = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(s, flat()); assert.equal(v.office.keep, 0); assert.ok(v.office.built);
  run(w, 4000); run(v, 4000); assert.equal(v.hash(), w.hash());
  const bad = JSON.parse(JSON.stringify(s)); bad.game.rail.office.least = 7; assert.throws(() => World.fromSave(bad, flat()), /track office/);
  const old = JSON.parse(JSON.stringify(s)); old.v = 29; delete old.game.rail.office; old.game.rail.stations.depots.forEach(d => d.pop()); for (const t of old.game.rail.trains.trains) for (const k of ['care', 'hurt', 'rescue', 'gang', 'sent']) delete t[k];
  if (tr.loco !== 'tank') return;                                          // that old, there was no such engine
  const o = World.fromSave(old, flat()); assert.equal(o.office.built, false); assert.equal(o.trains.list.get(tr.id).gang, true); run(o, 300);
});
