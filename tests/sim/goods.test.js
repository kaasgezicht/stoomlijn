// Wood, iron and coal in the top bar and their panel (PLAN §117): short amounts, the months the stores keep (what is in store follows from
// what came in and went out), in the save and from older saves, the words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { GOODS, KEEP, LOW } from '../../sim/stores.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { setUnlimited } from '../../sim/testing.js';
import { brief, barGoods, goodHtml } from '../../ui/goodpanel.js';

const flat = () => { const map = new TileMap(64, 48); map.heights.fill(4); map.sites = { villages: [], industries: [] }; return new World('goods', { map }); };
const month = w => { do w.step(); while (w.tick % TICKS_PER_MONTH); };

test('amounts are short, whole, and never more than there is', () => {
  for (const [t, s] of [[0, '0'], [9.9, '9'], [390.7, '390'], [999.9, '999'], [1000, '1K'], [1290, '1.2K'], [9999, '9.9K'], [12345, '12K'], [999999, '999K'], [1250000, '1.2M'], [34567890, '34M'], [-3.5, '−3'], [-0.4, '0']]) assert.equal(brief(t), s);
});

test('each month is kept: in store at its end, and the difference is what came in and went out', () => {
  const w = flat(), S = w.stores; S.kept.coal = 0; let had = { ...S.have };
  S.deliver('wood', 40); S.take({ wood: 100, iron: 30.5 }); S.buy('iron', 50); S.sell('coal', 10); month(w); S.fuel(30); S.take({ wood: 5 }, -1); month(w); S.have.coal = 7; assert.equal(S.fuel(12), 7, 'no more than there is, and none is bought'); month(w);
  assert.deepEqual(S.months.map(e => e.m), [0, 1, 2]);
  for (const e of S.months) { for (const k of GOODS) { if (e.m === 2 && k === 'coal') { assert.equal(e.out.coal, 7); assert.equal(e.bought.coal, 0); assert.equal(e.have.coal, 0); continue; } assert.ok(Math.abs(e.have[k] - had[k] - (e.in[k] + e.bought[k] - e.out[k] - e.sold[k])) < 0.35, `${e.m} ${k} ${JSON.stringify(e)}`); } had = e.have; }
  assert.equal(S.months[0].bought.iron, 50); assert.equal(S.months[0].sold.coal, 10); assert.equal(S.months[0].out.wood, 100);
});

test('no more months than fit, and they go into the save and come back', () => {
  const w = flat(), S = w.stores; for (let i = 0; i < KEEP + 5; i++) { w.tick = (i + 1) * TICKS_PER_MONTH; S.step(w); }
  assert.equal(S.months.length, KEEP); assert.equal(S.months.at(-1).m, KEEP + 4);
  const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); assert.deepEqual(v.stores.months, S.months); assert.deepEqual(v.stores.export(), S.export());
  const bad = JSON.parse(JSON.stringify(w.toSave())); bad.game.wood.stores.months[3].pop(); assert.throws(() => World.fromSave(bad, w.map), /damaged/);
});

test('a save of v39 has no months yet, and starts them', () => {
  const w = flat(), old = JSON.parse(JSON.stringify(w.toSave())), st = old.game.wood.stores; old.v = 39; delete st.months; for (const b of [st.month, st.last]) { delete b.bought; delete b.sold; }
  const v = World.fromSave(old, w.map); assert.deepEqual(v.stores.months, []); month(v); assert.equal(v.stores.months.length, 1); assert.deepEqual(v.stores.have, w.stores.have);
});

test('with unlimited goods on, the months keep what was really there', () => {
  const w = flat(), had = w.stores.have.wood; setUnlimited(w, true); month(w); assert.equal(w.stores.months[0].have.wood, had);
});

test('the bar and the panel: red when hardly any is left, the words, a graph after a month', () => {
  const w = flat(); w.stores.have.iron = LOW - 1; const bar = barGoods(w); assert.equal((bar.match(/class="low"/g) || []).length, 1); assert.match(bar, /data-good="iron" class="low"/);
  for (const k of GOODS) { const g = goodHtml(w, k); assert.ok(!/undefined|NaN|=>/.test(g.html), g.html); assert.match(g.html, /After the first month/); assert.match(g.html, k === 'wood' ? /all of it goes/ : /half of it goes/); }
  month(w); month(w); for (const k of GOODS) { const g = goodHtml(w, k); assert.ok(!/undefined|NaN/.test(g.html)); assert.equal((g.html.match(/<svg viewBox/g) || []).length, 2); assert.equal(g.points.store.x.length, 2); assert.match(g.points.store.say(1234.4), /1,234 t/); assert.ok(!/£/.test(g.html.slice(g.html.indexOf('<h4>'))), 'tonnes, not pounds'); }
});
