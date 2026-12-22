// D1-D2: stations, depots, switches and trains on small flat maps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { readSave, SAVE_VERSION } from '../../sim/save.js';
import { DWELL } from '../../sim/rail/trains.js';
import { pointBack } from '../../sim/rail/path.js';
import { STOCK } from '../../sim/data.js';

/** A flat world at level 4 (z = 16 quarters) with no scenery. */
function flat(size = 64) {
  const map = new TileMap(size, size); map.heights.fill(4);
  return new World('rail', { map });
}
const lay = (w, x, y, h, tokens, z = 16) => layPath(w.track, { x, y, side: [2, 2, 3, 3, 0, 0, 1, 1][h], h, z }, tokens);
const run = (w, n) => { for (let i = 0; i < n; i++) w.step(); };
const headX = (w, tr) => pointBack(w.track, tr, 0)[0] / 16;

/** A straight line along x from (5, 10), n tiles, a depot on its first tile. */
function line(n = 30) {
  const w = flat(n > 50 ? 256 : 64);
  lay(w, 5, 10, 0, `${n}S`);
  const d = w.stations.addDepot(5, 10);
  assert.ok(d.id, `depot placed (${d.why})`);
  return { w, d };
}

test('a station goes on straight level track, centred on the tap, with a name', () => {
  const { w } = line();
  const s = w.stations.add(15, 10, 4);
  assert.ok(s.id, s.why);
  assert.deepEqual([s.x, s.y, s.len, s.axis], [14, 10, 4, 0]);
  assert.equal(typeof s.name, 'string');
  assert.equal(w.stations.stationAt(17, 10).id, s.id);
  assert.equal(w.stations.add(16, 10).why, 'taken');
  assert.equal(w.stations.add(15, 20).why, 'noTrack');
  const w2 = flat(); lay(w2, 5, 10, 0, 'S R S');
  assert.equal(w2.stations.add(5, 10).why, 'tooShort');
});

test('a depot stands at the end of a line in all eight directions, and its trains run', () => {
  for (let h = 0; h < 8; h++) {
    const w = flat(), dx = [1, 1, 0, -1, -1, -1, 0, 1][h], dy = [0, 1, 1, 1, 0, -1, -1, -1][h];
    lay(w, 30 - dx * 10, 30 - dy * 10, h, '24S');
    const ends = w.stations.depotEnds();
    assert.equal(ends.length, 2, `heading ${h}: both ends are offered`);
    const [x, y] = ends[0].from, d = w.stations.addDepot(x, y);
    assert.ok(d.id, `heading ${h}: ${d.why}`);
    assert.equal(w.stations.depotEnds().length, 1, 'the taken end is not offered again');
    const tr = w.trains.buy(d.id, 'tank', ['coach']);
    assert.ok(tr.id, `heading ${h}: ${tr.why}`);
    assert.equal(w.trains.inDepot(tr)?.id, d.id);
    run(w, 100);
    assert.ok(tr.odo > 1, `heading ${h}: it leaves (${tr.odo})`);
    const o = w.stations.export(), w2 = flat(); w2.stations.import(o);
    assert.deepEqual(w2.stations.export(), o);
  }
});

test('a depot shares its tile with no second track', () => {
  const w = flat(); lay(w, 5, 10, 0, '10S'); lay(w, 5, 10, 2, 'S');
  assert.equal(w.stations.addDepot(5, 10).why, 'depotPlain');
});

test('a depot needs an open track end', () => {
  const { w } = line();
  assert.equal(w.stations.addDepot(15, 10).why, 'depotEnd');
  const dz = w.stations.depots.values().next().value;
  assert.equal(dz.out, 0, 'trains leave towards +x');
});

test('a bought train starts at the depot and runs along the line', () => {
  const { w, d } = line();
  const tr = w.trains.buy(d.id, 'tank', ['coach']);
  assert.ok(tr.id, tr.why);
  assert.ok(Math.abs(tr.len - (1.85 * 2 + 0.05)) < 1e-9);
  const x0 = headX(w, tr);
  run(w, 100);
  assert.ok(tr.v > 3, `picks up speed (${tr.v.toFixed(2)} m/s)`);
  assert.ok(headX(w, tr) > x0 + 1, 'moves forward');
  assert.ok(w.trains.speedKmh(tr) <= 60 + 1e-6, 'never faster than the loco');
  assert.ok(Math.abs(tr.odo - (headX(w, tr) - x0)) < 1e-6, `the wheels roll as far as it went (${tr.odo.toFixed(3)})`);
});

test('a train stops before the buffer stop, waits and comes back', () => {
  const { w, d } = line(20);
  const tr = w.trains.buy(d.id, 'tank', []);
  let maxX = 0, turned = false;
  for (let i = 0; i < 3000 && !turned; i++) {
    w.step(); maxX = Math.max(maxX, headX(w, tr));
    if (tr.flip) turned = true;
  }
  assert.ok(turned, 'it turned round');
  assert.ok(maxX <= 25 + 1e-6, `never past the end (${maxX.toFixed(3)})`);
  assert.ok(maxX > 24.8, `stops close to it (${maxX.toFixed(3)})`);
  const odo = tr.odo;
  run(w, 300);
  assert.ok(headX(w, tr) < 24, 'runs back the other way');
  assert.ok(tr.odo < odo - 0.5, 'bunker first, its wheels turn backwards');
});

test('a train calls at a station: stops with its head at the platform end, then goes on', () => {
  const { w, d } = line(40);
  const s = w.stations.add(20, 10, 4);          // tiles 19..22
  assert.equal(s.x, 19);
  const tr = w.trains.buy(d.id, 'tank', ['coach']);
  let stopped = null;
  for (let i = 0; i < 3000 && !stopped; i++) { w.step(); if (tr.wait > 0 && tr.station === s.id) stopped = headX(w, tr); }
  assert.ok(stopped !== null, 'it stopped at the station');
  assert.ok(Math.abs(stopped - 23) < 0.1, `head at the platform end (${stopped.toFixed(3)})`);
  run(w, DWELL + 200 / PACE);
  assert.ok(headX(w, tr) > 24, 'and went on');
});

test('trains cover a line in a quarter of the time, at the same km/h, and stop in the same length (PLAN §63)', () => {
  const { w, d } = line(200), tr = w.trains.buy(d.id, 'tank', ['coach']); let n = 0, top = 0;
  const x0 = headX(w, tr); while (headX(w, tr) < x0 + 150) { w.step(); n++; top = Math.max(top, w.trains.speedKmh(tr)); assert.ok(n < 2000); }
  const alone = 150 * 16 / (60 / 3.6) * 10;                // steps at 60 km/h if trains lived by the calendar
  assert.equal(PACE, 4); assert.ok(n > alone / 4 && n < alone / 4 * 1.3, `${n} steps of ${alone}`); assert.ok(Math.abs(top - 60) < 1e-6, `${top} km/h`);
  let far = 0; tr.hold = true; const at = headX(w, tr), v = tr.v; while (tr.v > 0) { w.step(); far = headX(w, tr) - at; }
  const need = v * v / 2 / STOCK.locos.tank.brake / 16; assert.ok(far < need * 1.05 && far > need * 0.35, `${far} tiles of ${need}`);
});

test('a switch sends a train the way it is set; flipping it changes the way', () => {
  const went = [];
  for (const setTo of [0, 1]) {
    const w = flat();
    lay(w, 5, 10, 0, '12S');
    lay(w, 10, 10, 0, 'S R 3S L 4S');            // a branch off the line at x = 10
    const d = w.stations.addDepot(5, 10);
    const sw = w.trains.switchList();
    assert.equal(sw.length, 1, 'one switch');
    assert.equal(sw[0].n, 2);
    if (setTo) assert.ok(w.trains.flip(sw[0].node, sw[0].i));
    assert.equal(w.trains.switchList()[0].k, setTo);
    const tr = w.trains.buy(d.id, 'tank', []);
    let branch = false;
    for (let i = 0; i < 400; i++) { w.step(); if (tr.path.some(q => q.y > 10)) branch = true; }
    went.push(branch);
  }
  assert.notEqual(went[0], went[1], `the two settings go different ways (${went})`);
});

test('two trains on one line never overlap', () => {
  const w = flat();
  lay(w, 5, 10, 0, '40S');
  const d = w.stations.addDepot(5, 10);
  const a = w.trains.buy(d.id, 'tank', ['coach']);
  run(w, 120);
  const b = w.trains.buy(d.id, 'tank', []);
  assert.ok(b.id, b.why);
  const pts = tr => Array.from({ length: Math.floor(tr.len * 4) + 1 }, (_, k) => pointBack(w.track, tr, k / 4));
  let closest = Infinity;
  for (let i = 0; i < 6000; i++) {
    w.step();
    if (i % 5) continue;
    const pa = pts(a), pb = pts(b);
    for (const p of pa) for (const q of pb) closest = Math.min(closest, Math.hypot(p[0] - q[0], p[1] - q[1]) / 16);
  }
  assert.ok(closest > 0.2, `closest ${closest.toFixed(2)} tiles`);
});

test('track under a train, a station or a depot cannot be changed', () => {
  const { w, d } = line();
  const s = w.stations.add(20, 10, 4);
  const tr = w.trains.buy(d.id, 'tank', []);
  const q = tr.path[tr.path.length - 1];
  assert.equal(w.builder.demolish(q.x, q.y), null, 'not under a train');
  assert.equal(w.builder.demolish(20, 10), 0, 'a station tile takes the station away first');
  assert.equal(w.stations.list.has(s.id), false);
  assert.ok(w.track.bitsAt(20, 10), 'the track stays');
});

test('saves keep stations, depots, trains and switches; the run goes on the same', () => {
  const w = flat();
  lay(w, 5, 10, 0, '30S');
  lay(w, 12, 10, 0, 'S R 3S L 6S');
  const d = w.stations.addDepot(5, 10);
  w.stations.add(25, 10, 3);
  const sw = w.trains.switchList()[0]; w.trains.flip(sw.node, sw.i);
  w.trains.buy(d.id, 'mixed', ['coach', 'coach']);
  run(w, 230);
  const save = JSON.parse(JSON.stringify(w.toSave()));
  assert.equal(readSave(save).v, SAVE_VERSION);
  const w2 = World.fromSave(save, (() => { const m = new TileMap(64, 64); m.heights.fill(4); return m; })());
  assert.equal(w2.hash(), w.hash());
  run(w, 500); run(w2, 500);
  assert.equal(w2.hash(), w.hash(), 'deterministic after loading');
  assert.equal(w2.trains.list.size, 1);
});

test('a v6 save loads with no stations or trains', () => {
  const w = flat(32);
  const s = w.toSave(); s.v = 6; delete s.game.rail;
  const r = readSave(JSON.parse(JSON.stringify(s)));
  assert.equal(r.game.rail.trains.trains.length, 0);
});
