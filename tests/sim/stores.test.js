// The stores and the market (PLAN §26): what building, trains and undo take and give back, prices that
// move with trade, the Income and Costs sliders, saves (v12 and the v11 migration), and the balance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { planPieces, headOnGround } from '../../sim/build/pieces.js';
import { STORES, STOCK, MONEY, PRICES } from '../../sim/data.js';
import { GOODS } from '../../sim/stores.js';
import { ruleFactor } from '../../sim/money.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';

const flat = (opts = {}, w = 128) => { const map = new TileMap(w, 48); map.heights.fill(4); map.sites = opts.sites || { villages: [], industries: [] }; return new World('stores', { map, ...opts }); };
const near = (a, b, m, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} and ${b}`);
const plan = (w, n = 20) => planPieces(w.track, headOnGround(w.map, 10, 10, 0), [[`${n}S`]]);
const T = STORES.build.track;

test('track takes wood and iron; undo gives all back, demolishing part', () => {
  const w = flat(), p = plan(w), h0 = { ...w.stores.have };
  const r = w.builder.build(p.pieces, p.spans);
  assert.notEqual(r.status, 'red'); near(r.bill.wood, 20 * T.wood, 'wood'); near(r.bill.iron, 20 * T.iron, 'iron');
  near(w.stores.have.wood, h0.wood - 20 * T.wood, 'taken');
  w.builder.demolish(12, 10); near(w.stores.have.iron, h0.iron - 20 * T.iron + T.iron * PRICES.refund, 'part of a lifted tile', 0.06);
  w.builder.undo(); w.builder.undo();
  for (const k of GOODS) near(w.stores.have[k], h0[k], `${k} back`);
});

test('too little wood or iron is red, and nothing is built', () => {
  const w = flat(), p = plan(w);
  for (const k of ['wood', 'iron']) {
    Object.assign(w.stores.have, STORES.start, { [k]: 1 });
    const r = w.builder.build(p.pieces, p.spans);
    assert.equal(r.status, 'red'); assert.deepEqual(r.reasons.map(x => x.code), [k]); assert.equal(w.track.count, 0);
  }
});

test('stations and depots take goods once and give part back', () => {
  const w = flat(); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '40S');
  const S = w.stores, B = STORES.build, w0 = S.have.wood;
  const s = w.stations.add(20, 20, 4); near(S.have.wood, w0 - B.station.wood, 'a station');
  assert.equal(w.stations.add(24, 20, 2).id, s.id); near(S.have.wood, w0 - B.station.wood, 'longer: no more wood');
  w.stations.remove(s.id); near(S.have.wood, w0 - B.station.wood * (1 - MONEY.refund), 'half back');
  S.have.wood = 1;
  assert.equal(w.stations.plan({ x: 20, y: 20, len: 4 }).why, 'wood'); assert.equal(w.stations.addDepot(5, 20).why, 'wood');
  assert.ok(w.stations.depotEnds().length, 'the ends still show');
});

test('the market: prices rise as you buy, fall as you sell, and go back', () => {
  const w = flat(), S = w.stores, M = STORES.market;
  for (const k of GOODS) {
    const p = S.price(k); assert.equal(p, M.price[k]); assert.ok(S.price(k, true) < p);
    const cash = w.money.cash, have = S.have[k];
    for (let i = 0; i < 5; i++) assert.equal(S.buy(k, 10), null);
    assert.equal(S.have[k], have + 50); assert.ok(S.price(k) > p * 1.1);
    for (let i = 0; i < 5; i++) assert.equal(S.sell(k, 10), null);
    assert.ok(w.money.cash < cash, 'buying and selling back costs money'); near(S.price(k), p, 'and the price is back');
  }
  S.buy('iron', 50); const high = S.level.iron;
  for (let i = 0; i < 3 * TICKS_PER_MONTH; i++) w.step();
  assert.ok(S.level.iron < 1 + (high - 1) * 0.3 && S.level.iron >= 1, `drifted back (${S.level.iron})`);
  assert.equal(S.sell('iron', 1e5), 'iron'); w.money.cash = 0; assert.equal(S.buy('iron', 10), 'money');
  S.shift('iron', 1e5); assert.equal(S.level.iron, M.max); S.shift('iron', -1e5); near(S.level.iron, M.min, 'a floor');
});

test('Income and Costs sliders scale money and goods', () => {
  assert.equal(ruleFactor(5), 1); assert.equal(ruleFactor(10), 4); assert.equal(ruleFactor(0), 0.25);
  const n = flat(), c = flat({ rules: { income: 10, costs: 10 } });
  const [a, b] = [n, c].map(w => w.builder.check(plan(w).pieces, []));
  assert.equal(b.cost.total, a.cost.total * 4); near(b.bill.iron, a.bill.iron * 4, 'iron');
  assert.equal(c.trains.price('tank', []), STOCK.locos.tank.price * 4); assert.equal(c.trains.bill('tank', []).iron, STOCK.locos.tank.iron * 4);
  assert.equal(c.stores.deliver('wood', 10), 40); assert.equal(n.stores.deliver('wood', 10), 10);
  assert.equal(flat({ pace: 'long' }).stores.deliver('wood', 10), 5, 'the Long game halves it');
  c.stores.have.coal = 100; assert.equal(c.stores.fuel(10, 0), 10); assert.equal(c.stores.have.coal, 60);
  assert.deepEqual(flat({ rules: { income: 99, costs: 'x' } }).money.rules, { income: 5, costs: 5 });
});

test('saved and loaded; a v11 save keeps its iron and the coal of its depots', () => {
  const w = flat({ rules: { income: 7, costs: 2 } }); w.stores.buy('coal', 50); w.stores.autoCoal = false; w.stores.deliver('wood', 7);
  const save = JSON.parse(JSON.stringify(w.toSave())), again = World.fromSave(save, w.map);
  assert.equal(again.hash(), w.hash()); assert.deepEqual(again.money.rules, { income: 7, costs: 2 }); assert.equal(again.stores.autoCoal, false);
  const old = JSON.parse(JSON.stringify(save)); old.v = 11; delete old.game.money.rules; delete old.game.wood.stores;
  old.game.wood.upkeep = { iron: 33, stages: [[1, 12], [2, 8]] }; old.game.money.total = { ...old.game.money.total, coal: -100, iron: -50, market: undefined };
  const m = World.fromSave(old, w.map);
  assert.equal(m.stores.have.iron, 33); assert.equal(m.stores.have.coal, STORES.start.coal + 20); assert.equal(m.money.costs, 1); assert.equal(m.money.total.market, -150);
});

// ---- balance (PLAN §26.4) ----
/** Tonnes a minute (at 1×) one tank engine with two wagons brings home over `L` tiles. */
function haul(from, to, cls, wag, L, pace) {
  const row = (id, type, x) => ({ id, type, x, y: 17, w: 10, h: 4, rot: 0, z: 4, track: [x, 20, x + 9, 20] });
  const w = flat({ pace, sites: { villages: [], industries: [row(0, from, 12), row(1, to, L - 8)] } }, Math.ceil((L + 48) / 16) * 16);
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, `${L + 4}S`);
  const d = w.stations.addDepot(5, 20); w.industries.wood = 1e4; w.passengers.carried = 1e4; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  w.stations.add(14, 20, 0, cls); w.stations.add(L, 20, 0, cls);
  assert.ok(w.trains.buy(d.id, 'tank', Array(2).fill(wag)).id);
  let got = 0; const del = w.stores.deliver.bind(w.stores); w.stores.deliver = (k, t) => { const g = del(k, t); got += g; return g; };
  for (let i = 0; i < 18000; i++) w.step();
  return { t: got / 30, pay: w.money.total.freight / 30 };
}
test('balance: one train earns the goods for 100 tiles of track, or a new engine, in some minutes', () => {
  const wood = haul('sawmill', 'workshop', 'wood', 'longTimber', 100, 'normal'), iron = haul('ironmine', 'factory', 'bulk', 'bigHopper', 100, 'normal');
  const track = Math.max(100 * T.wood / wood.t, 100 * T.iron / iron.t), engine = STOCK.locos.tank.iron / iron.t;
  assert.ok(track > 4 && track < 15, `100 tiles of track: ${track.toFixed(1)} min`);
  assert.ok(engine > 2 && engine < 8, `a tank engine: ${engine.toFixed(1)} min`);
  const long = haul('ironmine', 'factory', 'bulk', 'bigHopper', 100, 'long');
  near(long.t, iron.t / 2, 'the Long game takes twice as long'); near(long.pay, iron.pay / 2, 'and pays half', 1);
});
test('balance: the first two lines fit in the starting stores, five need hauling or the market', () => {
  const { wood, iron } = STORES.start, B = STORES.build, first = k => 200 * (T[k] || 0) + 2 * (B.station[k] || 0) + (B.depot[k] || 0) + (k === 'iron' ? STOCK.locos.tank.iron + 2 * STOCK.wagons.coach.iron : 0);
  assert.ok(2 * first('wood') < wood * 0.7 && 2 * first('iron') < iron * 0.7, `${first('wood')} wood, ${first('iron')} iron`);
  assert.ok(5 * first('wood') > wood * 1.2 && 5 * first('iron') > iron);
});
