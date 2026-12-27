// A platform that ends exactly at the buffers (found in S3): the end of the track and the end of the platform are the same place, and the train must
// call there, not only turn round. It used to depend on rounding, so many lengths and trains are tried.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';

test('a train calls at a platform that ends at the buffers, whatever its length and way in', () => {
  for (const len of [30, 31, 37]) for (const [wagons, moves] of [[[], 'S'], [['coach'], 'S'], [['coach', 'coach'], 'S'], [['coach', 'coach'], 'bend'], [['coach', 'longTimber'], 'bend']]) {
    const map = new TileMap(96, 96); map.heights.fill(4); const w = new World('buffers', { map }); w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, coal: 900 });
    layPath(w.track, { x: 5, y: 40, side: 2, h: 0, z: 16 }, moves === 'S' ? `${len}S` : `${len - 12}S R 5S L 8S`); const end = [...w.graph.nodes.values()].filter(n => n.kind === 'end').map(n => n.ends[0]).find(e => e.x > 20), d = w.stations.addDepot(5, 40);
    const a = w.stations.add(9, 40, 4), b = w.stations.add(end.x - 2, end.y, 5), what = `${len} ${wagons} ${moves}`; assert.ok(d.id && a.id && b.id, `${what} ${a.why} ${b.why}`); assert.equal(w.stations.stationAt(end.x, end.y)?.id, b.id, what);
    const t = w.trains.buy(d.id, 'tank', wagons); w.orders.set(t, [{ id: a.id }, { id: b.id }]); let calls = 0, was = 0;
    for (let i = 0; i < 4000; i++) { w.step(); if (t.station !== was) { was = t.station; if (was === b.id) calls++; } } assert.ok(calls > 2, `${what}: ${calls} calls`);
  }
});
