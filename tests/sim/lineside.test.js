// Water, water towers and coal stages (PLAN §47): the tank empties and an engine without water crawls, a
// tower keeps a line of halts running, the engine's tender stops at the spout either way round, coal comes
// from the stores, route via points, placing with reasons, undo, a repair train fills up first, saves.
import { oldTrain } from './oldworks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { STOCK, TRACK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';
import { fillPoint } from '../../sim/rail/lineside.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const flat = () => { const map = new TileMap(128, 64); map.heights.fill(4); map.sites = { villages: [], industries: [] }; return map; };
function setup(loco = 'tank', wagons = ['coach', 'coach'], len = 100) {
  const w = new World('water', { map: flat() }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, `${len}S`);
  const d = w.stations.addDepot(5, 20), a = w.stations.add(15, 20, 5, 'halt'), b = w.stations.add(len - 5, 20, 5, 'halt'), tr = wagons[0] === 'works' ? oldTrain(w, d.id) : w.trains.buy(d.id, loco, wagons);
  w.orders.set(tr, [{ id: a.id, mode: 'auto' }, { id: b.id, mode: 'auto' }]);
  return { w, d, a, b, tr };
}
const put = (w, type, x, y = 20) => w.builder.lineside(w.lineside.plan(type, x, y));

test('between halts the tank runs dry and the engine crawls; the coal lasts longer', () => {
  const { w, tr } = setup(); run(w, 30000, () => tr.water <= 0);
  assert.equal(tr.water, 0); assert.ok(tr.coal > 1, `coal ${tr.coal}`); assert.ok(tr.wear > 0.05 || tr.odo !== 0);
  run(w, 100); let top = 0; run(w, 600, () => { top = Math.max(top, w.trains.speedKmh(tr)); return false; });
  assert.ok(top > 5 && top <= 10.01, `${top} km/h`);
});

test('a water tower and a coal stage keep the same line running for years', () => {
  const { w, tr } = setup(); put(w, 'water', 50); put(w, 'coal', 60); let dry = 0, stops = 0, was = 0; const had = w.stores.have.coal;
  run(w, 40000, () => { if (tr.water <= 0 || tr.coal <= 0) dry++; if (tr.work === 'coal' && was !== 'coal') stops++; was = tr.work; return false; });
  assert.equal(dry, 0); assert.ok(stops > 0 && w.stores.have.coal < had - 5, 'coal came from the stores');
});

test('it stops with its tanks at the spout, whichever way round it runs', () => {
  for (const loco of ['tank', 'mixed']) {
    const { w, tr } = setup(loco), o = put(w, 'water', 50), seen = {};
    run(w, 30000, () => {
      if (tr.v > 1) tr.water = Math.min(tr.water, 1);
      if (tr.work === 'water') { const head = tr.path.at(-1), right = head.s === 2, X = head.x + (right ? tr.d : 1 - tr.d), off = tr.flip ? tr.len - fillPoint(loco) : fillPoint(loco), at = right ? X - off : X + off; seen[tr.flip] ??= at - o.tx; }
      return Object.keys(seen).length === 2;
    });
    assert.deepEqual(Object.keys(seen).sort(), ['false', 'true']); for (const v of Object.values(seen)) assert.ok(Math.abs(v - 0.5) < 0.1, `${loco}: ${JSON.stringify(seen)}`);
  }
});

test('it calls once, full trains run past, a via point in the route makes it call on every round', () => {
  const { w, tr, a, b } = setup(); put(w, 'water', 50); let calls = 0, was = ''; const count = n => { calls = 0; run(w, n, () => { if (tr.work === 'water' && was !== 'water') calls++; was = tr.work; return false; }); return calls; };
  tr.water = 5; run(w, 2000, () => tr.path.at(-1).x > 60); assert.ok(tr.water < 5, 'ran past with a full tank');
  w.orders.set(tr, [{ id: a.id, mode: 'auto' }, { via: [50, 20, 0] }, { id: b.id, mode: 'auto' }, { via: [50, 20, 0] }]);
  const n = count(8000); assert.ok(n >= 4, `${n} calls`);
});

test('no coal in store: with enough to go on it does not stop at a coal stage for nothing, with too little it waits there (PLAN §125)', () => {
  const { w, tr } = setup(); put(w, 'coal', 50); w.stores.have.coal = 0; tr.coal = 3.6;
  run(w, 3000, () => tr.path.at(-1).x > 60 || tr.work === 'coal'); assert.notEqual(tr.work, 'coal'); assert.equal(tr.path.at(-1).x, 61);
  const s = setup(); put(s.w, 'coal', 50); s.w.stores.have.coal = 0; run(s.w, 3000, () => s.tr.path.at(-1).x > 30); s.tr.coal = 2; run(s.w, 3000, () => s.tr.nocoal); assert.ok(s.tr.nocoal && s.tr.served && s.tr.path.at(-1).x < 55, `${s.tr.nocoal} ${s.tr.served} ${s.tr.path.at(-1).x} ${s.tr.coal}`);
});

test('stations and depots have water, halts do not', () => {
  const { w, tr, a } = setup(); tr.water = 2; w.upkeep.call(tr, a); assert.equal(tr.water, 2);
  w.upkeep.call(tr, { cls: 'station' }); assert.equal(tr.water, STOCK.locos.tank.water); tr.water = 1; w.upkeep.depot(tr); assert.equal(tr.water, STOCK.locos.tank.water);
});

test('placing: beside plain level track only, on either side, with a reason when it can\'t be', () => {
  const { w } = setup(), L = w.lineside, why = (x, y) => L.plan('water', x, y).why;
  assert.equal(why(50, 30), 'lineNoTrack'); assert.equal(why(16, 20), 'linePlain'); assert.equal(why(5, 20), 'linePlain');
  const up = L.plan('water', 50, 19), on = L.plan('water', 50, 20); assert.deepEqual([up.x, up.y, up.tx, up.ty], [50, 19, 50, 20]); assert.deepEqual([on.y, on.ty], [21, 20]);
  put(w, 'water', 50, 19); assert.equal(why(50, 19), 'lineTaken'); assert.equal(why(50, 20), undefined, 'the other side is free'); put(w, 'coal', 50, 20); assert.equal(why(50, 20), 'lineRoom');
  w.money.cash = 10; assert.equal(why(60, 20), 'money'); w.money.cash = 1e6; w.stores.have.wood = 0; assert.equal(why(60, 20), 'wood');
  assert.equal(w.builder.check([{ x: 50, y: 19, p: 0, za: 16, zb: 16 }]).status, 'red', 'no track through a tower');
});

test('sloping land beside the track is levelled, and undone; demolish gives half back, undone too', () => {
  const { w } = setup(), m = w.map; m.setCorner(50, 22, 5); m.setCorner(51, 22, 5); m.setFlags(50, 21, FLAG.treeMask & -FLAG.treeMask); const before = [m.hash(), w.money.cash, { ...w.stores.have }];
  const o = put(w, 'water', 50); assert.ok(!o.why, o.why); assert.equal(m.corner(50, 22), 4); assert.equal(w.money.cash, before[1] - 600); const built = m.hash();
  w.builder.demolish(50, 21); assert.equal(w.lineside.list.size, 0); assert.equal(w.money.cash, before[1] - 300);
  assert.equal(w.builder.undo(), 'linesideGone'); assert.equal(w.lineside.at(50, 21).id, o.id); assert.equal(m.hash(), built); assert.equal(w.money.cash, before[1] - 600);
  assert.equal(w.builder.undo(), 'lineside'); assert.equal(w.lineside.list.size, 0); assert.equal(m.hash(), before[0]); assert.equal(w.money.cash, before[1]); for (const k in before[2]) assert.ok(Math.abs(w.stores.have[k] - before[2][k]) < 1e-6);
});

test('when its track is lifted a tower stands idle, and works again when track is back', () => {
  const { w, tr } = setup(), o = put(w, 'water', 50); w.track.remove(50, 20, 0); assert.equal(w.lineside.target(tr, []), null);
  layPath(w.track, { x: 50, y: 20, side: 2, h: 0, z: 16 }, '1S'); tr.water = 1; run(w, 4000, () => tr.work === 'water'); assert.equal(tr.served, o.id);
});

test('a repair train low on coal or water fills up in the depot, then mends; it never runs dry on a long job', () => {
  const { w, tr } = setup('tank', ['works']); w.orders.set(tr, []); run(w, 1500, () => tr.v === 0 && tr.path.at(-1).x > 90);
  for (let x = 20; x < 90; x++) { w.wear.set(w.trains.key(x, 20, 0), TRACK.life * 0.9); w.repair.add(tr, w.trains.key(x, 20, 0)); }
  tr.coal = 2.4; let filled = false, dry = 0; assert.equal(tr.job.size, 70);
  run(w, 60000, () => { if (tr.coal <= 0 || tr.water <= 0) dry++; filled ||= tr.coal > 9; return !tr.job.size; });
  assert.ok(filled); assert.equal(tr.job.size, 0, 'all mended'); assert.equal(dry, 0);
});

test('a save in the middle of taking water goes on the same; a v28 save loads with full tanks', () => {
  const { w, tr } = setup('mixed'); put(w, 'water', 50); put(w, 'coal', 60); tr.water = 2; run(w, 4000, () => tr.work === 'water'); run(w, 10);
  const save = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(save, flat()); assert.equal(v.hash(), w.hash()); run(w, 3000); run(v, 3000); assert.equal(v.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 28; delete old.game.rail.lineside; for (const q of old.game.rail.trains.trains) { delete q.water; delete q.served; } const o = World.fromSave(old, flat()), t = o.trains.list.get(tr.id); assert.equal(o.lineside.list.size, 0); assert.equal(t.water, 14); run(o, 500); assert.ok(t.water < 14.01);
});
