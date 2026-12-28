// D1: halts and stations: placing by tap and drag, length caps, slope/curve/obstacles, joining end
// to end and across (second track, island), upgrading, separate stations, buildings, catchment,
// names from villages and industries, renaming, saves (v8 and the v7 migration).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { readSave } from '../../sim/save.js';
import { layoutOf, buildingParts } from '../../sim/rail/stations.js';
import { catchment } from '../../sim/rail/stationnames.js';
import { stationCost } from '../../sim/rail/stationplan.js';
import { nameVillages } from '../../sim/gen/names.js';
import { Rng } from '../../sim/rng.js';
import { STATION_CLASSES } from '../../sim/data.js';

/** A flat world at level 4 (z = 16 quarters); villages: [[name, x, y]] (14-tile squares). */
function flat(villages = [], size = 64) {
  const map = new TileMap(size, size); map.heights.fill(4);
  map.sites = { villages: villages.map(([name, x, y], id) => ({ id, name, x, y, w: 14, h: 14, cx: x + 7, cy: y + 7 })), industries: [], farms: [], pastures: [], ponds: [] };
  return new World('stations', { map });
}
const lay = (w, x, y, h, tokens, z = 16) => layPath(w.track, { x, y, side: [2, 2, 3, 3, 0, 0, 1, 1][h], h, z }, tokens);
const plan = (w, spec) => w.stations.plan({ cls: 'station', ...spec });
const put = (w, spec) => w.builder.station(plan(w, spec));

test('a drag sets the length; a tap gives the class default; the class caps it', () => {
  const w = flat(); lay(w, 5, 10, 0, '40S');
  const a = put(w, { x: 8, y: 10, x2: 13, y2: 10 });
  assert.deepEqual([a.x, a.len, a.cls], [8, 6, 'station']);
  const b = put(w, { x: 30, y: 10, x2: 20, y2: 10, separate: true });    // dragged backwards, past the cap
  assert.deepEqual([b.x, b.len], [23, 8]);
  const h = put(w, { x: 40, y: 10, cls: 'halt' });
  assert.deepEqual([h.len, h.cls], [2, 'halt']);
  const w2 = flat(); lay(w2, 5, 10, 0, '40S');
  assert.equal(put(w2, { x: 8, y: 10, x2: 30, y2: 10, cls: 'halt' }).len, STATION_CLASSES.halt.maxLen);
  assert.equal(put(w2, { x: 20, y: 10 }).len, STATION_CLASSES.station.defLen);
  // the end of a drag off the line counts along the line
  const w3 = flat(); lay(w3, 5, 10, 0, '20S');
  assert.equal(put(w3, { x: 8, y: 10, x2: 11, y2: 14 }).len, 4);
});

test('placing: curves, switches and depots stop it; a slope is laid level, a short end longer (PLAN §85)', () => {
  const w = flat(); lay(w, 5, 10, 0, '6S 2S+');            // level, then easy up
  const up = plan(w, { x: 12, y: 10 }); assert.ok(!up.why && up.relay.keep.length && up.cost > plan(w, { x: 7, y: 10 }).cost, 'level for a price');
  assert.equal(w.stations.build(up).why, 'notLevel', 'only the builder lays track');
  assert.equal(put(w, { x: 6, y: 10, x2: 20, y2: 10 }).len, 7, 'the drag goes on to the end of the line');
  const w2 = flat(); lay(w2, 5, 10, 0, '3S R 4S');
  assert.equal(plan(w2, { x: 8, y: 10 }).result.axis, 2, 'on a straight that slants (PLAN §129)');
  { const b = flat(); lay(b, 5, 10, 0, '3S R R 4S'); const p = plan(b, { x: 8, y: 10 }); assert.ok(!p.why && p.relay.lay.length && p.relayCost > 0, 'one piece in a bend: the line is laid anew for it, for a price'); }
  assert.equal(plan(w2, { x: 6, y: 20 }).why, 'noTrack');
  const w3 = flat(); lay(w3, 5, 10, 0, 'S');
  { const p = plan(w3, { x: 5, y: 10 }); assert.ok(!p.why && p.result.len === 2 && p.relay.lay.length === 1); }
  const w4 = flat(); lay(w4, 5, 10, 0, '30S'); w4.stations.addDepot(5, 10);
  assert.equal(put(w4, { x: 8, y: 10, x2: 2, y2: 10 }).x, 6, 'a depot ends the run');
});

test('joining end to end: touching or one tile apart lengthens it, up to the cap', () => {
  const w = flat(); lay(w, 5, 10, 0, '40S');
  const s = put(w, { x: 10, y: 10, x2: 12, y2: 10 });              // 10..12
  const p = plan(w, { x: 14, y: 10, x2: 15, y2: 10 });             // 14..15, tile 13 between
  assert.deepEqual([p.kind, p.id, p.result.len], ['extend', s.id, 6]);
  w.stations.build(p);
  assert.equal(w.stations.list.size, 1);
  assert.equal(w.stations.stationAt(13, 10).id, s.id, 'the tile between joins');
  // a drag from the station's own end outward
  w.stations.build(plan(w, { x: 15, y: 10, x2: 25, y2: 10 }));
  assert.deepEqual([s.x, s.len], [10, 8], 'capped at 8');
  assert.equal(plan(w, { x: 18, y: 10, x2: 19, y2: 10 }).why, 'tooLong');
  // two tiles apart: a separate station
  const q = plan(w, { x: 20, y: 10, x2: 22, y2: 10 });
  assert.equal(q.kind, 'new');
});

test('joining across: a parallel track becomes the second track (next to it or with an island)', () => {
  const w = flat(); lay(w, 5, 10, 0, '20S'); lay(w, 5, 11, 0, '20S'); lay(w, 5, 14, 0, '20S'); lay(w, 5, 16, 0, '20S');
  const s = put(w, { x: 10, y: 10, x2: 13, y2: 10 });
  const p = plan(w, { x: 12, y: 11 });
  assert.equal(p.kind, 'track');
  w.stations.build(p);
  assert.deepEqual([...s.tracks].sort(), [0, 1]);
  assert.equal(w.stations.stationAt(10, 11).id, s.id, 'the second track takes the whole length');
  const l = layoutOf(s);
  assert.deepEqual(l.lanes.map(q => q.side), [-1, 1], 'platforms on the outer sides');
  assert.equal(plan(w, { x: 12, y: 12 }).why, 'noTrack');
  // island: one tile between the tracks
  const t = put(w, { x: 10, y: 14, x2: 15, y2: 14 });
  w.stations.build(plan(w, { x: 11, y: 16 }));
  const lt = layoutOf(t);
  assert.deepEqual(lt.islands, [1]);
  assert.deepEqual(lt.lanes.map(q => q.side), [1, -1], 'both platforms face the island');
  assert.equal(w.stations.stationAt(12, 15).id, t.id, 'the island tile belongs to the station');
  assert.ok(w.stations.blocks(12, 15));
});

test('a halt has one track; the Station tool makes a halt a station; separate stays separate', () => {
  const w = flat(); lay(w, 5, 10, 0, '20S'); lay(w, 5, 11, 0, '20S');
  const h = put(w, { x: 10, y: 10, x2: 12, y2: 10, cls: 'halt' });
  assert.equal(plan(w, { x: 11, y: 11, cls: 'halt' }).why, 'haltOneTrack');
  const up = plan(w, { x: 11, y: 10 });                            // a tap on the halt
  assert.equal(up.kind, 'upgrade');
  assert.equal(up.cost, stationCost({ ...h, cls: 'station' }) - stationCost(h));
  w.stations.build(up);
  assert.equal(h.cls, 'station');
  assert.equal(plan(w, { x: 11, y: 10 }).why, 'taken', 'a station tapped again: nothing to do');
  const sep = plan(w, { x: 14, y: 10, x2: 16, y2: 10, separate: true });
  assert.equal(sep.kind, 'new');
  w.stations.build(sep);
  assert.equal(w.stations.list.size, 2);
});

test('buildings: parts by length, beside the platform, moved or shrunk by obstacles', () => {
  assert.deepEqual(buildingParts('halt', 1), ['shelter']);
  assert.deepEqual(buildingParts('station', 1), ['house']);
  assert.deepEqual(buildingParts('station', 5), ['endL', 'bay', 'door', 'bay', 'endR']);
  const w = flat(); lay(w, 5, 10, 0, '30S');
  for (let n = 2; n <= 8; n++) {
    const w2 = flat(); lay(w2, 5, 10, 0, '30S');
    const s = put(w2, { x: 10, y: 10, x2: 10 + n - 1, y2: 10 }), b = w2.stations.building(s);
    assert.equal(b.tiles.length, Math.min(5, Math.max(1, n - 2)), `length ${n}`);
    for (const [x, y] of b.tiles) assert.equal(y, 10 + s.side, 'in the lane beside the platform');
  }
  for (const y of [9, 11]) w.map.flags[y * w.map.w + 14] |= FLAG.built;          // cottages in the way (the building keeps its place once it stands)
  const s = put(w, { x: 10, y: 10, x2: 17, y2: 10 });
  const b = w.stations.building(s);
  assert.ok(b.tiles.length >= 1 && b.tiles.every(([x]) => x !== 14));
});

test('catchment by class; names from villages, directions, places and industries', () => {
  const w = flat([['Ashby', 20, 20], ['Fenton', 2, 45]]);
  lay(w, 2, 30, 0, '50S'); lay(w, 2, 22, 0, '10S'); lay(w, 40, 5, 0, '10S');
  const a = put(w, { x: 24, y: 30 });                                 // 3 tiles below Ashby (y 20..33): inside
  assert.equal(a.name, 'Ashby');
  assert.equal(catchment(w, a).villages[0].name, 'Ashby');
  const b = put(w, { x: 32, y: 30 });
  assert.equal(b.name, 'Ashby East', 'a second station in Ashby gets a direction');
  const h = put(w, { x: 44, y: 5, cls: 'halt' });
  assert.equal(h.name, 'Ashby Halt', 'no village in reach: the nearest, and Halt');
  const r = put(w, { x: 47, y: 30 });
  assert.equal(r.name, 'Ashby Road');
  // reach: a halt 3 tiles, a station 4
  const hc = catchment(w, h).rect, sc = catchment(w, r).rect;
  assert.equal(hc[2] - hc[0] + 1, 2 + 2 * 3);
  assert.equal(sc[2] - sc[0] + 1, 4 + 2 * 4);
  // an industry's track row: the station belongs to it
  const w2 = flat([['Ashby', 20, 20]]);
  w2.map.sites.industries.push({ id: 0, type: 'coalmine', x: 40, y: 40, w: 8, h: 4, rot: 0, z: 4, track: [40, 43, 47, 43] });
  lay(w2, 36, 43, 0, '16S');
  const c = put(w2, { x: 42, y: 43, x2: 45, y2: 43 });
  assert.deepEqual([c.ind, c.name], [0, 'Ashby Coal Mine']);
  // high above the nearest village: Summit
  const w3 = flat([['Coldridge', 2, 2]]);
  lay(w3, 30, 40, 0, '10S', 16 + 4 * 5);
  assert.equal(put(w3, { x: 33, y: 40 }).name, 'Coldridge Summit');
});

test('renaming; an empty name gives the place name back', () => {
  const w = flat([['Ashby', 20, 20]]); lay(w, 2, 30, 0, '40S');
  const s = put(w, { x: 24, y: 30 });
  w.stations.rename(s.id, '  Ashby   Junction  ');
  assert.deepEqual([s.name, s.own], ['Ashby Junction', true]);
  w.stations.rename(s.id, '');
  assert.deepEqual([s.name, s.own], ['Ashby', false]);
});

test('village names: one per village, never twice, the same for a seed', () => {
  const vs = () => Array.from({ length: 120 }, () => ({}));
  const a = vs(), b = vs();
  nameVillages(a, new Rng('n')); nameVillages(b, new Rng('n'));
  assert.deepEqual(a.map(v => v.name), b.map(v => v.name));
  assert.equal(new Set(a.map(v => v.name)).size, 120);
});

test('saves keep classes, lanes, industries and own names; a v7 save becomes one-track stations', () => {
  const w = flat([['Ashby', 20, 20]]); lay(w, 2, 30, 0, '40S'); lay(w, 2, 31, 0, '40S');
  const s = put(w, { x: 24, y: 30 }); w.stations.build(plan(w, { x: 24, y: 31 }));
  put(w, { x: 35, y: 30, cls: 'halt' }); w.stations.rename(s.id, 'Mine');
  const save = JSON.parse(JSON.stringify(w.toSave()));
  const m = new TileMap(64, 64); m.heights.fill(4); m.sites = w.map.sites;
  const w2 = World.fromSave(save, m);
  assert.deepEqual(w2.stations.export(), w.stations.export());
  assert.equal(w2.stations.stationAt(24, 31).id, s.id);
  assert.equal(w2.hash(), w.hash());
  const old = JSON.parse(JSON.stringify(save)); old.v = 7;
  old.game.rail.stations.stations = [[1, 'Old', 0, 10, 30, 4, 1]];
  const r = readSave(old).game.rail.stations.stations[0];
  assert.deepEqual(r, [1, 'Old', 'station', 0, 10, 30, 4, 1, [0], -1, 0, null, 0]);
});

test('a station with an island platform lengthens with its island', () => {
  const w = flat(); lay(w, 5, 10, 0, '20S'); lay(w, 5, 12, 0, '20S');
  const s = put(w, { x: 8, y: 10, x2: 11, y2: 10 }); w.stations.build(plan(w, { x: 9, y: 12 }));
  const p = plan(w, { x: 13, y: 10 });
  assert.equal(p.kind, 'extend', p.why);
  w.stations.build(p);
  assert.ok(s.len > 4);
  assert.equal(w.stations.stationAt(s.x + s.len - 1, 11).id, s.id, 'the new island tiles belong to it');
  assert.equal(w.stations.stationAt(s.x + s.len - 1, 12).id, s.id, 'and so do the second track\'s');
});
