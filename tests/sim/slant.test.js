// Stations on straight track that slants over the grid: straight across the screen, or straight down it (PLAN §129).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { MID, PIECES } from '../../sim/track/bits.js';
import { layPath } from '../../sim/track/lay.js';
import { cellAt, placeOf, originOf, startAt, frameOf, partAngle, wingTiles, tilesLong, sidesOf } from '../../sim/rail/lie.js';
import { laneCell } from '../../sim/rail/stations.js';
import { siteTiles } from '../../sim/rail/stationsite.js';
import { stationSprites } from '../../render/stations.js';
import { turnsOf } from '../../render/finemake.js';

const land = (z = 5, f = null) => { const m = new TileMap(128, 128); m.heights.fill(z); if (f) for (let y = 0; y <= 128; y++) for (let x = 0; x <= 128; x++) m.setCorner(x, y, f(x, y)); m.sites = { villages: [], industries: [] }; return m; };
const world = map => { const w = new World('slant', { map: map || land() }); w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 9000, iron: 9000, coal: 9000 }); return w; };
const HEAD = { 1: { x: 40, y: 40, side: 2 }, 3: { x: 80, y: 40, side: 3 }, 5: { x: 80, y: 80, side: 0 }, 7: { x: 40, y: 80, side: 1 } };
/** A straight slanting line of n pieces in heading h. */
const line = (w, h, n = 60, z = 20) => { layPath(w.track, { ...HEAD[h], h, z }, `${n}S`); const out = []; for (let t = 0; t < w.track.bits.length; t++) if (w.track.bits[t]) out.push([t % 128, (t - t % 128) / 128]); return out; };
const middle = tiles => tiles.reduce((a, t) => (Math.hypot(t[0] - 60, t[1] - 60) < Math.hypot(a[0] - 60, a[1] - 60) ? t : a));

test('places on a line: tile and piece, there and back, where the track really lies', () => {
  for (const a of [0, 1, 2, 3]) for (let k = -4; k < 5; k++) for (let c = 10; c < 16; c++) {
    const [x, y, p] = cellAt(a, k, c); assert.deepEqual(placeOf(a, x, y, p), [k, c]);
    const s = { axis: a, ...startAt(a, k, c), len: 3 }, f = frameOf(s); assert.deepEqual(originOf(s), [k, c]);
    for (let i = 0; i < 3; i++) { const [X, Y, q] = cellAt(a, k + i, c), [m, n] = PIECES[q].sides.map(d => MID[d]), g = f.at((i + 0.5) * f.P, 0); assert.ok(Math.hypot(g[0] - (X + (m[0] + n[0]) / 2) * 16, g[1] - (Y + (m[1] + n[1]) / 2) * 16) < 1e-6); }
    const [i, j] = cellAt(a, k + 1, c), { into } = sidesOf(a, cellAt(a, k + 1, c)[2], 1); assert.ok(PIECES[cellAt(a, k + 1, c)[2]].sides.includes(into) && Number.isInteger(i + j));
  }
  assert.deepEqual([0, 1, 2, 3].map(a => [1, -1].map(s => Math.round(partAngle(a, s) * 180 / Math.PI))), [[0, 180], [270, 90], [225, 45], [315, 135]]);
});

test('every tile of a slanting straight takes a halt and a station, in all four headings', () => {
  for (const h of [1, 3, 5, 7]) for (const cls of ['halt', 'station']) {
    const w = world(), tiles = line(w, h); let no = 0;
    for (const [x, y] of tiles) { const p = w.stations.plan({ x, y, cls }); if (p.why) no++; else assert.equal(p.result.axis, h % 4 === 1 ? 2 : 3); }
    assert.equal(no, 0, `${cls}, heading ${h}: ${no} of ${tiles.length} refused`);
  }
});

test('a station: length and price in tiles, its platform and building on free land, its name, a building or a shelter', () => {
  for (const h of [1, 7]) for (const cls of ['halt', 'station']) {
    const w = world(), [x, y] = middle(line(w, h)), cash = w.money.cash, s = w.builder.station(w.stations.plan({ x, y, cls })); assert.ok(s.id, JSON.stringify(s));
    assert.ok(Math.abs(tilesLong(s) - { halt: 2, station: 4 }[cls]) < 0.5); assert.ok(s.name); assert.ok(w.money.cash < cash); assert.ok(s.site && siteTiles(s, s.site).length >= 2);
    for (let i = 0; i < s.len; i++) { const [a, b, p] = laneCell(s, 0, i); assert.equal(w.track.bitsAt(a, b), 1 << p); assert.equal(w.stations.stationAt(a, b), s); }
    for (const [a, b] of [...wingTiles(s), ...siteTiles(s, s.site)]) assert.equal(w.track.bitsAt(a, b), 0);
    for (const [a, b] of wingTiles(s)) assert.ok(w.stations.blocks(a, b), 'nothing is built where the platform is');
    assert.equal(w.stations.plan({ x, y, cls }).why, 'taken');
    w.builder.undo(); assert.equal(w.stations.list.size, 0); assert.equal(w.money.cash, cash);
  }
});

test('drag, longer and shorter by either end, joined and made a station, with undo', () => {
  for (const h of [1, 7]) {
    const w = world(), tiles = line(w, h), [x, y] = middle(tiles), a = h === 1 ? 2 : 3, k = placeOf(a, x, y)[0], end = tiles.find(t => placeOf(a, ...t)[0] === k + 6);
    const s = w.builder.station(w.stations.plan({ x, y, x2: end[0], y2: end[1], cls: 'station' })); assert.equal(s.len, 7);
    for (const e of [-1, 1]) { const [k0] = originOf(s), n = s.len; assert.ok(w.builder.resize(s.id, e, n + 2).id); assert.equal(s.len, n + 2); assert.equal(originOf(s)[0], e < 0 ? k0 - 2 : k0); assert.ok(w.builder.resize(s.id, e, n).id); assert.equal(s.len, n); assert.equal(originOf(s)[0], k0); }
    assert.equal(w.builder.planResize(s.id, 1, 40).stop.why, 'tooLong');
    assert.equal(w.builder.planTracks(s.id, 1, 1).why, 'slantOneTrack'); assert.equal(w.builder.planUpgrade(s.id).why, 'slantClass'); assert.equal(w.builder.planTerminus(s.id), null); assert.equal(w.builder.planJoin(s.id), null);
    const w2 = world(), [i, j] = middle(line(w2, h)), q = w2.builder.station(w2.stations.plan({ x: i, y: j, cls: 'halt' })); assert.ok(w2.builder.upgrade(q.id).id); assert.equal(q.cls, 'station');
  }
});

test('trains call there, on their whole length, and people travel; saved and loaded it goes on the same', () => {
  for (const h of [1, 3, 5, 7]) {
    const w = world(), tiles = line(w, h, 90), a = h % 4 === 1 ? 2 : 3, by = tiles.sort((p, q) => placeOf(a, ...p)[0] - placeOf(a, ...q)[0]);
    w.map.sites.villages = [by[14], by.at(-14)].map(([x, y], i) => ({ id: i, name: `V${i}`, x: x + 1, y: y + 1, w: 3, h: 3, cx: x + 2, cy: y + 2, level: 1, pop: 300 })); const v = w.villages;
    const s1 = w.builder.station(w.stations.plan({ x: by[14][0], y: by[14][1], cls: 'station' })), s2 = w.builder.station(w.stations.plan({ x: by.at(-14)[0], y: by.at(-14)[1], cls: 'station' })), e = w.stations.depotEnds()[0].from, d = w.stations.addDepot(e[0], e[1]); assert.ok(s1.id && s2.id && d.id && v);
    const t = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(t.id, t.why); w.orders.set(t, [{ id: s1.id }, { id: s2.id }]);
    const calls = new Set(); let n = 0, on = 0; for (let i = 0; i < 9000; i++) { w.step(); if (t.station && t.wait > 0 && t.v === 0) { if (!calls.has(t.station)) { calls.add(t.station); n++; } const at = t.path.at(-1); assert.equal(w.stations.stationAt(at.x, at.y)?.id, t.station); on++; } if (i === 4000) { const u = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); assert.equal(u.hash(), w.hash()); for (let j = 0; j < 300; j++) { u.step(); } } }
    assert.deepEqual([...calls].sort(), [s1.id, s2.id].sort(), `heading ${h}`); assert.ok(n === 2 && on > 50);
  }
});

test('on a slope the line is laid level for it; a bend, a switch, other track beside it: refused with the true reason', () => {
  const w = world(land(5, (x, y) => 5 + Math.max(0, Math.min(6, Math.floor((x + y - 100) / 6)))));
  layPath(w.track, { x: 40, y: 40, side: 2, h: 1, z: 20 }, '20S 24S+ 10S'); let slope = 0, ok = 0;
  for (let t = 0; t < w.track.bits.length; t++) if (w.track.bits[t]) { const [x, y] = [t % 128, (t - t % 128) / 128], p = w.stations.plan({ x, y, cls: 'halt' }); if (w.stations.track.pieceZ(x, y, Math.log2(w.track.bits[t])).some((z, i, q) => z !== q[0])) { slope++; if (!p.why) { ok++; assert.ok(p.relay); } } }
  assert.ok(slope > 10 && ok > slope / 2, `${ok} of ${slope} on the slope`);
  const w2 = world(); line(w2, 7); const s = middle(line(world(), 7)); layPath(w2.track, { x: s[0] + 1, y: s[1] + 1, side: 1, h: 7, z: 20 }, '6S'); const p = w2.stations.plan({ x: s[0], y: s[1], cls: 'station' }); assert.ok(!p.why, 'other track on one side: the platform goes on the other');
});

test('all it is drawn with can be turned by eighths, and lies along it', () => {
  for (const h of [1, 7]) for (const cls of ['halt', 'station']) for (const level of [0, 1, 2]) {
    const w = world(), [x, y] = middle(line(w, h)); w.map.sites.villages = [{ id: 0, name: 'V', x, y, w: 3, h: 3, cx: x, cy: y, level, pop: 90 }];
    const s = w.builder.station(w.stations.plan({ x, y, len: 11, cls })), out = [], { A, C, L, at } = frameOf(s), [ox, oy] = at(0, 0); assert.ok(s.id); stationSprites(w, s, o => out.push(o));
    assert.ok(out.length > 6); for (const o of out) { assert.equal(turnsOf(o.name, 1), 8, o.name); const u = (o.X - ox) * A[0] + (o.Y - oy) * A[1], v = Math.abs((o.X - ox) * C[0] + (o.Y - oy) * C[1]); assert.ok(u >= -1 && u <= L + 1 && v < 17, `${o.name} at ${u}, ${v}`); }
  }
});
