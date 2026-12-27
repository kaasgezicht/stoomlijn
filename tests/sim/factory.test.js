// The factory (I3, PLAN §46): best with both coal and iron, the doors and the running load drawn only while it unloads, growth when
// served; and the whole chain by the automatic player: passengers, wood, then coal and iron to one factory, in normal and long games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO, MONEY, STORES } from '../../sim/data.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { KINDS } from '../../sim/money.js';
import { bulkSprites } from '../../render/bulk.js';
import { AutoPlayer } from './autoplayer.js';

/** A mine's station at the west and a factory's at the east of a line; a train at the mine's with these loads. */
function setup(loads) {
  const map = new TileMap(128, 48); map.heights.fill(4); const row = (id, type, x, w) => ({ id, type, x, y: 17, w, h: 4, rot: 0, z: 4, track: [x, 20, x + w - 1, 20] });
  map.sites = { villages: [], industries: [row(0, 'coalmine', 22, 8), row(1, 'factory', 76, 10)] };
  const w = new World('works', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '90S'); w.industries.wood = 200; w.goals.done.add('bulk'); w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 500, coal: 500 });
  const d = w.stations.addDepot(5, 20), a = w.stations.add(23, 20, 0, 'bulk'), b = w.stations.add(78, 20, 0, 'bulk'), tr = w.trains.buy(d.id, 'tank', loads.map(() => 'bigHopper')); assert.ok(tr.id, tr.why);
  w.gantry.loads.set(tr.id, loads.map(k => ({ t: 20, from: a.id, tick: 0, k }))); w.orders.set(tr, [{ id: b.id }, { id: a.id, mode: 'none' }]); return { w, a, b, tr, f: w.industries.get(1) };
}
const run = (w, n, until) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i < n; };
/** £ paid for unloading these wagons, with so much in the yard already. */
function paid(loads, coal = 0, iron = 0) {
  const { w, b, tr, f } = setup(loads); run(w, 9000, () => tr.load === b.id); assert.equal(tr.load, b.id); Object.assign(f, { stock: coal, iron }); assert.ok(run(w, 3000, () => !tr.load));
  assert.ok(w.gantry.onBoard(tr) < 1e-6); return w.money.total.freight;
}

test('a factory pays a fifth more for a kind while it has the other in its yard', () => {
  const alone = paid(['coal']), both = paid(['coal'], 0, 100), same = paid(['coal'], 60, 0); assert.ok(alone > 0);
  assert.ok(Math.abs(both / alone - CARGO.factory.both) < 0.01, `${both} against ${alone}`); assert.ok(Math.abs(same - alone) <= 1, 'more of the same is no better');
  assert.ok(paid(['coal', 'iron', 'coal']) > paid(['coal', 'coal', 'coal']) * 1.05, 'a mixed train');
  const { w, f } = setup(['coal']); assert.equal(w.industries.worth(w.industries.get(0), 'coal'), 1); f.iron = 5; assert.equal(w.industries.worth(f, 'coal'), 1.2); assert.equal(w.industries.worth(f, 'iron'), 1);
});

test('the doors open over the pit and the load runs out only while a wagon is emptied; what is unloaded lands in yard and stores', () => {
  const { w, b, tr, f } = setup(['iron', 'coal']), kinds = new Set(); let open = 0, shut = 0, most = 0; const have = { ...w.stores.have };
  const doors = () => { let n = 0; bulkSprites(w, 1, (name, th, X) => { if (name === 'bulk.doors') { n++; const m = w.bulk.machines.get(b.id); assert.ok(Math.abs(X / 16 - b.x - m.a) < 1e-6, 'at that wagon'); } }, () => {}, () => [], () => true); return n; };
  run(w, 9000, () => tr.load); assert.equal(doors(), 0);
  while (tr.load) { w.step(); const m = w.bulk.machines.get(b.id), n = doors(); if (m.z > 0.05 && m.wi >= 0) { assert.equal(n, 1); open++; } else { assert.equal(n, 0); shut++; } if (m.f) kinds.add(w.gantry.loadsOf(tr)[m.wi].k); most = Math.max(most, f.stock + f.iron); }
  assert.ok(open > 100 && shut > 0 && kinds.size >= 1 && most > 15); assert.ok(Math.abs(w.stores.have.iron - have.iron - 20 * STORES.yield.iron) < 1e-6);
  const lvl = f.level; run(w, 3001, () => false); assert.ok(f.level > lvl, 'served: it grows'); run(w, 12 * TICKS_PER_MONTH, () => f.level === 1); assert.equal(f.level, 1, 'left alone: back again');
});

for (const [pace, months, least] of [['normal', 60, 60000], ['long', 90, 25000]]) test(`the whole chain in a ${pace} game: wood opens iron, iron opens coal, both lines feed one factory and earn`, () => {
  const w = new World('d1', { size: 256, pace, open: false }), a = new AutoPlayer(w), net = [], lines = {}; assert.ok(a.expand()); assert.equal(a.works(), null, 'coal and iron are locked at first'); let wood = null;
  for (let m = 1, no = 0; m <= months; m++) {
    a.play(TICKS_PER_MONTH); net.push(w.money.cash - w.money.loan);
    if (!wood) { if (w.stages.has('wood') && w.money.cash > 30000) wood = a.wood(); } else if (w.stages.has('iron') && w.money.cash > 80000 && Object.keys(lines).length < 2 && m >= no) { const l = a.works(); if (l) lines[l.mine] = l; else no = m + 3; }
  }
  const { coalmine: c, ironmine: i } = lines; assert.ok(c && i, `both lines (${Object.keys(lines)})`); assert.equal(c.stations[1], i.stations[1], 'one factory'); assert.equal(w.signals.size, 2);
  for (const l of [c, i]) assert.equal(w.trains.list.get(l.train).lost, false);
  assert.equal(w.stuck.list.length, 0, 'nobody stuck'); assert.equal(w.money.cash, MONEY.start + w.money.loan + KINDS.reduce((s, k) => s + w.money.total[k], 0));
  const f = w.industries.get(c.works); assert.ok(f.level > 2, `the factory grows: ${f.level}`); assert.ok(net.at(-1) - net.at(-13) > least, `the last year: ${net.at(-1) - net.at(-13)}`);
});
