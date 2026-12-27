// Goods at their stations (H1, PLAN §41): the woods that feed a sawmill, stock with a top that drops when nobody
// collects, wagons partly and wholly loaded, the time a wagon takes, pay by tonnes and distance, saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO, STOCK } from '../../sim/data.js';
import { woodPay, haulPay } from '../../sim/rail/gantry.js';
import { TICKS_PER_DAY } from '../../sim/clock.js';

const KINDS = { sawmill: ['workshop', 'wood', 'longTimber'], coalmine: ['factory', 'bulk', 'bigHopper'], ironmine: ['factory', 'bulk', 'bigHopper'] };
/** A line from an industry in the west to the place that takes its goods in the east; trees: how many stand around it (3 a tile, kind). */
function setup(type = 'sawmill', { trees = 2000, kind = 0, L = 80 } = {}) {
  const map = new TileMap(L + 48, 48), [to, cls, wagon] = KINDS[type]; map.heights.fill(4);
  map.sites = { villages: [], industries: [{ id: 0, type, x: 14, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [14, 20, 21, 20] }, { id: 1, type: to, x: L - 8, y: 17, w: 10, h: 4, rot: 0, z: 4, track: [L - 8, 20, L + 1, 20] }] };
  let left = trees; for (let y = 5; y < 33 && left; y++) for (let x = 2; x < 34 && left; x++) if (y < 16 || y > 21) { const n = Math.min(3, left); map.flags[y * map.w + x] = n << FLAG.treeShift | kind << FLAG.kindShift; left -= n; }
  assert.equal(left, 0, 'room for the trees'); const w = new World('cargo', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, `${L + 4}S`);
  w.passengers.carried = 200; w.industries.wood = 200; w.money.cash = 1e6; w.stores.have.iron = 500;
  const d = w.stations.addDepot(5, 20), a = w.stations.add(16, 20, 0, cls), b = w.stations.add(L - 4, 20, 0, cls); assert.ok(d.id && a.id && b.id, `${d.why} ${a.why} ${b.why}`);
  return { w, d, a, b, wagon, ind: w.industries.get(0) };
}
const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; }, days = (w, n) => run(w, n * TICKS_PER_DAY);
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} and ${b}`);

test('the woods around feed a sawmill: more trees, more logs; bushes and woods far away do not count', () => {
  const at = (trees, kind) => { const { w, ind } = setup('sawmill', { trees, kind }); return { ...w.industries.woods(ind), rate: w.industries.rate(ind) }; }, C = CARGO.woods, make = CARGO.sawmill.make;
  for (const kind of [0, 1, 3]) { const q = at(C.trees, kind); assert.equal(q.trees, C.trees); near(q.f, 1); near(q.rate, make); }
  near(at(C.trees * 0.7).rate, make * 0.7); assert.equal(at(0).f, C.min); assert.equal(at(C.trees, 2).f, C.min, 'bushes');
  const gone = setup(); gone.w.map.sites.industries = []; assert.equal(gone.w.industries.woods(gone.ind).f, 1, 'without a place on the map'); days(gone.w, 1);
  const { w, ind } = setup(), f = w.industries.woods(ind).f; w.map.setFlags(60, 10, 3 << FLAG.treeShift); assert.equal(w.industries.woods(ind).f, f, 'too far');
  layPath(w.track, { x: 2, y: 10, side: 2, h: 0, z: 16 }, '30S'); assert.ok(w.industries.woods(ind).trees < C.trees - 80, 'track takes trees'); assert.ok(w.industries.rate(ind) < make);
  const s0 = ind.stock; days(w, 2); near(ind.stock, s0 + 2 * w.industries.rate(ind), 'two days of logs');
});

test('generated worlds: the woods of a sawmill are about what it needs, more with the Forests slider', () => {
  for (const seed of ['d1', 's1']) { const w = new World(seed, { size: 256 }), ind = [...w.industries.list.values()].find(i => i.type === 'sawmill'), { f } = w.industries.woods(ind); assert.ok(f > 0.7 && f < 1.3, `${seed}: ${f}`); }
});

test('stock fills to its top while collected from, and drops to what it began with when nobody comes', () => {
  for (const type of Object.keys(KINDS)) {
    const { w, ind } = setup(type), C = CARGO[type], N = CARGO.neglect; let top = 0; ind.stock = 0;
    run(w, N.days * TICKS_PER_DAY, () => { top = Math.max(top, ind.stock); return false; }); assert.ok(top > C.cap * 0.85 && top <= w.industries.cap(ind) + 1e-6, `${type} fills up (${top})`); assert.equal(w.industries.neglected(ind), false);
    let last = ind.stock; for (let d = 0; d < 4; d++) { days(w, 1); assert.ok(ind.stock < last && last - ind.stock < C.cap * 0.1 + (C.skip || 0) || d === 0, `${type} drops slowly (${last} → ${ind.stock})`); last = ind.stock; } assert.equal(w.industries.neglected(ind), true);
    days(w, 60); assert.ok(ind.stock >= C.start - 1e-6 && ind.stock <= C.start + C.make, `${type} keeps its first stock (${ind.stock})`);
    if (type === 'sawmill') w.industries.take(ind); else w.industries.draw(ind, 5);
    assert.equal(w.industries.neglected(ind), false); const s = ind.stock; days(w, 3); assert.ok(ind.stock > s + C.make, 'a train came: it fills again');
  }
});

test('partly loaded trains leave after waiting; "Until full" waits for the last tonne', () => {
  for (const type of Object.keys(KINDS)) for (const mode of ['auto', 'full']) {
    const { w, d, a, b, wagon, ind } = setup(type), tr = w.trains.buy(d.id, 'tank', [wagon, wagon, wagon]), room = 3 * STOCK.wagons[wagon].capacity; w.orders.set(tr, [{ id: a.id, mode }, { id: b.id }]);
    run(w, 5000, () => tr.load === a.id); assert.equal(tr.load, a.id); ind.stock = 25; ind.prog = 0; const rate = w.industries.rate; w.industries.rate = () => 0; w.industries.work = () => {};   // nothing new for now
    run(w, 6000, () => tr.station !== a.id && w.gantry.onBoard(tr) > 0); const t = w.gantry.onBoard(tr);
    if (mode === 'auto') { assert.ok(tr.station !== a.id, 'it left'); near(t, wagon === 'longTimber' ? 20 : 25, `${type} takes what there is`); near(t + ind.stock, 25, 'nothing lost'); continue; }
    assert.equal(tr.station, a.id, `${type} still waits`); assert.ok(t < room); w.industries.rate = rate; delete w.industries.work; ind.stock = 60;
    run(w, 6000, () => tr.station !== a.id); near(w.gantry.onBoard(tr), room, `${type} full`);
  }
});

test('loading takes time per wagon', () => {
  for (const type of Object.keys(KINDS)) {
    const time = n => { const { w, d, a, wagon, ind } = setup(type), tr = w.trains.buy(d.id, 'tank', Array(n).fill(wagon)); ind.stock = 160; run(w, 5000, () => tr.load === a.id); return run(w, 9000, () => !tr.load); };
    const one = time(1), three = time(3); assert.ok(one > 60 && three > one * 2 && three < one * 4.5, `${type}: ${one} and ${three} steps`);
  }
});

test('pay is by tonnes and distance', () => {
  const s = x => ({ x, y: 0, len: 4, axis: 0, tracks: [0], side: -1 }), T = 1500;
  for (const pay of [(d, t) => woodPay(s(0), s(d), t, T * d / 50), ...['coal', 'iron'].map(k => (d, t) => haulPay(k, s(0), s(d), t, T * d / 50))]) { const p = pay(50, 20); assert.ok(p > 0); assert.ok(Math.abs(pay(50, 40) / p - 2) < 0.02, 'twice the tonnes'); assert.ok(Math.abs(pay(100, 20) / p - 2) < 0.1, 'twice as far'); }
});

test('kept in a save; a v26 save counts every industry as just collected from', () => {
  const { w, ind } = setup('coalmine'); days(w, CARGO.neglect.days + 4); const s = JSON.parse(JSON.stringify(w.toSave())), o = World.fromSave(s, w.map); assert.equal(o.industries.get(0).idle, ind.idle); days(w, 3); days(o, 3); assert.equal(o.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(s)); old.v = 26; old.game.wood.industries = old.game.wood.industries.map(i => i.slice(0, 6)); const p = World.fromSave(old, w.map); assert.equal(p.industries.get(0).idle, 0); assert.equal(p.industries.get(0).stock, s.game.wood.industries[0][1]);
  s.game.wood.industries[0][6] = 'x'; assert.throws(() => World.fromSave(s, w.map), /damaged/);
});
