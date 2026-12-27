// Villages by level and houses that make way for track (G1, PLAN §37).
import test from 'node:test';
import assert from 'node:assert/strict';
import { asOld } from './oldgame.js';
import { World } from '../../sim/world.js';
import { FLAG, GROUND } from '../../sim/map.js';
import { VILLAGES as C } from '../../sim/data.js';
import { villageLevel, CITY } from '../../sim/villages.js';
import { siteAll } from '../../sim/rail/stationsite.js';
import { layPath } from '../../sim/track/lay.js';

const world = (seed = 'g1', size = 256) => { const w = new World(seed, { size }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e6, iron: 1e6, coal: 1e6 }); return w; };
const roads = m => { let n = 0; for (const g of m.ground) if (g === GROUND.lane || g === GROUND.street) n++; return n; };
/** Every rule a village's buildings keep. */
function check(w, v) {
  const m = w.map, seen = new Set();
  for (const o of w.villages.houses(v)) {
    const K = C.kinds[o.kind]; assert.ok(o.v < K.looks); assert.deepEqual(o.rot & 1 ? [o.h, o.w] : [o.w, o.h], [K.len, K.depth], o.kind);
    for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) {
      const t = y * m.w + x, f = m.flags[t]; assert.ok(!seen.has(t), 'no overlap'); seen.add(t);
      assert.ok(x >= v.x && y >= v.y && x < v.x + v.w && y < v.y + v.h, 'inside the footprint');
      assert.ok(f & FLAG.built && !(f & (FLAG.water | FLAG.treeMask | FLAG.rockMask)), 'on dry, cleared land'); assert.ok(![GROUND.lane, GROUND.street].includes(m.groundAt(x, y)), 'off the lanes');
      assert.equal(w.track.bitsAt(x, y), 0, 'off the track'); assert.ok(!w.stations.blocks(x, y), 'off stations');
      const [lo, hi] = m.tileRange(x, y); assert.ok(o.z >= hi && o.z - lo <= 1, 'stands on its land'); assert.equal(m.houseAt(x, y), o);
    }
  }
  const own = new Set([...w.stations.list.values()].flatMap(s => siteAll(s, s.site).map(([x, y]) => y * m.w + x)));
  for (let y = v.y; y < v.y + v.h; y++) for (let x = v.x; x < v.x + v.w; x++) if (!seen.has(y * m.w + x) && !own.has(y * m.w + x)) assert.ok(!(m.flagsAt(x, y) & FLAG.built), 'nothing left behind');
}

test('each level is denser and bigger on the same footprint, the land and the roads stay', () => {
  for (const seed of ['g1', 'g2', 'g3']) {
    const w = world(seed), m = w.map, land = m.heights.slice(), n = roads(m);
    for (const v of m.sites.villages) {
      const place = [v.x, v.y, v.w, v.h].join(); let homes = v.built;
      for (let l = 1; l <= CITY; l++) {
        const kept = w.villages.houses(v).filter(o => C.kinds[o.kind].keep).map(o => `${o.kind}${o.x},${o.y}`);
        w.villages.grow(v, l); check(w, v); assert.equal(villageLevel(v), l); assert.ok(v.built > homes, `${seed} village ${v.id} level ${l}: ${v.built} homes after ${homes}`); homes = v.built;
        const now = w.villages.houses(v).map(o => `${o.kind}${o.x},${o.y}`); for (const k of kept) assert.ok(now.includes(k), 'the church stays');
      }
      assert.equal([v.x, v.y, v.w, v.h].join(), place);
    }
    assert.deepEqual(m.heights, land); assert.equal(roads(m), n);
    const kinds = new Set(m.objects.map(o => o.kind)); for (const k of ['block', 'terrace', 'church', 'townhall']) assert.ok(kinds.has(k), `${seed}: a ${k}`);
  }
});

test('a village keeps track, stations and the tiles round them free', () => {
  const w = world('g2'), m = w.map; let laid = 0, stops = 0;
  for (const v of m.sites.villages) for (const y of [v.y + 3, v.y + 9]) for (let x = v.x; x < v.x + v.w; x++) {
    const z = m.tileRange(x, y)[1] * 4; if (w.builder.build([{ x, y, p: 0, za: z, zb: z }]).status !== 'red') laid++;
  }
  for (const v of m.sites.villages) for (const y of [v.y + 3, v.y + 9]) for (let x = v.x; x < v.x + v.w - 1; x++) if (w.track.bitsAt(x, y) && !w.stations.blocks(x, y) && !w.stations.add(x, y, 2, 'halt').why) { stops++; break; }
  assert.ok(laid > 20 && stops > 1, `${laid} tiles, ${stops} halts`); const track = w.track.hash();
  for (const v of m.sites.villages) { w.villages.grow(v, 3); check(w, v);
    for (const o of w.villages.houses(v)) for (let j = -1; j <= o.h; j++) for (let i = -1; i <= o.w; i++) assert.ok(!w.stations.blocks(o.x + i, o.y + j), 'a tile clear of stations'); }
  assert.equal(w.track.hash(), track);
});

/** A straight through a house of a village: { v, pieces, house }. */
function through(w, kind) {
  const m = w.map;
  for (const v of m.sites.villages) for (const o of w.villages.houses(v)) if (!kind || o.kind === kind) {
    const pieces = [-1, 0, 1].map(i => ({ x: o.x + i, y: o.y, p: 0, za: o.z * 4, zb: o.z * 4 })), r = w.builder.check(pieces);
    if (kind || r.status === 'amber') return { v, pieces, house: o, r };
  }
}
test('track through houses: amber with their price, they come down, undo puts all back', () => {
  const w = world('g3'), m = w.map; const { v, pieces, r } = through(w), before = w.hash(), n = w.villages.houses(v).length, homes = v.built;
  assert.ok(r.houses.length >= 1); assert.equal(r.cost.houses, C.raze * r.houses.length); assert.ok(r.cost.total >= r.cost.houses + r.cost.track);
  const cash = w.money.cash, rate = homes; w.builder.build(pieces); check(w, v);
  assert.equal(w.villages.houses(v).length, n - r.houses.length); assert.equal(v.built, rate - r.houses.length); assert.equal(w.money.cash, cash - r.cost.total); assert.equal(w.track.bitsAt(pieces[1].x, pieces[1].y), 1);
  assert.equal(w.builder.undo(), 'build'); check(w, v); assert.equal(w.villages.houses(v).length, n); assert.equal(v.built, homes); assert.equal(w.money.cash, cash);
  assert.notEqual(before, undefined); for (const o of r.houses) assert.equal(m.houseAt(o.x, o.y).kind, o.kind);
  w.money.cash = r.cost.total - 1; assert.ok(w.builder.check(pieces).reasons.some(q => q.code === 'money'));
});
test('a church and a town hall stay; the Costs slider counts; without the offer a house is in the way', () => {
  const w = world('g1'); for (const v of w.map.sites.villages) w.villages.grow(v, 3);
  for (const k of ['church', 'townhall']) assert.deepEqual([...new Set(through(w, k).r.reasons.map(q => q.code))].filter(c => c === 'landmark' || c === 'built'), ['landmark'], k);
  const dear = new World('g3', { size: 256, rules: { costs: 10 } }); dear.money.cash = 1e7; Object.assign(dear.stores.have, { wood: 1e6, iron: 1e6 });
  const q = through(dear); assert.equal(q.r.cost.houses, 4 * C.raze * q.r.houses.length);
});
test('taking houses down makes the village like its stations less, undone with it', () => {
  const w = world('g3'), { v, pieces, r } = through(w), m = w.map; let s = null;
  for (let y = v.y - 3; y < v.y && !s; y++) for (let x = v.x; x < v.x + 8 && !s; x++) { const z = m.tileRange(x, y)[1] * 4, line = [0, 1, 2].map(i => ({ x: x + i, y, p: 0, za: z, zb: z })); if (w.builder.build(line).status !== 'red') { const q = w.stations.add(x, y, 3, 'halt'); if (!q.why) s = q; } }
  assert.ok(s, 'a halt by the village'); w.ratings.call(s.id); const was = w.ratings.of(s.id);
  w.builder.build(pieces); assert.equal(w.ratings.of(s.id), was - C.anger * r.houses.length); w.builder.undo(); assert.equal(w.ratings.of(s.id), was);
});
test('kept in a save: levels, houses, gaps; a v22 save has the generated villages', () => {
  const w = world('g3'), vs = w.map.sites.villages, { pieces } = through(w); w.builder.build(pieces); w.villages.grow(vs[1], 2); w.villages.grow(vs[2], 3);
  const save = JSON.parse(JSON.stringify(w.toSave())), w2 = World.fromSave(save); assert.equal(w2.hash(), w.hash());
  for (const v of w2.map.sites.villages) check(w2, v);
  const bad = JSON.parse(JSON.stringify(save)); bad.game.villages.list[0][2][3] = 'castle'; assert.throws(() => World.fromSave(bad), /damaged/);
  const old = JSON.parse(JSON.stringify(world('g3').toSave())); old.v = 22; delete old.game.villages; delete old.game.news; assert.equal(World.fromSave(old).hash(), asOld(world('g3')).hash());
});
test('more homes bring more passengers at once', () => {
  const w = world('g2'), v = w.map.sites.villages[0]; layPath(w.track, { x: v.x, y: v.y - 2, side: 2, h: 0, z: w.map.corner(v.x, v.y - 2) * 4 }, '4S');
  const s = w.stations.add(v.x, v.y - 2, 3, 'halt'); if (s.why) return assert.fail(s.why); const a = w.passengers.rateAt(s.id); w.villages.grow(v, 1); assert.ok(w.passengers.rateAt(s.id) > a);
});
