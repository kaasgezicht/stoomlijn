// The depot's store as a shop (PLAN §51): what the cards, tags and the till say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { STOCK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';
import { storeHtml, editHtml, depotHtml, chooseLoco } from '../../ui/store.js';
import { lackOf, change } from '../../ui/shopparts.js';
import { stockParts } from '../../ui/portrait.js';

function shop() {
  const w = new World('shop', { size: 64 }), m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
  for (let y = 5; y <= 50; y++) for (let x = 5; x <= 60; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
  layPath(w.track, { x: 10, y: 20, side: 2, h: 0, z: 20 }, '40S');
  const d = w.stations.addDepot(10, 20); assert.ok(d.id, d.why);
  w.money.cash = 50000; w.stores.have.iron = 300; w.stores.have.wood = 300;
  return { w, id: d.id, st: { id: d.id, tab: 'trains', loco: 'tank', ed: { loco: 'tank', wagons: ['coach', 'coach'], sel: -1 } } };
}
const count = (s, re) => (s.match(re) || []).length;

test('a card for every engine and wagon in the data, with its price', () => {
  const { w, st } = shop(), h = storeHtml(w, st);
  for (const k of Object.keys(STOCK.locos)) assert.ok(h.includes(`data-loco="${k}"`), k);
  for (const k of Object.keys(STOCK.wagons)) assert.equal(h.includes(`data-add="${k}"`), !STOCK.wagons[k].old, k); assert.ok(!h.includes('data-add="works"'));
  assert.equal(count(h, /class="tag dear"/g), 0); assert.match(h, /Iron 48 t \(you have 300 t\)/);
  assert.match(h, /class="go" data-act="buy" >/);
});

test('too dear: exactly when buying is refused, with what is short', () => {
  const { w, st, id } = shop();
  for (const [cash, iron] of [[50000, 300], [5000, 300], [50000, 10], [100, 0]]) {
    w.money.cash = cash; w.stores.have.iron = iron;
    const h = storeHtml(w, st), off = /class="dear" data-act="buy" disabled/.test(h), price = w.trains.price('tank', st.ed.wagons), bill = w.trains.bill('tank', st.ed.wagons);
    assert.equal(off, !w.money.can(price) || !!w.stores.short(bill), `${cash} ${iron}`);
    if (off) { assert.match(h, /short<\/small>/); assert.ok(['money', 'iron'].includes(w.trains.buy(id, 'tank', st.ed.wagons).why)); }
  }
});

test('what is short is rounded up, never to nothing', () => {
  const { w } = shop(); w.money.cash = 999.5; w.stores.have.iron = 9.6;
  assert.match(lackOf(w, 1000, { iron: 10 }), /£1\b.*1 t iron/);
  assert.equal(lackOf(w, 999, { iron: 9 }), '');
  w.money.cash = -200; assert.match(lackOf(w, 100, {}), /£100/);
  assert.equal(lackOf(w, -50, {}), '');           // taking wagons off while in debt
});

test('upgrades: not there before their milestone, to buy, bought', () => {
  const { w, st, id } = shop(); st.tab = 'upgrades';
  let h = storeHtml(w, st); assert.ok(!/track office/i.test(h) && !/upgrade:/.test(h), 'what can\'t be bought yet isn\'t shown'); assert.match(h, /data-act="buyShed"/); assert.ok(!/buyOffice/.test(h));
  w.office.mended = 1e4; h = storeHtml(w, st); assert.match(h, /data-act="buyOffice"/);
  assert.ok(!w.builder.shed(id)); h = storeHtml(w, st); assert.match(h, /upgrade have/); assert.ok(!/buyShed/.test(h));
});

test('changing wagons: the difference is on the tag, a refund never too dear', () => {
  const { w, st, id } = shop(), tr = w.trains.buy(id, 'tank', ['coach', 'coach']); assert.ok(tr.id, tr.why);
  st.ed.wagons = ['coach']; w.money.cash = 0;
  const h = editHtml(w, st, tr); assert.match(h, /−£1,200/); assert.match(h, /class="go" data-act="apply"/);
  assert.match(depotHtml(w, id, () => 'here'), /class="card in"/);
});

test('the repair engine: no wagons to add; those chosen before come back with another engine', () => {
  const { w, st, id } = shop(); chooseLoco(st, 'crane'); assert.deepEqual([st.loco, st.ed.wagons], ['crane', []]); chooseLoco(st, 'crane');
  const h = storeHtml(w, st); assert.ok(!/data-add=/.test(h)); assert.match(h, /takes no wagons/); assert.match(h, /£6,000/); assert.match(h, /Iron 50 t/); assert.match(h, /class="go" data-act="buy" >/); assert.ok(w.trains.buy(id, st.loco, st.ed.wagons).id);
  chooseLoco(st, 'tank'); assert.deepEqual(st.ed.wagons, ['coach', 'coach']); st.ed.wagons = []; chooseLoco(st, 'terrier'); assert.deepEqual(st.ed.wagons, [], 'taken off by hand: it stays off');
});

test('pictures: an engine and its tender stand behind each other, facing left', () => {
  const [a, b] = stockParts('mixed'); assert.ok(a.X - a.Y < b.X - b.Y); assert.ok(Math.abs(a.X + a.Y) < 1e-9);
  assert.match(change('Wear', 0.75), /−25%/);
});
