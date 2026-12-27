// Station ratings and the ways people walk (F3, PLAN §36).
import { oldTrain } from './oldworks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { RATINGS, CARGO, STATION_CLASSES } from '../../sim/data.js';
import { TICKS_PER_DAY } from '../../sim/clock.js';
import { servedLevel } from '../../sim/rail/stationnames.js';
import { newLanes } from '../../sim/rail/stationtracks.js';
import { bridgeOf } from '../../sim/rail/footbridge.js';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { wayTo, onWay, wayLength, platformsOf, stairsOf, walkersAt } = await import('../../render/walkers.js');

const days = (w, n) => { for (let i = 0; i < n * TICKS_PER_DAY; i++) w.step(); };
/** Two villages `len` tiles apart with a station each, a depot, and trains if wanted. */
function line(len = 100, wagons = ['coach', 'coach'], trains = 1) {
  const map = new TileMap(Math.ceil((len + 40) / 16) * 16, 48); map.heights.fill(4);
  map.sites = { villages: [15, len - 3].map((cx, id) => ({ id, x: cx - 7, y: 14, w: 15, h: 15, cx, cy: 21, built: 6, name: `V${id}` })), industries: [] };
  const w = new World('ratings', { map }); layPath(w.track, { x: 5, y: 10, side: 2, h: 0, z: 16 }, `${len + 6}S`); w.money.cash = 1e6;
  const d = w.stations.addDepot(5, 10), a = w.stations.add(12, 10, 4), b = w.stations.add(len + 2, 10, 4), tr = trains ? (wagons[0] === 'works' ? oldTrain(w, d.id) : w.trains.buy(d.id, 'tank', wagons)) : null;
  return { w, d, a, b, tr };
}

test('a well-served station rises and gets more passengers; a neglected one drops and gets fewer', () => {
  const { w, a, tr } = line(), base = w.passengers.rateAt(a.id);
  assert.equal(w.ratings.of(a.id), RATINGS.start); days(w, 40);
  const good = w.ratings.of(a.id); assert.ok(good > 60, `served: ${good}`); assert.ok(w.passengers.rateAt(a.id) > base * 1.05);
  tr.hold = true; days(w, 60);
  const bad = w.ratings.of(a.id); assert.ok(bad < 25, `neglected: ${bad}`); assert.ok(w.passengers.rateAt(a.id) < base * 0.8);
  assert.ok(['calls', 'wait'].includes(w.ratings.weakest(a)));
  tr.hold = false; days(w, 40); assert.ok(w.ratings.of(a.id) > bad + 20, 'and it recovers');
});

test('no train yet, no rating: it stays at the start; a goods or works train does not count', () => {
  const { w, a } = line(60, ['works']); days(w, 30);
  assert.equal(w.ratings.list.size, 0); assert.equal(w.ratings.of(a.id), RATINGS.start); assert.equal(w.ratings.factor(a.id), 1);
});

test('it moves at most a step a day, and every part pulls its own way', () => {
  const { w, a } = line(); days(w, 20); let was = w.ratings.of(a.id);
  for (let i = 0; i < 20; i++) { days(w, 1); const r = w.ratings.of(a.id); assert.ok(Math.abs(r - was) <= RATINGS.step + 1e-9); was = r; }
  Object.assign(w.passengers.waiting.get(a.id), { n: 5, wait: 1 }); const q = w.ratings.list.get(a.id), t = () => w.ratings.target(a), base = t(), less = (o, k, v) => { const old = o[k]; o[k] = v; const r = t(); o[k] = old; assert.ok(r < base, `${k}: ${r} < ${base}`); };
  less(q, 'gap', 40); less(q, 'kmh', 5); less(q, 'first', w.tick); less(a, 'cls', 'halt'); less(w.passengers.waiting.get(a.id), 'wait', 25); less(w.passengers.waiting.get(a.id), 'n', 60);
  for (const cls in STATION_CLASSES) assert.ok(RATINGS.parts.class[cls] >= 0, cls);
  assert.equal(Object.values(RATINGS.parts).reduce((s, p) => s + p.weight, 0), 100);
});

test('how long people wait: it grows while nobody comes for them and falls when a train takes them', () => {
  const { w, a } = line(60, null, 0); days(w, 2); const two = w.passengers.waitAt(a.id); days(w, 2);
  assert.ok(two > 0.5 && two < 1.5, `${two}`); assert.ok(w.passengers.waitAt(a.id) > two + 0.5);
  w.passengers.waiting.get(a.id).n = 0; days(w, 1); assert.ok(w.passengers.waitAt(a.id) < 1);
});

test('a sawmill makes more for a well-rated station, less for a poor one', () => {
  const map = new TileMap(64, 48); map.heights.fill(4); map.sites = { villages: [], industries: [{ id: 0, type: 'sawmill', x: 20, y: 11, w: 5, h: 4, track: [20, 10, 24, 10] }] };
  for (let i = 0; i < CARGO.woods.trees; i++) map.flags[Math.floor(i / 29) % 27 * 64 + 8 + i % 29] += 1 << FLAG.treeShift;      // the woods it needs, at most 3 a tile
  const w = new World('goods', { map }), ind = w.industries.get(0), make = CARGO.sawmill.make; assert.equal(w.industries.rate(ind), make);
  w.stations.list.set(7, { id: 7, ind: 0, cls: 'wood' }); assert.equal(w.industries.rate(ind), make, 'not served yet');
  for (const [r, f] of [[100, 1 + RATINGS.goods], [50, 1], [0, 1 - RATINGS.goods]]) { w.ratings.list.set(7, { r, first: 0, last: 0, gap: null, kmh: null }); assert.equal(w.industries.rate(ind), make * f); }
});

test('kept in a save; a v21 save starts without ratings', () => {
  const { w } = line(); days(w, 15); const save = JSON.parse(JSON.stringify(w.toSave())), w2 = World.fromSave(save, w.map);
  assert.deepEqual(w2.ratings.export(), w.ratings.export()); assert.ok(w.ratings.list.size === 2); days(w, 10); days(w2, 10); assert.equal(w2.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(save)); old.v = 21; delete old.game.pax.ratings; old.game.pax.waiting = old.game.pax.waiting.map(q => q.slice(0, 3));
  const w3 = World.fromSave(old, w.map); assert.equal(w3.ratings.list.size, 0); days(w3, 12); assert.equal(w3.ratings.list.size, 2); assert.ok(Number.isFinite(w3.ratings.export()[0][1]));
  const broken = JSON.parse(JSON.stringify(save)); broken.game.pax.ratings[0][1] = 'x'; assert.throws(() => World.fromSave(broken, w.map), /damaged/);
});

test('the building follows the largest village it serves', () => {
  const { w, a } = line(60, null, 0), v = w.map.sites.villages[0];
  for (const l of [0, 1, 2, 3]) { v.level = l; assert.equal(servedLevel(w, a), l); }
});

test('people walk to every platform of every kind of station without a jump, never over a track but by the bridge', () => {
  let n = 0;
  for (const cls of ['halt', 'station', 'junction', 'grand']) for (const len of [2, 4, 9, 14]) for (const side of [-1, 1]) for (const dir of [-1, 1]) for (const adds of [[], [1], [2], [1, 2], [2, 1], [1, 2, 2, 2]]) for (const conc of [0, -1, 1]) for (const where of [0, 1, 2, 3]) {
    if (cls === 'halt' && (adds.length || conc)) continue;
    let s = { cls, name: 'A', axis: 0, x: 0, y: 0, len, side, tracks: [0], conc }; for (const k of adds) s = { ...s, tracks: [...s.tracks, ...newLanes(s, dir, k)] };
    s.site = [null, { a: 0, n: Math.max(1, len - 2), side, stair: false, head: 0 }, { a: 0, n: Math.max(1, len - 2), side: -side, stair: true, head: 0 }, { a: 0, n: 1, side, stair: false, head: conc }][where];
    if ((where === 2 && (conc || adds.length === 0 || cls === 'grand')) || (where === 3 && !conc)) continue;
    const ps = platformsOf(s), br = bridgeOf(s), st = stairsOf(s); assert.equal(!!br, !!st); assert.ok(ps.length);
    for (const p of ps) {
      const u = 6, way = wayTo(s, p, u), name = JSON.stringify([s, p, way]); n++;
      assert.ok(way.length >= 2 && way.flat().filter(x => typeof x === 'number').every(Number.isFinite), name);
      const end = way.at(-1); assert.deepEqual(end.slice(0, 2), [u, p.v], name);
      for (let k = 1; k < way.length; k++) {
        const [u0, v0, z0] = way[k - 1], [u1, v1, z1, under] = way[k]; if (under) continue;
        assert.ok(Math.abs(z1 - z0) <= 1.1 * Math.hypot(u1 - u0, v1 - v0) + 0.01, `too steep ${name}`);
        if (z0 < 20 || z1 < 20) for (const o of s.tracks) { const c = o * 16 + 8, over = (v0 - c) * (v1 - c) < 0; assert.ok(!over || (s.conc && (u0 < 0 || u0 > len * 16)), `over track ${o} ${name}`); }
      }
      const L = wayLength(way); for (let d = 0; d <= L; d += 5) { const q = onWay(way, d); if (q) assert.ok(Number.isFinite(q.u + q.v + q.z)); }
    }
  }
  assert.ok(n > 1000); assert.equal(walkersAt(0), 0); assert.ok(walkersAt(15) > 5 && walkersAt(1e4) <= 40);
});
