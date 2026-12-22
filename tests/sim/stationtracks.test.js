// More tracks at a station, island platforms, the footbridge and the junction class (PLAN §2.2, §2.4, §33; F2a).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { World } from '../../sim/world.js';
import { TileMap, FLAG } from '../../sim/map.js';
import { layoutOf, lanesFit } from '../../sim/rail/stations.js';
import { siteAll } from '../../sim/rail/stationsite.js';
import { newLanes } from '../../sim/rail/stationtracks.js';
import { bridgeOf } from '../../sim/rail/footbridge.js';
import { STATION_CLASSES as C } from '../../sim/data.js';

const setup = (len = 6, cls = 'station', n = 60) => { const w = flatWorld('tracks'); lay(w, 10, 44, 2, 0, `${n}S`); w.passengers.carried = 5000; w.upgrades.give('junction'); const s = w.builder.station(w.stations.plan({ x: 30, y: 44, x2: 29 + len, y2: 44, cls: 'station' })); assert.ok(s.id, s.why); if (cls === 'junction') assert.ok(w.builder.upgrade(s.id).id); return { w, s }; };
const state = w => JSON.stringify([w.stations.export().stations, w.track.hash(), w.map.exportEdits(), Math.round(w.money.cash), w.stores.have, [...w.stations.tileOf].sort()]);

test('new lanes always come with a platform: beside an outer one an island, beyond an island a side platform', () => {
  for (const side of [-1, 1]) for (const dir of [-1, 1]) for (const steps of [[1, 1, 1], [2, 1], [1, 2], [3]]) {
    let s = { axis: 0, x: 0, y: 0, len: 4, side, tracks: [0] };
    for (const n of steps) { s = { ...s, tracks: [...s.tracks, ...newLanes(s, dir, n)] }; assert.ok(lanesFit(s), `${s.tracks}`); }
    assert.equal(s.tracks.length, 4);
    for (const o of layoutOf(s).islands) assert.ok(!s.tracks.includes(o));
  }
  const l = layoutOf({ tracks: [0, -1, -3, -4], side: 1 });
  assert.deepEqual([l.lanes.map(q => q.side), l.islands], [[-1, 1, -1, 1], [-2]]);
  assert.equal(lanesFit({ tracks: [0, 1, 2], side: 1 }), false);
});

test('adding and upgrading: track is laid level, the price is right, and undo takes it all back', () => {
  const { w, s } = setup(), was = [state(w)], did = f => { const r = f(); assert.equal(r.id, s.id, r.why); was.push(state(w)); };
  const p = w.builder.planTracks(s.id, 1, 1); assert.equal(p.pieces.length, 6); assert.equal(p.why, null); assert.equal(p.cost, 6 * C.station.perTile + p.track.cost.total);
  const cash = w.money.cash; did(() => w.builder.addTracks(s.id, 1, 1)); assert.equal(cash - w.money.cash, p.cost);
  assert.equal(w.builder.planTracks(s.id, 1, 1).why, 'tracksFull');
  const up = w.builder.planUpgrade(s.id); assert.equal(up.cost, 12 * (C.junction.perTile - C.station.perTile) + C.junction.building - C.station.building); assert.ok(up.bill.wood > 0 && up.bill.iron > 0);
  did(() => w.builder.upgrade(s.id)); assert.equal(s.cls, 'junction'); assert.equal(w.builder.planUpgrade(s.id).why, 'grandLocked');
  did(() => w.builder.addTracks(s.id, -1, 2)); assert.equal(s.tracks.length, 4);
  did(() => w.builder.resize(s.id, 1, 12)); assert.equal(s.len, 12);
  for (const [x, y] of w.stations.tiles(s)) { assert.ok(w.stations.straight(x, y, 0)); assert.equal(w.stations.stationAt(x, y).id, s.id); }
  while (was.length > 1) { was.pop(); assert.ok(w.builder.undo()); assert.equal(state(w), was.at(-1)); }
});

test('on the building\'s side it moves out of the way, and undo brings it back', () => {
  const { w, s } = setup(), side = s.site.side, old = siteAll(s, s.site), was = state(w), built = ([x, y]) => !!(w.map.flagsAt(x, y) & FLAG.built);
  const r = w.builder.addTracks(s.id, side, 1); assert.equal(r.id, s.id, r.why); assert.ok(s.site && s.tracks.length === 2);
  assert.ok(siteAll(s, s.site).every(built)); assert.ok(!old.filter(([x, y]) => !siteAll(s, s.site).some(q => q[0] === x && q[1] === y)).some(built));
  w.builder.undo(); assert.equal(state(w), was); assert.ok(old.every(built));
});

test('what is in the way is shown tile by tile, and nothing is built', () => {
  const { w, s } = setup(), side = s.site.side; w.map.setFlags(32, 44 - side, FLAG.built); w.map.setFlags(34, 44 - side, FLAG.water | FLAG.lake);
  const p = w.builder.planTracks(s.id, -side, 1); assert.deepEqual(p.bad.map(b => [b.why, b.at[0]]), [['built', 32], ['water', 34]]);
  const was = state(w); assert.equal(w.builder.addTracks(s.id, -side, 1).why, 'built'); assert.equal(state(w), was);
});

test('a line that already runs beside it becomes its track; three in a row without a platform don\'t join', () => {
  const { w, s } = setup(6, 'junction'), side = s.site.side; lay(w, 10, 44 - side, 2, 0, '60S');
  const p = w.builder.planTracks(s.id, -side, 1); assert.equal(p.pieces.length, 0); assert.equal(p.track, null); assert.ok(w.builder.addTracks(s.id, -side, 1).id);
  lay(w, 10, 44 - 2 * side, 2, 0, '60S'); assert.equal(w.stations.plan({ x: 32, y: 44 - 2 * side, cls: 'station' }).why, 'noPlatform');
  const w2 = setup(6); lay(w2.w, 10, 44 + 2 * w2.s.site.side, 2, 0, '60S'); assert.equal(w2.w.stations.plan({ x: 32, y: 44 + 2 * w2.s.site.side, cls: 'station' }).kind, 'track');
});

test('the junction class waits for its plans', () => {
  const { w, s } = setup(); w.upgrades.drop('junction'); assert.equal(w.builder.planUpgrade(s.id).why, 'junctionLocked'); assert.equal(w.builder.upgrade(s.id).why, 'junctionLocked');
  w.goals.done.add('town'); w.money.cash = 1e5; assert.equal(w.builder.upgrades('junction'), null); assert.equal(w.builder.upgrade(s.id).cls, 'junction'); assert.ok(w.builder.undo() && w.upgrades.has('junction')); w.builder.upgrade(s.id); w.builder.push({ kind: 'upgrade', what: 'junction', cost: 0 }); assert.equal(w.builder.undo(), 'upgradeUsed');
});

test('the footbridge joins every platform, and comes down beside a building behind an island\'s track', () => {
  const { w, s } = setup(6, 'junction'); assert.equal(bridgeOf(s), null, 'one platform needs none');
  const side = s.site.side; w.builder.addTracks(s.id, -side, 1); assert.deepEqual(bridgeOf(s).feet.map(f => f.kind), ['side', 'side']);
  w.builder.addTracks(s.id, -side, 2); const b = bridgeOf(s); assert.deepEqual(b.feet.map(f => f.kind).sort(), ['island', 'side', 'side']); assert.ok(b.i + 1 < s.len);
  const q = setup(6), qs = q.s.site.side; q.w.builder.addTracks(q.s.id, qs, 1); assert.deepEqual(layoutOf(q.s).islands.length, 1);
  assert.equal(q.s.site.stair, true); assert.deepEqual(bridgeOf(q.s).feet.map(f => f.kind).sort(), ['ground', 'island']);
  assert.ok(siteAll(q.s, q.s.site).length === q.s.site.n + 2);
});

test('trains stop at every platform they are sent to, and saves keep it', () => {
  const w = flatWorld('use'); lay(w, 10, 44, 2, 0, '80S'); w.passengers.carried = 5000; w.upgrades.give('junction');
  const s = w.builder.station(w.stations.plan({ x: 40, y: 44, x2: 45, y2: 44, cls: 'station' })); w.builder.upgrade(s.id);
  const dir = -s.site.side; w.builder.addTracks(s.id, dir, 1); const y = 44 + dir;
  assert.ok(lay(w, 34, 44, 2, 0, dir > 0 ? 'R S L 4S' : 'L S R 4S')); assert.ok(w.stations.stationAt(41, y)); const seen = new Set();
  const c = w.stations.add(70, 44, 4), d = w.builder.depot(10, 44); assert.ok(d.id && c.id);
  for (const lane of [44, y]) { const t = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(t.id, t.why); w.orders.set(t, [{ id: s.id, lane }]); for (let i = 0; i < 4000 && t.station !== s.id; i++) w.step(); if (t.station === s.id) seen.add(t.path.at(-1).y); w.trains.list.delete(t.id); w.trains.refreshOcc(); }
  assert.deepEqual([...seen].sort(), [44, y].sort());
  const m = new TileMap(160, 160); m.heights.fill(4); m.sites = { villages: [], industries: [] };
  const w2 = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), m); assert.deepEqual(w2.stations.export(), w.stations.export());
  const m2 = new TileMap(160, 160); m2.heights.fill(4); m2.sites = { villages: [], industries: [] };
  const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 19; for (const r of old.game.rail.stations.stations) { r.length = 12; if (r[11]) r[11].length = 3; }
  assert.deepEqual(World.fromSave(old, m2).stations.export(), w.stations.export());
});
