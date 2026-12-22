// Stations made longer and shorter by their ends, and the building's place (PLAN §2.3, §32; F1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { World } from '../../sim/world.js';
import { TileMap, FLAG } from '../../sim/map.js';
import { siteTiles } from '../../sim/rail/stationsite.js';
import { MONEY, STATION_CLASSES } from '../../sim/data.js';

const line = (from = 10, n = 60) => { const w = flatWorld('size'); lay(w, from, 44, 2, 0, `${n}S`); return w; };
const put = (w, spec) => { const s = w.builder.station(w.stations.plan({ cls: 'station', ...spec })); assert.ok(s.id, s.why); return s; };
const state = w => JSON.stringify([w.stations.export().stations, w.track.hash(), w.map.exportEdits(), Math.round(w.money.cash), w.stores.have, [...w.stations.tileOf].sort()]);
const per = STATION_CLASSES.station.perTile;

test('either end over existing track, longer and shorter, paid and paid back, undone', () => {
  const w = line(), s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }), was = [state(w)], step = (end, n) => { const c = w.money.cash, r = w.builder.resize(s.id, end, n); assert.equal(r.id, s.id, r.why); was.push(state(w)); return c - w.money.cash; };
  assert.equal(step(1, 6), 2 * per); assert.deepEqual([s.x, s.len], [30, 6]);
  assert.equal(step(-1, 8), 2 * per); assert.deepEqual([s.x, s.len], [28, 8]);
  assert.equal(step(-1, 5), -3 * per * MONEY.refund); assert.deepEqual([s.x, s.len], [31, 5]);
  assert.equal(step(1, 2), -3 * per * MONEY.refund); assert.deepEqual([s.x, s.len], [31, 2]);
  assert.ok(w.track.bitsAt(35, 44), 'the track stays'); assert.equal(w.stations.stationAt(35, 44), null);
  while (was.length > 1) { was.pop(); assert.equal(w.builder.undo(), 'station'); assert.equal(state(w), was.at(-1)); }
});

test('the class and the shortest length cap it, and say so', () => {
  const w = line(), s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }), h = put(w, { x: 50, y: 44, cls: 'halt' });
  let p = w.builder.planResize(s.id, 1, 12); assert.deepEqual([p.result.len, p.stop.why, p.stop.at], [8, 'tooLong', [38, 44]]);
  p = w.builder.planResize(s.id, 1, 0); assert.deepEqual([p.result.len, p.stop.why], [2, 'minLen']);
  p = w.builder.planResize(h.id, 1, 6); assert.deepEqual([p.result.len, p.stop.why], [4, 'haltLong']);
  assert.equal(w.builder.planResize(99, 1, 4), null);
});

test('into obstacles: it stops there with the reason', () => {
  const at = (spoil, end = 1, n = 8) => { const w = line(), s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }); spoil(w); const p = w.builder.planResize(s.id, end, n); return [p.result.len, p.stop?.why]; };
  assert.deepEqual(at(() => {}), [8, undefined]);
  assert.deepEqual(at(w => lay(w, 36, 44, 2, 0, 'R S')), [6, 'notPlain'], 'a switch');
  assert.deepEqual(at(w => put(w, { x: 36, y: 44, x2: 38, y2: 44, separate: true })), [6, 'taken'], 'another station');
  assert.deepEqual(at(w => put(w, { x: 25, y: 44, x2: 28, y2: 44, separate: true }), -1), [5, 'taken'], 'at the other end');
  // past the end of the line
  const end = (spoil, n = 8) => { const w = line(10, 24), s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }); spoil(w); const p = w.builder.planResize(s.id, 1, n); return [p.result.len, p.stop?.why]; };
  assert.deepEqual(end(() => {}), [8, undefined], 'open land: new track');
  assert.deepEqual(end(w => { w.map.setFlags(36, 44, FLAG.built); }), [6, 'built'], 'a house');
  assert.deepEqual(end(w => { w.map.setFlags(35, 44, FLAG.water | FLAG.lake); }), [5, 'water']);
  assert.equal(end(w => { w.map.setFlags(34, 44, FLAG.built); })[0], 4, 'nothing gained at all');
});

test('over slopes: new track is levelled in, sloping track stops it', () => {
  const w = line(10, 24), s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }), was = state(w);
  for (let x = 36; x < 60; x++) for (let y = 30; y < 60; y++) w.map.setCorner(x, y, Math.min(8, 4 + Math.floor((x - 34) / 2)));
  const hill = state(w), p = w.builder.planResize(s.id, 1, 8);
  assert.equal(p.result.len, 8); assert.ok(p.track.cost.earth > 0, 'earthworks'); assert.equal(p.cost, 4 * per + p.track.cost.total);
  const cash = w.money.cash, r = w.builder.resize(s.id, 1, 8); assert.equal(r.len, 8, r.why); assert.equal(cash - w.money.cash, p.cost);
  for (let x = 34; x <= 37; x++) { assert.ok(w.stations.straight(x, 44, 0)); assert.equal(w.stations.zAt(x, 44, 0), 16); assert.deepEqual(w.map.tileCorners(x, 44), [4, 4, 4, 4]); }
  assert.equal(w.builder.undo(), 'resize'); assert.equal(state(w), hill); assert.notEqual(hill, was);
  for (const [za, zb] of [[16, 17], [16, 15]]) {                       // the line's next piece climbs or falls
    const w2 = line(10, 25), s2 = put(w2, { x: 30, y: 44, x2: 33, y2: 44 }); w2.track.lay(35, 44, 0, za, zb);
    const q = w2.builder.planResize(s2.id, 1, 8); assert.deepEqual([q.result.len, q.stop.why, q.stop.at], [5, 'slope', [35, 44]]);
  }
});

test('two tracks and an island grow together, and new track is laid for the lane that lacks it', () => {
  const w = flatWorld('two'); lay(w, 10, 44, 2, 0, '40S'); lay(w, 10, 46, 2, 0, '24S');
  const s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }); put(w, { x: 31, y: 46 }); assert.equal(s.tracks.length, 2);
  const p = w.builder.planResize(s.id, 1, 6); assert.equal(p.pieces.length, 2); assert.equal(p.cost, 4 * per + p.track.cost.total);
  w.builder.resize(s.id, 1, 6); assert.equal(s.len, 6); assert.equal(w.stations.stationAt(35, 45).id, s.id, 'the island'); assert.ok(w.stations.straight(35, 46, 0));
  w.map.setFlags(36, 45, FLAG.built); assert.equal(w.builder.planResize(s.id, 1, 8).stop.why, 'island');
});

test('with a train there: longer goes on, shorter only behind it; new track it rode on is not undone', () => {
  const w = line(10, 40), s = put(w, { x: 30, y: 44, x2: 37, y2: 44 }), d = w.builder.depot(10, 44), t = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  w.orders.set(t, [{ id: s.id }]); for (let i = 0; i < 5000 && t.station !== s.id; i++) w.step(); assert.equal(t.station, s.id); t.hold = true;
  const xs = t.path.map(q => q.x), lo = Math.min(...xs), hi = Math.max(...xs), p = w.builder.planResize(s.id, 1, 2);
  assert.equal(p.stop.why, 'trainOn'); assert.equal(s.x + p.result.len - 1, hi, 'up to the train'); assert.ok(lo <= hi);
  assert.equal(w.builder.resize(s.id, 1, 2).why, 'trainOn'); assert.equal(s.len, 8);
  if (p.kind === 'shorten') assert.ok(w.builder.resize(s.id, 1, p.result.len).id);
  const n = s.len; w.builder.resize(s.id, -1, n - 1); assert.equal(s.len, n - 1, 'the free end');
  assert.ok(w.builder.resize(s.id, -1, n).id, 'longer again with the train there');
  t.hold = false; for (let i = 0; i < 3000; i++) w.step(); assert.ok(t.v >= 0);
  // laid past the line's end, ridden, then undo
  const w2 = line(10, 24), s2 = put(w2, { x: 30, y: 44, x2: 33, y2: 44 }), d2 = w2.builder.depot(10, 44), t2 = w2.trains.buy(d2.id, 'tank', ['coach', 'coach', 'coach']);
  assert.ok(w2.builder.resize(s2.id, 1, 8).id); w2.orders.set(t2, [{ id: s2.id }]);
  for (let i = 0; i < 5000 && !t2.path.some(q => q.x === 36); i++) w2.step();
  assert.ok(t2.path.some(q => q.x === 36), 'it uses the new platform'); assert.equal(w2.builder.undo(), 'blocked'); assert.equal(s2.len, 8);
});

test('money short: red, nothing happens', () => {
  const w = line(10, 24), s = put(w, { x: 30, y: 44, x2: 33, y2: 44 }); w.money.cash = 100;
  const was = state(w); assert.equal(w.builder.planResize(s.id, 1, 8).why, 'money'); assert.equal(w.builder.resize(s.id, 1, 8).why, 'money'); assert.equal(state(w), was);
});

test('the building has its tiles: no track or Land work there; it moves with the ends and comes back free', () => {
  const w = line(), s = put(w, { x: 30, y: 44, x2: 35, y2: 44 }), tiles = siteTiles(s, s.site), [x, y] = tiles[1];
  assert.equal(tiles.length, 4); assert.equal(w.track.whyNot(x, y, 1, 16, 16), 'built');
  const h = w.map.exportEdits().corners.length; w.builder.terraform({ mode: 'raise', tiles: [y * w.map.w + x] }); assert.equal(w.map.exportEdits().corners.length, h);
  w.builder.resize(s.id, 1, 3); assert.equal(siteTiles(s, s.site).length, 1);
  assert.equal([...Array(8).keys()].filter(i => w.map.flagsAt(29 + i, y) & FLAG.built).length, 1, 'only its own tile');
  w.builder.demolish(31, 44); assert.ok(![...Array(8).keys()].some(i => w.map.flagsAt(29 + i, y) & FLAG.built));
  w.builder.undo(); assert.equal([...Array(8).keys()].filter(i => w.map.flagsAt(29 + i, y) & FLAG.built).length, 1);
});

test('on a bank and in a cutting the building\'s ground comes to the platform, and undo puts it back', () => {
  for (const lvl of [2, 6]) {
    const w = flatWorld('bank'); lay(w, 10, 44, 2, 0, '40S');
    for (let x = 5; x < 60; x++) for (let y = 30; y < 60; y++) if (y !== 44 && y !== 45) w.map.setCorner(x, y, lvl);
    const was = state(w), s = put(w, { x: 30, y: 44, x2: 35, y2: 44 }), b = w.stations.building(s);
    assert.equal(b.tiles.length, 4); for (const [x, y] of b.tiles) assert.deepEqual(w.map.tileCorners(x, y), [4, 4, 4, 4], `level ${lvl}`);
    w.builder.undo(); assert.equal(state(w), was);
  }
});

test('saves keep the building\'s place; an older save finds it again', () => {
  const w = line(), s = put(w, { x: 30, y: 44, x2: 35, y2: 44 }), flat = () => { const m = new TileMap(160, 160); m.heights.fill(4); m.sites = { villages: [], industries: [] }; return m; };
  const load = v => { const o = JSON.parse(JSON.stringify(w.toSave())); if (v) v(o); return World.fromSave(o, flat()); };
  const w2 = load(); assert.deepEqual(w2.stations.export(), w.stations.export()); assert.ok(w2.map.flagsAt(...siteTiles(s, s.site)[0]) & FLAG.built);
  const w3 = load(o => { o.v = 18; o.game.edits.flags = []; for (const r of o.game.rail.stations.stations) r.pop(); });
  assert.deepEqual(w3.stations.export(), w.stations.export()); assert.ok(w3.map.flagsAt(...siteTiles(s, s.site)[0]) & FLAG.built);
  for (let i = 0; i < 50; i++) w3.step();
});
