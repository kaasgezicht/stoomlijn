// The engines whose plans are bought first (PLAN §54): locked until then, once for the whole company, undo, saves and the
// migration, sliders; what each engine is for; the store's card and till for a locked one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { STOCK } from '../../sim/data.js';
import { MODELS } from '../../models/index.js';
import { storeHtml } from '../../ui/store.js';
import { T } from '../../ui/strings.js';

function setup(tokens = '86S', rules = {}) {
  const map = new TileMap(96, 96); map.heights.fill(8); const w = new World('roster', { map, rules });
  layPath(w.track, { x: 2, y: 10, side: 2, h: 0, z: 32 }, tokens); layPath(w.track, { x: 2, y: 20, side: 2, h: 0, z: 32 }, '60S');
  w.money.cash = 100000; w.stores.have.iron = 900; return { w, map, d: w.stations.addDepot(2, 10).id, e: w.stations.addDepot(2, 20).id };
}

test('locked until its plans are bought, then in every depot', () => {
  const { w, d, e } = setup(), cash = w.money.cash;
  assert.equal(w.trains.buy(d, 'goods', []).why, 'plans'); assert.ok(w.roster.has('tank') && w.roster.has('mixed') && !w.roster.has('heavy') && !w.roster.has('nothing'));
  assert.equal(w.builder.plans('goods'), null); assert.equal(w.money.cash, cash - STOCK.locos.goods.plans); assert.equal(w.builder.plans('goods'), 'taken');
  assert.ok(w.trains.buy(d, 'goods', ['bigHopper']).id); assert.ok(w.trains.buy(e, 'goods', []).id); assert.equal(w.trains.buy(e, 'heavy', []).why, 'plans');
  w.money.cash = STOCK.locos.heavy.plans - 1; assert.equal(w.builder.plans('heavy'), 'money'); assert.ok(!w.roster.has('heavy'));
});

test('undo gives the money back, but not while such an engine runs', () => {
  const { w, d } = setup(), cash = w.money.cash; w.builder.plans('goods');
  const t = w.trains.buy(d, 'goods', []); assert.equal(w.builder.undo(), 'plansUsed'); assert.ok(w.roster.has('goods'));
  assert.ok(w.trains.sell(t.id)); assert.equal(w.builder.undo(), 'plans'); assert.equal(w.money.cash, cash); assert.ok(!w.roster.has('goods'));
});

test('saved; an older save has none', () => {
  const { w, map, d } = setup(); w.builder.plans('goods'); w.trains.buy(d, 'goods', ['bigHopper']);
  const s = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(s, map); assert.deepEqual(v.roster.export(), ['goods']); assert.equal(v.hash(), w.hash());
  const { w: o, map: m } = setup(), old = JSON.parse(JSON.stringify(o.toSave())); old.v = 30; delete old.game.rail.roster;
  const u = World.fromSave(old, m); assert.deepEqual(u.roster.export(), []); assert.equal(u.trains.buy([...u.stations.depots.keys()][0], 'mixed', []).why, undefined);
});

test('uphill with eight full hoppers: the 2-8-0 is fastest, the tank engine slowest; every engine gets over', () => {
  const up = Object.fromEntries(Object.keys(STOCK.locos).filter(k => !STOCK.locos[k].works).map(k => {
    const { w, d } = setup('24S 62S++'); for (const q of Object.keys(STOCK.locos)) w.roster.owned.add(q); const mass = w.trains.massOf.bind(w.trains); w.trains.massOf = t => mass(t) + 160000;
    const t = w.trains.buy(d, k, Array(8).fill('bigHopper')); assert.ok(t.id, t.why); let v = 0; for (let i = 0; i < 4000; i++) { w.step(); if (t.path.at(-1).x === 72) { v = w.trains.speedKmh(t); break; } } return [k, v];
  }));
  assert.ok(up.tank > 0 && up.tank < up.goods && up.tank < up.mixed && up.heavy > up.goods && up.heavy > up.mixed && up.express > up.mixed, JSON.stringify(up));
});

test('every engine has its models, its texts and a place in the store; a locked one asks for its plans', () => {
  for (const [k, l] of Object.entries(STOCK.locos)) { for (const p of l.parts) assert.equal(MODELS[p.model]?.phases, p.model.startsWith('loco') ? 8 : 4, p.model); assert.ok(T.rail.locos[k] && T.rail.locoInfo[k], k); }
  const { w, d } = setup(), st = { id: d, tab: 'trains', loco: 'heavy', ed: { loco: 'tank', wagons: [], sel: -1 } };
  let h = storeHtml(w, st); assert.match(h, /engine on locked/); assert.match(h, /data-act="buyPlans"/); assert.ok(!/data-act="buy"/.test(h)); assert.match(h, /Plans £15,000/);
  w.money.cash = 100; h = storeHtml(w, st); assert.match(h, /class="dear" data-act="buyPlans" disabled/);
  w.money.cash = 1e5; w.builder.plans('heavy'); h = storeHtml(w, st); assert.match(h, /data-act="buy"/); assert.ok(!/engine on locked/.test(h));
});
