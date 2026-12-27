// Routes (PLAN §21.3, §26.5): the shortest way through junctions, turning round at line ends and in
// stations, a stop list run twice, passing other stations, stop modes, Go to depot, blocked and lost
// trains, saves in the middle of a route.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { findWay } from '../../sim/rail/wayfind.js';
import { MODES } from '../../sim/rail/orders.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
/** A main line along y = 20 from x = 5 to 105 with a branch off to the south-east at x = 40, running on along y = 35. */
function setup(size = 128, sites = { villages: [], industries: [] }) {
  const map = new TileMap(size, 64); map.heights.fill(4); map.sites = sites;
  const w = new World('routes', { map }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e5 });
  layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '101S');
  const lay = (x, y, h, moves) => layPath(w.track, { x, y, side: 2, h, z: 16 }, moves);
  const d = w.stations.addDepot(5, 20);
  return { w, d, lay };
}
/** The branch: from (40, 20) right and down to y = 35, then on east; its track pieces are found by walking. */
function withBranch() {
  const s = setup(), { w } = s;
  s.lay(40, 20, 0, 'R 28S S L 40S');
  let end = null; for (const n of w.graph.nodes.values()) if (n.kind === 'end' && n.y > 25) end = n;
  s.branchY = end.y; s.branchX = end.x;
  return s;
}
/** The stations a train calls at, in order, over n steps. */
function calls(w, tr, n) {
  const out = [], f = w.trains.callAt.bind(w.trains); let last = 0;
  w.trains.callAt = (t, s) => { if (t.id === tr.id && (s.id !== last || !t.calling)) { out.push(s.id); last = s.id; } return f(t, s); };
  run(w, n); w.trains.callAt = f;
  return out.filter((id, i) => id !== out[i - 1]);
}
const orders = (...ids) => ids.map(id => (Array.isArray(id) ? { id: id[0], mode: id[1] } : { id, mode: 'auto' }));

test('through a junction to a station on either branch, whatever the switch was set to', () => {
  const { w, d, branchY, branchX } = withBranch();
  const main = w.stations.add(80, 20, 4), side = w.stations.add(branchX - 10, branchY, 4);
  assert.ok(main.id && side.id, `${main.why} ${side.why}`);
  const tr = w.trains.buy(d.id, 'tank', ['coach']);
  for (const s of [main, side]) {
    const way = findWay(w, tr, w.orders.goals(tr, s.id));
    assert.ok(way && way.turns.size === 1 && !way.turnNow, 'one switch to set');
  }
  w.orders.set(tr, orders(side.id, main.id));
  const seen = calls(w, tr, 9000);
  assert.deepEqual(seen.slice(0, 4), [side.id, main.id, side.id, main.id], 'the list run twice');
});

test('the shorter of two ways, and the other when a train stands on it', () => {
  const { w, d, lay } = setup();
  lay(30, 20, 0, 'R 7S L 20S L 7S R');                      // a loop: out at x = 30 and back in further on
  const s = w.stations.add(95, 20, 4), tr = w.trains.buy(d.id, 'tank', []);
  const way = findWay(w, tr, w.orders.goals(tr, s.id));
  const straight = way.edges.every(([e]) => e.pieces.every(([, y]) => y === 20));
  assert.ok(straight, 'straight on');
  const other = w.trains.buy(d.id, 'tank', []);
  assert.equal(other.why, 'depotBusy');
  Object.assign(tr, { hold: false }); run(w, 5000, () => tr.path.at(-1).x > 36 && tr.path[0].x > 34); tr.hold = true; run(w, 200);
  const b = w.trains.buy(d.id, 'tank', []), round = findWay(w, b, w.orders.goals(b, s.id), { avoid: true });
  assert.ok(round && round.edges.some(([e]) => e.pieces.some(([, y]) => y !== 20)), 'round it');
});

test('turns round where the line ends or in the station, passes stations not on its list', () => {
  const { w, d } = setup();
  const a = w.stations.add(20, 20, 4), mid = w.stations.add(50, 20, 4), b = w.stations.add(80, 20, 4);
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  w.orders.set(tr, orders(a.id, b.id));
  let far = 0; const seen = calls(w, tr, 4000); run(w, 4000, () => { far = Math.max(far, tr.path.at(-1).x); return false; });
  assert.ok(seen.length >= 3 && !seen.includes(mid.id), `calls ${seen}`);
  assert.ok(far <= 84, `turns round in the station, not at the far end (x ${far})`);
});

test('without a route a train runs to the end of the line and calls everywhere', () => {
  const { w, d } = setup(), ids = [20, 50, 80].map(x => w.stations.add(x, 20, 4).id), tr = w.trains.buy(d.id, 'tank', []);
  assert.deepEqual(calls(w, tr, 3500).slice(0, 4), [...ids, ids[2], ids[1]].filter((x, i, a) => x !== a[i - 1]));
});

const MINE = (type, x) => ({ type, x, y: 17, w: 10, h: 4, rot: 0, z: 4, track: [x, 20, x + 9, 20] });
function works() {
  const s = setup(128, { villages: [], industries: [{ id: 0, ...MINE('coalmine', 20) }, { id: 1, ...MINE('factory', 80) }] });
  s.w.industries.wood = 1e3;
  s.mine = s.w.stations.add(22, 20, 0, 'bulk'); s.fac = s.w.stations.add(82, 20, 0, 'bulk');
  return s;
}
test('stop modes: wait until full, only unload, neither', () => {
  assert.deepEqual(MODES, ['auto', 'full', 'unload', 'none', 'pass']);
  const at = mode => {
    const { w, d, mine, fac } = works(), tr = w.trains.buy(d.id, 'tank', ['bigHopper']);
    w.industries.get(0).stock = 10;
    w.orders.set(tr, [{ id: mine.id, mode }, { id: fac.id, mode: 'auto' }]);
    run(w, 20000, () => tr.at === 1 && !tr.load && tr.v > 1);
    return Math.round(w.gantry.onBoard(tr));
  };
  assert.equal(at('full'), 40, 'full: waits for the mine'); assert.equal(at('unload'), 0); assert.equal(at('none'), 0);
  const { w, d, mine, fac } = works(), tr = w.trains.buy(d.id, 'tank', ['bigHopper']);
  w.orders.set(tr, [{ id: mine.id, mode: 'auto' }, { id: fac.id, mode: 'none' }]);
  run(w, 5000, () => tr.at === 0 && tr.station === fac.id && !tr.calling);
  assert.equal(Math.round(w.gantry.onBoard(tr)), 40, 'a factory passed over keeps the load on');
});

test('Go to depot: into storage in the nearest, and stays; sold only there; out again it goes on', () => {
  const { w, d } = setup(), a = w.stations.add(50, 20, 4), b = w.stations.add(80, 20, 4); let tr = w.trains.buy(d.id, 'tank', ['coach']);
  w.orders.set(tr, orders(a.id, b.id)); run(w, 1200);
  assert.equal(w.trains.sell(tr.id), false, 'not out on the line');
  w.orders.toDepot(tr); run(w, 6000, () => w.storage.has(tr));
  assert.ok(w.storage.has(tr) && w.trains.inDepot(tr), 'in the depot'); run(w, 300); assert.ok(w.storage.has(tr), 'and stays'); w.storage.send(tr); run(w, 10); assert.ok(w.trains.list.has(tr.id)); tr = w.trains.get(tr.id);
  run(w, 3000, () => tr.station === a.id); assert.equal(tr.station, a.id, 'Go: on with the route');
  tr.wear = 0.7; const iron = w.stores.have.iron; run(w, 12000, () => tr.wear < 0.1);
  assert.ok(tr.wear < 0.1 && w.stores.have.iron < iron, 'a worn engine goes for its overhaul by itself'); run(w, 6000, () => tr.station === b.id);
  assert.equal(tr.station, b.id, 'and goes on');
  w.orders.toDepot(tr); run(w, 6000, () => w.storage.has(tr)); assert.ok(w.trains.sell(tr.id)); assert.equal(w.trains.all().length, 0);
});

test('no way: lost until there is one; a station taken away leaves the list', () => {
  const { w, d, lay } = setup(), a = w.stations.add(50, 20, 4);
  lay(20, 40, 0, '30S'); const b = w.stations.add(30, 40, 4), tr = w.trains.buy(d.id, 'tank', []);
  w.orders.set(tr, orders(a.id, b.id)); run(w, 4000);
  assert.ok(tr.lost && tr.v === 0, 'it waits');
  w.orders.set(tr, orders(b.id, a.id)); assert.equal(tr.lost, false);
  w.stations.remove(b.id); assert.deepEqual(tr.orders.map(o => o.id), [a.id]);
  run(w, 4000, () => tr.station === a.id); assert.equal(tr.station, a.id);
});

test('two trains meeting on one line do not wait for ever', () => {
  const { w, d } = setup(), a = w.stations.add(20, 20, 4), b = w.stations.add(80, 20, 4), e = w.stations.addDepot(105, 20);
  const t1 = w.trains.buy(d.id, 'tank', ['coach']), t2 = w.trains.buy(e.id, 'tank', ['coach']);
  w.orders.set(t1, orders(b.id, a.id)); w.orders.set(t2, orders(a.id, b.id));
  let n = 0; const f = w.trains.callAt.bind(w.trains); w.trains.callAt = (t, s) => { n++; return f(t, s); };
  run(w, 12000); assert.ok(n >= 4, `${n} calls`);
});

test('a route is kept in the save, in the middle of the way', () => {
  const { w, d, branchY, branchX } = withBranch(), main = w.stations.add(80, 20, 4), side = w.stations.add(branchX - 10, branchY, 4);
  const tr = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(tr, orders([side.id, 'none'], main.id)); run(w, 150);
  for (let k = 0; k < 4; k++) {
    const again = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
    assert.equal(again.hash(), w.hash()); run(w, 900); run(again, 900); assert.equal(again.hash(), w.hash(), `part ${k}`);
  }
  assert.deepEqual(w.trains.clone(tr.id).why ? [] : [...w.trains.list.values()].map(t => t.orders.length), w.trains.list.size > 1 ? [2, 2] : []);
  const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 12;
  for (const t of old.game.rail.trains.trains) for (const k of ['orders', 'at', 'calling', 'depotRun', 'turns', 'lost']) delete t[k];
  assert.deepEqual(World.fromSave(old, w.map).trains.list.get(tr.id).orders, []);
});

test('the whole round: every edge it uses, and stops it cannot reach', () => {
  const { w, d, lay } = setup(), a = w.stations.add(20, 20, 4), b = w.stations.add(80, 20, 4), tr = w.trains.buy(d.id, 'tank', []);
  w.orders.set(tr, orders(a.id, b.id));
  assert.equal(w.orders.round(tr).edges.size, 1); assert.deepEqual(w.orders.round(tr).missing, []);
  lay(20, 40, 0, '30S'); const c = w.stations.add(30, 40, 4); w.orders.set(tr, orders(a.id, c.id, b.id));
  assert.deepEqual(w.orders.round(tr).missing, [1]);
});
