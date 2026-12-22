// Drawing forward (I1, PLAN §44): trains longer than a coal, iron or wood station get every wagon served when there is track beyond
// it; without it, or held up there, they go on with what they have; nothing gets lost; saved halfway.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO } from '../../sim/data.js';

/** A line with a mine or sawmill (tiles 22-29) and where its goods go (76-85), `past` tiles of track beyond that, a depot at the west end. */
function setup(type = 'coalmine', wagons = 8, past = 20, mode = 'full') {
  const map = new TileMap(128, 48), wood = type === 'sawmill'; map.heights.fill(4);
  map.sites = { villages: [], industries: [{ id: 0, type, x: 22, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [22, 20, 29, 20] }, { id: 1, type: wood ? 'workshop' : 'factory', x: 76, y: 17, w: 10, h: 4, rot: 0, z: 4, track: [76, 20, 85, 20] }] };
  const w = new World('draw', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, `${81 + past}S`); w.industries.wood = w.passengers.carried = 200; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 500, coal: 500 });
  const cls = wood ? 'wood' : 'bulk', d = w.stations.addDepot(5, 20), a = w.stations.add(23, 20, 0, cls), b = w.stations.add(78, 20, 0, cls), tr = w.trains.buy(d.id, 'tank', Array(wagons).fill(wood ? 'timber' : 'hopper'));
  assert.ok(a.id && b.id && tr.id, JSON.stringify([a.why, b.why, tr.why])); w.orders.set(tr, [{ id: a.id, mode }, { id: b.id }]);
  for (const i of w.industries.list.values()) { i.level = 3; if (CARGO[i.type].make) i.stock = 400; } return { w, a, b, tr, d, mine: w.industries.get(0), works: w.industries.get(1) };
}
const run = (w, n, until) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const on = (w, tr) => w.gantry.onBoard(tr);

for (const type of ['coalmine', 'ironmine', 'sawmill']) test(`${type}: a train of eight wagons is filled and emptied to the last one, drawing forward`, () => {
  const { w, tr, works } = setup(type); let pulls = 0, was = 0; const step = w.step.bind(w); w.step = () => { step(); if (tr.pull > 0 && !(was > 0)) pulls++; was = tr.pull; assert.ok(!(tr.pull > 0 && tr.load)); };
  run(w, 12000, () => on(w, tr) > 159.99 && !tr.load); assert.ok(Math.abs(on(w, tr) - 160) < 1e-6, `${on(w, tr)} t at the first`); assert.ok(pulls >= 1 && pulls <= 3, `${pulls} times forward`);
  works.level = 3; const paid = w.money.total.freight; let most = 0; run(w, 20000, () => { most = Math.max(most, works.stock + works.iron); return on(w, tr) < 1e-6; });
  assert.ok(on(w, tr) < 1e-6, `${on(w, tr)} t left`); assert.ok(w.money.total.freight > paid && most > 20, `${w.money.total.freight} ${paid} ${most}`); assert.ok(pulls >= 2);
  run(w, 20000, () => on(w, tr) > 159.99); assert.ok(on(w, tr) > 159.99, 'and again, the other way round');
});

test('without track beyond the station the wagons in reach are served, and the train goes on, also with "Until full"', () => {
  const { w, tr } = setup('coalmine', 8, 2); run(w, 12000, () => on(w, tr) > 159.99 && !tr.load); const n = w.bulk.work(tr, w.stations.list.get(tr.orders[1].id)); assert.equal(n.length, 0);
  run(w, 9000, () => tr.load === tr.orders[1].id); run(w, 9000, () => !tr.load && !(tr.pull > 0)); const left = on(w, tr); assert.ok(left > 10 && left < 120, `${left} t stays on`);
  assert.ok(run(w, 9000, () => !w.trains.list.get(tr.id).station) < 9000, 'it leaves');
});

test('held up beyond the station it waits a while, then leaves with what it has', () => {
  const { w, tr, d, a } = setup('coalmine', 8); const b = w.trains.buy(d.id, 'tank', ['coach']); if (b.id) w.trains.sell?.(b.id);
  run(w, 5000, () => tr.load === a.id); w.trains.list.set(99, { ...structuredClone({ ...tr, orders: [], plan: null, job: new Map(), res: [] }), id: 99, wagons: [], len: 1.4, hold: true, load: 0, station: 0, path: [32, 33].map(x => ({ x, y: 20, p: tr.path.at(-1).p, s: tr.path.at(-1).s })), d: 1 }); w.trains.refreshOcc();
  run(w, 5000, () => tr.pull > 0); assert.ok(tr.pull > 0 && on(w, tr) > 40); assert.ok(run(w, 1000, () => tr.pull === -1) < 1000, 'given up'); run(w, 1500, () => !tr.load); const got = on(w, tr); run(w, 50, () => false); assert.equal(tr.load, 0); assert.equal(on(w, tr), got); assert.ok(got >= 60 && got < 160, `${got} t`);
  w.trains.list.delete(99); w.trains.refreshOcc(); run(w, 3000, () => !tr.station); assert.equal(tr.station, 0); assert.equal(tr.pull, 0, 'next time it may again');
});

test('a train that fits never draws forward; one without a route does', () => {
  const { w, tr } = setup('coalmine', 4); assert.equal(run(w, 6000, () => tr.pull > 0 || (on(w, tr) > 79.99 && !tr.load)) < 6000, true); assert.ok(!(tr.pull > 0));
  const o = setup('coalmine', 7); o.w.orders.set(o.tr, []); run(o.w, 12000, () => on(o.w, o.tr) > 139.99); assert.ok(on(o.w, o.tr) > 139.99, `${on(o.w, o.tr)}`);
});

test('saved while drawing forward it goes on the same; a v27 save has nobody drawing forward', () => {
  const { w, tr } = setup('coalmine'); run(w, 9000, () => tr.pull > 0 && tr.v > 1); assert.ok(tr.pull > 0); const s = JSON.parse(JSON.stringify(w.toSave())), q = World.fromSave(structuredClone(s), w.map);
  assert.ok(q.trains.list.get(tr.id).pull > 0); for (let i = 0; i < 2500; i++) { w.step(); q.step(); } assert.equal(q.hash(), w.hash()); assert.equal(q.gantry.onBoard(q.trains.list.get(tr.id)), on(w, tr));
  s.v = 27; for (const t of s.game.rail.trains.trains) delete t.pull; assert.equal(World.fromSave(s, w.map).trains.list.get(tr.id).pull, 0);
});
