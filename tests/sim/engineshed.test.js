// The engine shed, breakdowns and the rescue (PLAN §48): a neglected engine fails, waits for a crew that comes
// along the track, and goes on; a service cuts breakdowns and wear; trains call at a shed by themselves; price,
// undo, saves in the middle of a rescue and from v29.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { UPKEEP as U, STOCK, MONEY } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';
import { wayFromDepot, callCrew, trolleyAt, crewIn } from '../../sim/rail/rescue.js';
import { plen } from '../../sim/rail/path.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const flat = () => { const map = new TileMap(128, 64); map.heights.fill(4); map.sites = { villages: [], industries: [] }; return map; };
function setup({ seed = 'shed', shed = false, route = true } = {}) {
  const w = new World(seed, { map: flat() }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '100S');
  const d = w.stations.addDepot(5, 20), a = w.stations.add(15, 20, 5), b = w.stations.add(95, 20, 5), tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  if (shed) w.builder.shed(d.id); if (route) w.orders.set(tr, [{ id: a.id, mode: 'auto' }, { id: b.id, mode: 'auto' }]);
  return { w, d, a, b, tr };
}
/** Break the engine down by its own rule: worn, until it happens. */
const fail = (w, tr) => { tr.auto = false; tr.wear = 1.5; tr.hurt = 1; run(w, 60000, () => tr.rescue?.go); assert.ok(tr.rescue?.go, 'it failed'); };

test('an engine that never sees a depot breaks down, then fails; the crew comes, mends it, and it goes on by way of a depot', () => {
  const { w, tr } = setup(); tr.auto = false; tr.wear = 1.5; let patched = 0, was = 0;
  run(w, 200000, () => { if (tr.broke && !was && !tr.rescue) patched++; was = tr.broke; return tr.rescue?.go; });
  assert.equal(patched, 1, 'the first time its own crew mends it'); run(w, 400, () => tr.v === 0); const at = tr.path.at(-1).x, d0 = tr.d, cash = w.money.cash, steps = tr.broke;
  assert.ok(steps > U.rescue.steps + U.rescue.ready); run(w, steps - 2); assert.equal(tr.path.at(-1).x, at); assert.ok(Math.abs(tr.d - d0) < 1e-9, 'it stood all that time');
  w.stuck.look(); assert.deepEqual(w.stuck.list.map(a => a.kind), ['failed']);
  run(w, 5, () => !tr.rescue); assert.equal(tr.rescue, null); assert.ok(cash - w.money.cash >= 350 && cash - w.money.cash < 900, `the bill ${cash - w.money.cash}`); assert.equal(tr.depotRun, 'visit'); assert.ok(tr.limp > 0);
  run(w, 9000, () => tr.depotRun === ''); assert.equal(tr.limp, 0); assert.equal(tr.hurt, 0); const odo = tr.path.at(-1).x; run(w, 1500); assert.notEqual(tr.path.at(-1).x, odo, 'and runs its route again');
});

test('with no money at all the crew still comes', () => {
  const { w, tr } = setup(); fail(w, tr); w.money.cash = 0; run(w, 10000, () => !tr.rescue); assert.equal(tr.rescue, null); assert.ok(w.money.cash > -1000);
});

test('servicing in an engine shed lowers breakdowns to about a quarter, and wear', () => {
  const count = care => { let n = 0; const { w, tr } = setup(); for (let i = 0; i < 400000; i++) { tr.wear = 1; tr.care = care; tr.hurt = 0; tr.limp = 0; tr.broke = 0; w.upkeep.ran(tr, 0, 0.5); if (tr.broke) n++; } return n; };
  const bad = count(0), good = count(100); assert.ok(bad > 150 && good < bad * 0.35 && good > bad * 0.15, `${good} of ${bad}`);
  const { w, tr } = setup(); tr.wear = 0; w.upkeep.ran(tr, 0, 100); const plain = tr.wear; tr.wear = 0; tr.care = 500; w.upkeep.ran(tr, 0, 100); assert.ok(Math.abs(tr.wear / plain - U.shed.wear) < 1e-9); assert.equal(tr.care, 400);
});

test('a train goes to the shed by itself when a service is due, and carries on; not to a plain depot', () => {
  for (const shed of [true, false]) {
    const { w, tr } = setup({ shed }); tr.wear = 0.3; let serviced = 0, was = ''; run(w, 20000, () => { if (tr.work === 'service' && was !== 'service') serviced++; was = tr.work; return false; });
    assert.equal(serviced > 0, shed); assert.ok(serviced < 5, `${serviced} times`); assert.equal(tr.lost, false);
  }
  const { w, tr } = setup({ shed: true }); tr.wear = 0.3; tr.auto = false; run(w, 6000); assert.equal(tr.care, 0, 'not when switched off');
});

test('a shed out of reach: an overhaul in another depot, a service left out', () => {
  const { w, tr } = setup(); layPath(w.track, { x: 5, y: 40, side: 2, h: 0, z: 16 }, '10S'); w.builder.shed(w.stations.addDepot(5, 40).id);
  tr.wear = 0.3; run(w, 6000); assert.equal(tr.care, 0); assert.equal(tr.lost, false); tr.wear = 0.7; run(w, 20000, () => tr.work === 'overhaul'); assert.equal(tr.work, 'overhaul');
});

test('overhauls in a shed are cheaper and quicker', () => {
  const at = shed => { const { w, tr } = setup({ shed, route: false }); tr.wear = 0.5; const cash = w.money.cash, iron = w.stores.have.iron; assert.equal(w.upkeep.overhaul(tr), null); return [cash - w.money.cash, iron - w.stores.have.iron, tr.wait]; };
  const a = at(false), b = at(true); assert.ok(Math.abs(b[0] / a[0] - 0.7) < 0.01 && Math.abs(b[1] / a[1] - 0.7) < 0.02 && b[2] === a[2] / 2, `${a} ${b}`);
});

test('the shed is paid, undone, and half comes back with the depot', () => {
  const { w, d } = setup(), cash = w.money.cash, wood = w.stores.have.wood; assert.equal(w.builder.shed(d.id), null); assert.equal(w.money.cash, cash - U.shed.price); assert.equal(w.stores.have.wood, wood - 25); assert.equal(w.builder.shed(d.id), 'taken');
  assert.equal(w.builder.undo(), 'shed'); assert.equal(d.shed, false); assert.equal(w.money.cash, cash); w.builder.shed(d.id);
  const c = w.money.cash; w.builder.demolish(5, 20); assert.equal(w.money.cash, c + (U.shed.price + MONEY.depot) / 2); assert.equal(w.builder.undo(), 'depotGone'); assert.equal(w.stations.depotAt(5, 20).shed, true); assert.equal(w.money.cash, c);
  w.money.cash = 100; d.shed = false; w.stations.depotAt(5, 20).shed = false; assert.equal(w.builder.shed(w.stations.depotAt(5, 20).id), 'money');
});

test('the trolley comes along the track from the nearest depot, from either end, and stops by the train', () => {
  const { w, tr } = setup(); w.stations.addDepot(104, 20); fail(w, tr); run(w, 400, () => tr.v === 0);
  const way = wayFromDepot(w, tr), first = way.way[0], last = way.way.at(-1); assert.ok(w.stations.depotAt(first[0], first[1])); assert.ok(!tr.path.some(q => q.x === last[0]) && tr.path.some(q => Math.abs(q.x - last[0]) === 1), 'it ends beside the train');
  for (let i = 1; i < way.way.length; i++) assert.equal(Math.abs(way.way[i][0] - way.way[i - 1][0]), 1, 'piece by piece');
  const xs = tr.path.map(q => q.x), near = Math.min(Math.min(...xs) - 5, 104 - Math.max(...xs)); assert.ok(Math.abs(way.len - near) <= 1, `${way.len} of ${near}`); assert.ok(Math.abs(way.way.reduce((a, q) => a + plen({ p: q[2] }), 0) - way.len) < 1e-6);
  let far = null, moved = 0; run(w, 5000, () => { const t = trolleyAt(tr); if (t) { if (far && t.x !== far.x) moved++; far = t; } return !tr.rescue; }); assert.ok(moved > 5); assert.equal(far.x, last[0]);
});

test('no track to a depot, or no depot at all: the crew comes over land', () => {
  const { w, d, tr } = setup(); run(w, 3000, () => tr.path.at(-1).x > 50); fail(w, tr); w.track.remove(20, 20, 0); callCrew(w, tr); assert.equal(tr.rescue.way.length, 0); assert.equal(trolleyAt(tr), null); const far = crewIn(tr); assert.ok(far > 500 / PACE); run(w, 20000, () => !tr.rescue); assert.equal(tr.rescue, null);
  { const { w, d, tr } = setup(); run(w, 3000, () => tr.path.at(-1).x > 50); w.stations.dropDepot(d.id); fail(w, tr); assert.equal(tr.rescue.way.length, 0); run(w, 20000, () => !tr.rescue); assert.equal(tr.rescue, null); }
});

test('a save in the middle of a rescue goes on the same; a v29 save loads', () => {
  const { w, tr } = setup({ shed: true }); fail(w, tr); run(w, 200); const save = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(save, flat()); assert.equal(v.hash(), w.hash()); assert.equal(v.stations.depotAt(5, 20).shed, true);
  run(w, 4000); run(v, 4000); assert.equal(v.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 29; old.game.rail.stations.depots.forEach(d => d.pop()); for (const t of old.game.rail.trains.trains) for (const k of ['care', 'hurt', 'rescue']) delete t[k];
  const o = World.fromSave(old, flat()); assert.equal(o.stations.depotAt(5, 20).shed, false); assert.equal(o.trains.list.get(tr.id).care, 0); assert.equal(STOCK.locos.tank.price, 3500); run(o, 500);
});
