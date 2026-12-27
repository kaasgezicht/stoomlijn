// The i button in the store (PLAN §116): every engine and wagon has its text, with the figures of data/stock.json; and what it says about
// hills is what trains do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STOCK, MONEY } from '../../sim/data.js';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { slopeLoad } from '../../sim/rail/trains.js';
import { engineInfo, wagonInfo } from '../../ui/stockinfo.js';
import { STOCK_TEXT } from '../../ui/strings-stock.js';
import { storeHtml } from '../../ui/store.js';

const plain = h => h.replace(/<[^>]+>/g, ' '), S = STOCK_TEXT.stockInfo;

test('a text for every engine and wagon, with its own figures, and none for what is not there', () => {
  const seen = new Set();
  for (const [k, l] of Object.entries(STOCK.locos)) {
    const t = plain(engineInfo(k)); assert.ok(!/undefined|NaN|null|function|=>/.test(t), `${k}: ${t}`); seen.add(S.locos[k].use);
    for (const v of [l.vmax, l.bunker, l.water, ...(l.tenderFirst ? [l.tenderFirst] : [])]) assert.ok(t.includes(String(v)), `${k} says ${v}`);
    assert.equal(/engine at the back/.test(t), !!l.tenderFirst, k); assert.equal(/% less/.test(t), !!l.thrift, k); assert.equal(/The real one/.test(t), ['terrier', 'stirling', 's36', 'express', 'mallard'].includes(k), k);
    assert.ok(t.length < 620, `${k}: short enough (${t.length})`);
  }
  for (const [k, g] of Object.entries(STOCK.wagons)) {
    const t = plain(wagonInfo(k)); assert.ok(!/undefined|NaN|null|function|=>/.test(t), `${k}: ${t}`); seen.add(S.wagons[k].use);
    for (const v of [g.mass, g.seats || g.capacity].filter(Boolean)) assert.ok(t.includes(String(v)), `${k} says ${v}`);
    assert.equal(/Loading/.test(t) && /Unloading/.test(t), !!g.cargo, k); if (g.comfort === 2) assert.ok(t.includes(MONEY.passengers.firstClass === 2 ? 'twice the fare' : `${MONEY.passengers.firstClass} times the fare`), k);
  }
  assert.equal(seen.size, Object.keys(STOCK.locos).length + Object.keys(STOCK.wagons).length, 'no two the same');
  assert.deepEqual(Object.keys(S.locos).sort(), Object.keys(STOCK.locos).sort()); assert.deepEqual(Object.keys(S.wagons).sort(), Object.keys(STOCK.wagons).sort());
});

test('what the words claim is so: the strongest, the fastest, the cheapest, the dearest', () => {
  const most = (o, f) => Object.keys(o).sort((a, b) => f(o[b]) - f(o[a]))[0], L = Object.fromEntries(Object.entries(STOCK.locos).filter(([, l]) => !l.works)), W = STOCK.wagons, coaches = Object.fromEntries(Object.entries(W).filter(([, g]) => g.seats));
  assert.equal(most(L, l => l.te), 'heavy'); assert.equal(most(L, l => l.vmax), 'mallard'); assert.equal(most(L, l => l.price), 'mallard'); assert.equal(most(L, l => l.power * (l.thrift || 1)), 'express');
  assert.equal(most(L, l => -l.price), 'terrier'); assert.equal(most(L, l => -l.te), 'terrier'); assert.equal(most(L, l => -l.vmax), 'terrier'); assert.equal(most(L, l => -l.running), 'terrier');
  assert.equal(most(coaches, g => g.price), 'longFirst'); assert.ok(W.brake.seats < W.coach.seats); assert.ok(W.bigHopper.capacity === 2 * W.hopper.capacity && W.longTimber.capacity === 2 * W.timber.capacity);
});

test('an engine pulls what it says up the steepest slope; with more it only crawls', () => {
  const climb = (loco, wagons) => {
    const map = new TileMap(96, 96); map.heights.fill(4); const w = new World('hill', { map }); layPath(w.track, { x: 2, y: 10, side: 2, h: 0, z: 16 }, '24S 62S++');
    w.money.cash = 1e6; w.stores.have.iron = 1e4; const tr = w.trains.buy(w.stations.addDepot(2, 10).id, loco, wagons); assert.ok(tr.id, tr.why);
    w.gantry.loadsOf(tr).forEach((l, i) => { l.t = STOCK.wagons[wagons[i]].capacity; l.k = 'coal'; });
    const behind = w.trains.massOf(tr) / 1000 - STOCK.locos[loco].mass; let slow = 99;
    for (let i = 0; i < 2000 && tr.path.at(-1).x < 84; i++) { w.step(); if (tr.path[0].x > 45 && tr.path.at(-1).x < 82) slow = Math.min(slow, w.trains.speedKmh(tr)); }
    return { behind, slow };
  };
  for (const [loco, some, many, kind] of [['terrier', 4, 6, 'hopper'], ['tank', 8, 0, 'hopper'], ['mixed', 5, 7, 'bigHopper']]) {
    const a = climb(loco, Array(some).fill(kind)); assert.ok(a.behind < slopeLoad(loco) && a.slow > 8.5 && a.slow < 99, `${loco} with ${a.behind} t of ${slopeLoad(loco).toFixed(0)}: ${a.slow}`);
    if (many) { const b = climb(loco, Array(many).fill(kind)); assert.ok(b.behind > slopeLoad(loco) && b.slow <= 8.1, `${loco} with ${b.behind} t of ${slopeLoad(loco).toFixed(0)}: ${b.slow}`); }
  }
});

test('the store has an i button on every card', () => {
  const map = new TileMap(64, 64); map.heights.fill(4); const w = new World('store', { map }); layPath(w.track, { x: 2, y: 10, side: 2, h: 0, z: 16 }, '20S');
  const h = storeHtml(w, { id: w.stations.addDepot(2, 10).id, loco: 'tank', tab: 'trains', ed: { loco: 'tank', wagons: [], sel: -1 } });
  for (const k of [...Object.keys(STOCK.locos), ...Object.keys(STOCK.wagons).filter(k => !STOCK.wagons[k].old)]) assert.ok(h.includes(`data-info="stock.${k}"`), k);
  assert.ok(readFileSync(new URL('../../ui/skin.css', import.meta.url), 'utf8').includes('.item >'));
});
