// The engines after real ones (PLAN §71, §72): each buys (after its plans), runs and earns on a line of its own; what each is for;
// their moving parts; their letters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { TICKS_PER_DAY } from '../../sim/clock.js';
import { STOCK } from '../../sim/data.js';
import { DETAILED } from '../../models/detailed.js';
import { TERRIER } from '../../models/locos/terrier.js';
import { STIRLING, STIRLING_TENDER } from '../../models/locos/stirling.js';
import { S36, S36_TENDER } from '../../models/locos/s36.js';
import { MALLARD, MALLARD_TENDER } from '../../models/locos/mallard.js';
import { letters, textWidth } from '../../models/locos/plates.js';

const REAL = ['terrier', 'stirling', 's36', 'mallard'];
function line(len = 200) {
  const map = new TileMap(256, 48); map.heights.fill(4);
  map.sites = { villages: [15, len - 3].map((cx, id) => ({ id, x: cx - 7, y: 14, w: 15, h: 15, cx, cy: 21, built: 5, name: `V${id}` })), industries: [] };
  const w = new World('engines', { map }); layPath(w.track, { x: 5, y: 10, side: 2, h: 0, z: 16 }, `${len + 6}S`); w.money.cash = 100000; Object.assign(w.stores.have, { iron: 900, coal: 5000 });
  const d = w.stations.addDepot(5, 10).id; w.stations.add(12, 10, 4); w.stations.add(len + 6, 10, 4); return { w, map, d };
}

test('the prices and figures keep their places between the others', () => {
  const L = STOCK.locos; assert.ok(L.terrier.price < L.tank.price && L.terrier.te < L.tank.te && L.terrier.power < L.tank.power && !L.terrier.plans, 'a small, cheap engine from the start');
  assert.ok(L.stirling.vmax > L.mixed.vmax && L.stirling.vmax < L.express.vmax && L.stirling.te < L.mixed.te && L.stirling.price > L.mixed.price && L.stirling.plans > 0, 'fast, but it slips');
  assert.ok(L.s36.price > L.stirling.price && L.s36.price < L.express.price && L.s36.vmax < L.express.vmax && L.s36.power < L.express.power && L.s36.plans > L.stirling.plans && L.s36.plans < L.express.plans, 'between the Single and the 01');
  for (const [k, o] of Object.entries(L)) if (k !== 'mallard') assert.ok(L.mallard.vmax > o.vmax && L.mallard.price > o.price && L.mallard.power > o.power && L.mallard.thrift < (o.thrift || 1), `Mallard before ${k}`);
});

test('each buys, runs its line and earns; saved and loaded it goes on the same', () => {
  for (const k of REAL) {
    const { w, d, map } = line(); w.money.cash = 200000; if (STOCK.locos[k].plans) { assert.equal(w.trains.buy(d, k, []).why, 'plans'); assert.equal(w.builder.plans(k), null); }
    const id = w.trains.buy(d, k, Array(k === 'mallard' ? 4 : 2).fill('coach')).id, t = w.trains.list.get(id), cash = w.money.cash; let top = 0; for (let i = 0; i < TICKS_PER_DAY * (k === 'mallard' ? 80 : 40); i++) { w.step(); top = Math.max(top, w.trains.speedKmh(t)); }
    const b = w.money.trains.get(id).year;   // the costs hold its price too: the dearest needs longer to pay back
    assert.ok(b.income > b.costs && w.money.cash > cash + 5000, `${k}: ${b.income} in, ${b.costs} out, ${w.money.cash - cash} more`); assert.ok(top > (k === 'mallard' ? STOCK.locos.express.vmax : STOCK.locos[k].vmax * 0.9), `${k}: ${top} km/h`);
    const again = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), map); assert.equal(again.trains.list.get(id).loco, k); for (let i = 0; i < 50; i++) { w.step(); again.step(); } assert.equal(again.hash(), w.hash());
  }
});

test('their gear: coupling rods alone on the Terrier, one driven wheel on the Single, no valve gear outside', () => {
  const n = o => DETAILED[o].gear(3).length, boxes = o => DETAILED[o].gear(3).every(p => [p.x0, p.x1, p.y0, p.y1, p.z0, p.z1].every(Number.isFinite));
  for (const m of ['loco.terrier', 'loco.stirling', 'tender.stirling']) { assert.ok(n(m) > 5 && boxes(m), m); assert.ok(DETAILED[m].body(2).length > 40, m); }
  assert.ok(!TERRIER.cyl && !TERRIER.link && TERRIER.drivers.length === 3); assert.ok(STIRLING.cyl && !STIRLING.link && STIRLING.drivers.length === 1 && STIRLING.R > 2 * STIRLING.small[0][1] * 0.95); assert.equal(STIRLING_TENDER.small.length, 3);
  // everything stands on the rails: wheels touch z = 0
  for (const m of ['loco.terrier', 'loco.stirling']) assert.ok(Math.abs(Math.min(...DETAILED[m].gear(1.7).map(p => p.z0))) < 0.2, m);
});

test('the two Pacifics: six driving wheels, gear outside, all wheels on the rails; Mallard burns less for the same work', () => {
  for (const [o, t] of [[S36, S36_TENDER], [MALLARD, MALLARD_TENDER]]) { assert.equal(o.drivers.length, 3); assert.equal(o.small.length, 3); assert.equal(t.small.length, 4); assert.ok(o.cyl && o.link); }
  for (const m of ['loco.s36', 'tender.s36', 'loco.mallard', 'tender.mallard']) { const g = DETAILED[m].gear(3); assert.ok(g.every(p => [p.x0, p.x1, p.y0, p.y1, p.z0, p.z1].every(Number.isFinite)) && Math.abs(Math.min(...g.map(p => p.z0))) < 0.2, m); assert.ok(DETAILED[m].body(2).length > 40, m); }
  const { w } = line(), burnt = loco => { const tr = { loco, coal: 40, water: 30, wear: 0, care: 0, limp: 0 }; w.upkeep.ran(tr, 1e5, 100); return 40 - tr.coal; };
  assert.ok(Math.abs(burnt('mallard') / burnt('express') - 0.7) < 1e-9 && Math.abs(burnt('s36') / burnt('express') - 0.85) < 1e-9);
});

test('letters for names: each has five rows of one width', () => {
  const w = textWidth('BOXHILL'); assert.ok(w > 5 && w < 8, `${w}`); const at = letters('L'); assert.ok(at(0.1, 0.1) && at(0.6, 0.1) && !at(0.6, 0.9));
});
