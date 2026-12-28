// The wagons that left the game (PLAN §123): saves of v43 with all six of them, on a running train with people on board, on one in a depot,
// on trains being loaded and on a full one. tests/sim/wagons43: people (30 or more in first class, a train in a depot), timber (the crane
// has a bundle in its grab), hopper (coal is pouring).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { World } from '../../sim/world.js';
import { STOCK } from '../../sim/data.js';
import { TileMap } from '../../sim/map.js';
import { layPath } from '../../sim/track/lay.js';
import { held, plen } from '../../sim/rail/path.js';
import { swapWagons } from '../../sim/rail/oldwagons.js';
import { SAVE_VERSION } from '../../sim/save.js';

const read = n => JSON.parse(gunzipSync(readFileSync(new URL(`wagons43/${n}.json.gz`, import.meta.url))));
const tonnes = l => l.reduce((s, x) => s + (Array.isArray(x) ? x[0] : x.t), 0);
const GONE = ['first', 'longCoach', 'longFirst', 'brake', 'timber', 'hopper'];
const OLDLEN = { first: 1.85, longCoach: 2.7, longFirst: 2.7, brake: 1.85, timber: 1.35, hopper: 1.35 };
const lenOf = l => l.reduce((s, k) => s + (OLDLEN[k] ?? STOCK.wagons[k].parts[0].len) + STOCK.gap, 0);
const plenOf = t => t.path.slice(0, -1).reduce((s, q) => s + plen(q), t.d);
/** No two trains hold the same piece. */
function apart(w) { const by = new Map(); for (const t of w.trains.list.values()) for (const q of t.path.slice(held(t))) { const k = `${q.x},${q.y},${q.p}`; assert.ok(!by.has(k) || by.get(k) === t.id, `trains ${by.get(k)} and ${t.id} at ${k}`); by.set(k, t.id); } }

test('only a coach and one wagon for each kind of goods are left', () => {
  assert.deepEqual(Object.keys(STOCK.wagons), ['coach', 'longTimber', 'bigHopper', 'works']); assert.ok(SAVE_VERSION >= 44);
  for (const k of GONE) assert.ok(!STOCK.wagons[k], k);
});

for (const n of ['people', 'timber', 'hopper']) test(`a v43 save (${n}): every train has the new wagons, nothing touches, nothing is lost`, () => {
  const s = read(n), old = s.game.rail.trains.trains, w = World.fromSave(structuredClone(s)), T = w.trains.list;
  assert.deepEqual([T.get(5).wagons, T.get(6).wagons, T.get(7).wagons, T.get(8).wagons].map(l => l.join()), ['coach,coach,coach,coach', 'longTimber,longTimber,longTimber,coach', 'bigHopper,bigHopper,bigHopper', 'bigHopper']);
  for (const o of old) { const t = T.get(o.id), grew = lenOf(t.wagons) - lenOf(o.wagons); assert.ok(grew < 1.3, `${grew}`); const c = plenOf(t); assert.ok(c >= t.len - 0.05, `its path holds it: ${c} ${t.len}`); }
  apart(w);
  const had = s.game.wood.gantry.loads.reduce((m, [id, l]) => m + tonnes(l), 0); let has = 0; for (const t of T.values()) for (const [i, l] of w.gantry.loadsOf(t).entries()) { has += l.t; assert.ok(l.t <= (STOCK.wagons[t.wagons[i]].capacity || 0), 'no wagon holds more than it can'); }
  assert.equal(has, had, 'the goods are all still on the trains');
  const on = s.game.pax.riders.reduce((m, [, l]) => m + l.reduce((a, g) => a + g[0], 0), 0); let ride = 0; for (const id of T.keys()) ride += w.passengers.onBoard(id); assert.equal(ride, on, 'they all find a seat');
  // the difference: 800 + 1300 + 200 + 3000 for train 5 and 200 for the brake third of train 6 (people: 3000 + 200 for train 9 too), 4 t of iron for each long coach
  const more = n === 'people' ? [8700, 12] : [5500, 8]; assert.equal(w.money.cash - s.game.money.cash, more[0]); assert.equal(w.stores.have.iron - s.game.wood.stores.have.iron, more[1]);
  assert.deepEqual({ ...w.swapped, trains: w.swapped.trains.length }, { trains: old.length, paid: more[0], iron: more[1], off: [], stored: [] });
  const twin = World.fromSave(structuredClone(s)), again = World.fromSave(JSON.parse(JSON.stringify(w.toSave()))); assert.equal(twin.hash(), w.hash(), 'the same twice'); assert.equal(again.hash(), w.hash(), 'and after saving again'); assert.equal(again.swapped, undefined, 'told once');
  const went = new Set(), paid = w.money.total.freight; let max = 0;
  for (let i = 0; i < 9000; i++) { w.step(); if (i % 5 === 0) apart(w); for (const t of T.values()) { if (t.v > 1) went.add(t.id); max = Math.max(max, ...w.gantry.loadsOf(t).map(l => l.t)); } w.money.cash = Math.max(w.money.cash, 1e4); }
  assert.ok([5, 6, 7, 8].every(id => went.has(id)), `they run (${[...went]})`); assert.ok(max <= 40 + 1e-6); assert.ok(w.money.total.freight > paid, 'and bring goods');
  assert.deepEqual(w.stuck.list.map(a => [a.kind, a.ids, a.behind]), n === 'people' ? [['held', [9], [5]]] : []);      // 9 stands on the line, stopped by hand, and 5 turns back for it again and again: told of since PLAN §124
});

test('people beyond the new seats get off without paying; a load that has no room goes into the stores', () => {
  const s = read('people'), t = s.game.rail.trains.trains.find(t => t.id === 5), r = s.game.pax.riders.find(r => r[0] === 5)[1]; t.wagons = ['longCoach', 'longCoach']; r.length = 1; r[0][0] = 110; r[0][1] = 0;
  const w = World.fromSave(s); assert.equal(w.passengers.onBoard(5), 64); assert.equal(w.money.cash - s.game.money.cash, 2600 + 3000 + 400);
  const h = read('hopper'), l = h.game.wood.gantry.loads.find(l => l[0] === 7)[1]; h.game.rail.trains.trains.find(t => t.id === 7).wagons = ['hopper', 'hopper', 'hopper', 'hopper', 'coach']; l.splice(0, 5, [20, 9, 5, 'coal'], [5, 8, 5, 'iron'], [0, 0, 0, ''], [10, 9, 6, 'iron'], [0, 0, 0, '']);
  const v = World.fromSave(h); assert.deepEqual(v.gantry.loadsOf(v.trains.list.get(7)).map(q => [q.t, q.k]), [[20, 'coal'], [10, 'iron'], [0, '']]); assert.equal(v.stores.have.iron - h.game.wood.stores.have.iron, 5 + 8); assert.equal(v.trains.list.get(7).wagons.join(), 'bigHopper,bigHopper,coach');
});

test('which wagons become which', () => {
  const of = (...k) => { const q = swapWagons(k, k.map((_, i) => [i + 1, i, 0, ''])); return [q.wagons.join(), q.loads.map(l => l[0]).join(), q.to.join(), q.grown.join()]; };
  assert.deepEqual(of('timber', 'coach', 'timber', 'hopper', 'timber'), ['longTimber,coach,bigHopper,longTimber', '4,2,4,5', '0,1,0,2,3', '2,3']);
  assert.deepEqual(of('brake', 'works', 'bigHopper'), ['coach,works,bigHopper', '1,2,3', '0,1,2', '']); assert.deepEqual(swapWagons(['coach', 'longTimber'], []), { same: true });
});

test('a short wagon left over, and no room for a long one: taken off and paid back; its only one: the train goes into storage, whole', () => {
  for (const [wagons, depots, keep] of [[['coach', 'hopper'], 1, 'coach'], [['hopper'], 2, 'bigHopper'], [['hopper'], 1, '']]) {
    // a train at the end of its line, its tail against the buffers, and out of the depot there
    const map = new TileMap(96, 48); map.heights.fill(4); map.sites = { villages: [], industries: [] }; const a = new World('tight', { map }); layPath(a.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '40S'); layPath(a.track, { x: 5, y: 30, side: 2, h: 0, z: 16 }, '40S');
    const d = a.stations.addDepot(5, 20), tr = a.trains.buy(d.id, 'tank', wagons.map(k => (k === 'hopper' ? 'bigHopper' : k))); assert.ok(tr.id); const [x0, x1] = [a.stations.addDepot(5, 30), a.stations.depots.get(d.id)]; a.stations.depots.delete(x1.id); if (depots < 2) a.stations.depots.delete(x0.id);
    const s = JSON.parse(JSON.stringify(a.toSave())); s.v = 43; const t = s.game.rail.trains.trains[0]; t.wagons = wagons; t.d -= 0.65; assert.ok(t.d > 0); s.game.wood.gantry.loads = [[tr.id, wagons.map(k => (k === 'hopper' ? [20, 1, 0, 'iron'] : [0, 0, 0, '']))]];
    const w = World.fromSave(s, map), n = w.trains.get(tr.id), iron = w.stores.have.iron - a.stores.have.iron, cash = w.money.cash - a.money.cash;
    assert.equal(n.wagons.join(), keep); assert.deepEqual(w.swapped.off, keep === 'bigHopper' ? [] : [n.name]); assert.deepEqual([cash, iron, w.swapped.iron], keep === 'bigHopper' ? [0, 0, 0] : [2200, 28, 8], `${wagons}`);
    if (keep === 'bigHopper') { assert.ok(w.storage.has(n)); assert.deepEqual(w.swapped.stored, [n.name]); assert.equal(w.stations.depots.get(n.depot).y, 30); assert.equal(w.gantry.onBoard(n), 20); } else assert.equal(w.gantry.onBoard(n), 0);
    if (w.storage.has(n)) { w.storage.send(n); w.step(); const o = w.trains.list.get(n.id); assert.ok(o && w.gantry.onBoard(o) === 20, 'it comes out whole'); assert.ok(plenOf(o) >= o.len - 1e-6); } else { const len = plenOf(n); assert.ok(len >= n.len - 1e-6, `${len} ${n.len}`); } for (let i = 0; i < 300; i++) w.step(); assert.equal(World.fromSave(JSON.parse(JSON.stringify(w.toSave())), map).hash(), w.hash());
  }
});

test('Clone, Change wagons and undo on such trains', () => {
  const w = World.fromSave(read('people')), T = w.trains; w.money.cash = 1e5; w.stores.have.iron = 500; assert.ok(T.inDepot(T.list.get(9))); assert.equal(T.list.get(9).wagons.join(), 'coach,longTimber,coach');
  const r = T.recompose(9, ['coach', 'longTimber']); assert.equal(r.cost, -1200, r.why); assert.equal(T.list.get(9).wagons.length, 2);
  const d = w.stations.depots.get(T.list.get(9).depot); assert.ok(T.sell(9)); w.orders.set(T.list.get(6), T.list.get(6).orders); T.list.get(6).depot = d.id;
  const c = T.clone(6); assert.ok(c.id, c.why); assert.equal(c.wagons.join(), 'longTimber,longTimber,longTimber,coach'); apart(w);
  const cars0 = [...T.list.values()].map(t => t.wagons.join()), cash = w.money.cash, at = w.track.export(), e = [...w.graph.edges.values()].sort((p, q) => q.len - p.len)[0], free = e.pieces.find(([x, y]) => !w.trains.occupied(x, y) && !w.track.spanAt(x, y) && !w.stations.stationAt(x, y) && !w.stations.depotAt(x, y));
  assert.ok(w.builder.demolish(free[0], free[1]) >= 0); assert.notDeepEqual(w.track.export(), at); w.builder.undo(); assert.deepEqual(w.track.export(), at); assert.equal(w.money.cash, cash); assert.deepEqual([...T.list.values()].map(t => t.wagons.join()), cars0);
});

test('the message is told once a game, first, and nothing pushes it away', async () => {
  const { Once, Teller } = await import('../../ui/teller.js'), told = [], t = new Teller(m => told.push(m.kind)), o = new Once(), w = World.fromSave(read('timber'));
  t.tell({ kind: 'trouble', text: 'x' }, 0); for (const m of o.look(w)) t.tell(m, 0); t.tick(0); assert.deepEqual(told, ['swapped']);
  t.tell({ kind: 'trouble', text: 'y' }, 1); t.tick(9000); assert.deepEqual(told, ['swapped']); assert.equal(o.look(w).length, 0);
  assert.equal(o.look(World.fromSave(JSON.parse(JSON.stringify(w.toSave())))).length, 0, 'saved in the new form it is not told again');
});
