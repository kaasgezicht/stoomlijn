// The terminus with its concourse and the grand station (PLAN §2.2, §35; F2c).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { World } from '../../sim/world.js';
import { readSave } from '../../sim/save.js';
import { TileMap, FLAG } from '../../sim/map.js';
import { layoutOf, lanesFit } from '../../sim/rail/stations.js';
import { siteAll, siteTiles } from '../../sim/rail/stationsite.js';
import { concTiles, across } from '../../sim/rail/terminus.js';
import { bridgeOf } from '../../sim/rail/footbridge.js';
import { STATION_CLASSES as C } from '../../sim/data.js';

/** A line of 60 tiles along axis that ends at the platforms of a station at its end e. */
const setup = (cls = 'station', len = 6, axis = 0, e = 1) => {
  const w = flatWorld('terminus'); lay(w, axis ? 60 : 20, axis ? 20 : 60, axis ? 3 : 2, axis ? 2 : 0, '60S'); w.passengers.carried = 9000; for (const u of ['junction', 'grand']) w.upgrades.give(u); w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 5000, wood: 5000 });
  const a = e > 0 ? 80 - len : 20, at = k => (axis ? [60, k] : [k, 60]), [x, y] = at(a), [x2, y2] = at(a + Math.min(len, 8) - 1);
  const s = w.builder.station(w.stations.plan({ x, y, x2, y2, cls: 'station' })); assert.ok(s.id, s.why);
  if (cls !== 'station') assert.ok(w.builder.upgrade(s.id).id); if (cls === 'grand') assert.ok(w.builder.upgrade(s.id).id); if (s.len < len) assert.ok(w.builder.resize(s.id, 1, len).id);
  return { w, s };
};
const state = w => JSON.stringify([w.stations.export().stations, w.track.hash(), w.map.exportEdits(), Math.round(w.money.cash), w.stores.have, [...w.stations.tileOf].sort(), w.signals.export()]);
/** The same flat land, for loading. */
const land = w => { const m = new TileMap(w.map.w, w.map.h); m.heights.fill(4); m.sites = { villages: [], industries: [] }; return m; };
const built = w => ([x, y]) => !!(w.map.flagsAt(x, y) & FLAG.built);

test('a concourse lies across all tracks at the end of the line, on both axes and ends; the tracks can grow with it, and undo takes it all back', () => {
  for (const axis of [0, 1]) for (const e of [-1, 1]) {
    const { w, s } = setup('junction', 6, axis, e), was = [state(w)], did = f => { const r = f(); assert.equal(r.id, s.id, r.why); was.push(state(w)); };
    const p = w.builder.planTerminus(s.id); assert.equal(p.why, null); assert.equal(p.cost, C.junction.concourse); did(() => w.builder.terminus(s.id)); assert.equal(s.conc, e);
    did(() => w.builder.addTracks(s.id, -1, 2, true)); assert.equal(across(s)[1], 4); assert.equal(concTiles(s).length, 4); assert.ok(concTiles(s).every(built(w)));
    assert.equal(s.site.head, e, 'the building across the tracks'); assert.equal(s.site.n, 4); assert.equal(bridgeOf(s), null, 'no footbridge');
    for (const [x, y] of concTiles(s)) { assert.equal(w.stations.stationAt(x, y).id, s.id); assert.ok(!w.track.bitsAt(x, y)); assert.ok(!siteTiles(s, s.site).some(q => q[0] === x && q[1] === y)); }
    assert.equal(w.builder.planResize(s.id, e, 8).stop.why, 'concourse'); assert.equal(w.builder.planResize(s.id, e, 4).stop.why, 'concourse');
    did(() => w.builder.resize(s.id, -e, 5));
    while (was.length > 1) { was.pop(); assert.ok(w.builder.undo()); assert.equal(state(w), was.at(-1)); }
  }
});

test('taking the concourse away brings the footbridge back and frees its tiles; half its price comes back', () => {
  const { w, s } = setup('junction'); w.builder.addTracks(s.id, -1, 2); w.builder.terminus(s.id); const tiles = concTiles(s), p = w.builder.planTerminus(s.id), cash = w.money.cash;
  assert.ok(p.off && p.cost < 0); assert.ok(w.builder.terminus(s.id).id); assert.equal(w.money.cash - cash, 4 * C.junction.concourse / 2); assert.equal(s.conc, 0);
  assert.ok(bridgeOf(s)); assert.ok(!tiles.some(([x, y]) => w.stations.blocks(x, y))); assert.ok(siteAll(s, s.site).every(built(w)));
});

test('it says what is in the way: a line at both ends, a stub, a house, a slope; a new track needs room for it too', () => {
  const at = (w, s) => w.builder.planTerminus(s.id);
  { const { w, s } = setup(); lay(w, 80, 60, 2, 0, '12S'); assert.equal(at(w, s), null); }
  { const { w, s } = setup(); lay(w, 80, 60, 2, 0, '3S'); assert.equal(at(w, s).why, 'terminusStub'); assert.equal(w.builder.terminus(s.id).why, 'terminusStub'); }
  { const { w, s } = setup(); w.map.setFlags(80, 60, FLAG.built); assert.equal(at(w, s).why, 'terminusRoom'); }
  for (const [up, why] of [[1, null], [12, 'terminusLand']]) { const { w, s } = setup(); for (let y = 40; y < 80; y++) for (let x = 81; x < 110; x++) w.map.setCorner(x, y, up > 9 ? 4 + up : 4 + Math.min(up, x - 80)); assert.equal(at(w, s).why, why, `a rise of ${up}`); if (!why) { assert.ok(w.builder.terminus(s.id).id); assert.equal(w.map.corner(81, 60), 4, 'levelled'); } }
  { const { w, s } = setup('junction'); assert.ok(w.builder.terminus(s.id).id); w.map.setFlags(80, 59, FLAG.built); assert.equal(w.builder.planTracks(s.id, -1, 1).why, 'terminusRoom'); }
  { const { w, s } = setup('junction'); lay(w, 20, 58, 2, 0, '64S'); assert.ok(w.builder.terminus(s.id).id); assert.equal(w.stations.plan({ x: 76, y: 58, cls: 'station' }).why, 'terminusStub'); }
});

test('a grand station: 8 tracks, 16 tiles, its clock tower, a subway; every track leads into the line', () => {
  for (const end of [false, true]) {
    const { w, s } = setup('grand', 16); if (!end) lay(w, 80, 60, 2, 0, '40S'); else assert.ok(w.builder.terminus(s.id).id);
    for (const n of [1, 2, 2, 2]) { const r = w.builder.addTracks(s.id, -1, n, true); assert.ok(r.id, r.why); }
    assert.equal(s.tracks.length, 8); assert.equal(s.len, 16); assert.ok(lanesFit(s)); assert.equal(w.builder.planTracks(s.id, -1, 1).why, 'tracksFull'); assert.equal(w.builder.planUpgrade(s.id), null);
    assert.equal(w.builder.planJoin(s.id), null, 'nothing left to connect');
    const ends = [...w.graph.nodes.values()].filter(n => n.kind === 'end').length; assert.equal(ends, end ? 1 + 8 : 2, 'only the line\'s own ends, and the buffers');
    const parts = w.stations.building(s).tiles.map(t => t[2]); assert.equal(parts.at(-1), 'grand.tower'); assert.equal(parts.length, 9); assert.equal(s.site.head, end ? 1 : 0);
    if (end) assert.equal(bridgeOf(s), null); else { const b = bridgeOf(s); assert.ok(b.subway); assert.equal(b.feet.length, layoutOf(s).islands.length + layoutOf(s).lanes.filter(l => !layoutOf(s).islands.includes(l.o + l.side)).length); }
  }
});

test('trains call at a terminus and leave again; a save keeps the concourse, an older one has none', () => {
  const { w, s } = setup('junction', 6); w.builder.terminus(s.id); w.builder.addTracks(s.id, -1, 2, true);
  const far = w.stations.add(35, 60, 4), d = w.stations.addDepot(20, 60), t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(t.id, t.why); w.orders.set(t, [{ id: s.id }, { id: far.id }]); w.trains.start?.(t);
  let calls = 0, was = false; for (let i = 0; i < 12000; i++) { w.step(); const now = t.calling && t.station === s.id; if (now && !was) calls++; was = now; } assert.ok(calls >= 2, `calls ${calls}`);
  const save = JSON.parse(JSON.stringify(w.toSave())), w2 = World.fromSave(readSave(JSON.parse(JSON.stringify(save))), land(w)); assert.equal(w2.hash(), w.hash()); assert.equal(w2.stations.list.get(s.id).conc, 1);
  const old = JSON.parse(JSON.stringify(save)); old.v = 20; for (const r of old.game.rail.stations.stations) { r.length = 12; if (Array.isArray(r[11])) { r[11].length = 4; r[11][0] = 0; r[11][1] = 1; } }
  const w3 = World.fromSave(readSave(old), land(w)), s3 = w3.stations.list.get(s.id); assert.equal(s3.conc, 0); assert.equal(s3.site.head, 0); assert.ok(bridgeOf(s3));
});
