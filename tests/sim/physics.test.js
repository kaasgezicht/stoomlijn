// D2: train physics and the rules that limit speed: a heavy train slows on a grade (and a light
// one less), it stops before a buffer stop, a tender loco runs tender first at 45 km/h at most,
// a switch taken off the straight is 40 km/h; the wagon editor's recompose in a depot; undo stops
// at track a train has run over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { TileMap } from '../../sim/map.js';
import { World, flip } from './wander.js';
import { layPath } from '../../sim/track/lay.js';
import { planPieces } from '../../sim/build/pieces.js';
import { priceOf } from '../../sim/rail/trains.js';
import { pointBack } from '../../sim/rail/path.js';
import { STOCK } from '../../sim/data.js';
import { PIECES, MID, otherSide } from '../../sim/track/bits.js';

function flat(size = 96) {
  const map = new TileMap(size, size); map.heights.fill(8);
  return new World('physics', { map });
}
const lay = (w, x, y, tokens, z = 32) => layPath(w.track, { x, y, side: 2, h: 0, z }, tokens);
const run = (w, n, f = () => {}) => { for (let i = 0; i < n; i++) { w.step(); f(i); } };
const kmh = (w, tr) => w.trains.speedKmh(tr);
const headX = (w, tr) => pointBack(w.track, tr, 0)[0] / 16;

test('a heavy train slows on a grade; a light one keeps more speed', () => {
  const speedAt = (tokens, wagons) => {
    const w = flat(); lay(w, 2, 10, tokens);
    const d = w.stations.addDepot(2, 10), tr = w.trains.buy(d.id, 'tank', wagons);
    assert.ok(tr.id, tr.why);
    let top = 0; run(w, 900 / PACE, () => { if (headX(w, tr) > 40 && headX(w, tr) < 80) top = Math.max(top, kmh(w, tr)); });
    return { top, end: kmh(w, tr) };
  };
  const flatHeavy = speedAt('86S', Array(8).fill('coach'));
  const upHeavy = speedAt('30S 56S++', Array(8).fill('coach'));
  const upLight = speedAt('30S 56S++', []);
  assert.ok(upHeavy.top < flatHeavy.top - 10, `8 coaches: up a steep grade ${upHeavy.top.toFixed(1)} km/h, on the level ${flatHeavy.top.toFixed(1)}`);
  assert.ok(upLight.top > upHeavy.top + 10, `the engine alone climbs faster (${upLight.top.toFixed(1)} vs ${upHeavy.top.toFixed(1)})`);
});

test('a train coming fast stops before the buffer stop without passing it', () => {
  const w = flat(); lay(w, 2, 10, '60S');
  const d = w.stations.addDepot(2, 10), tr = w.trains.buy(d.id, 'mixed', ['coach', 'coach']);
  let maxX = 0, top = 0;
  run(w, 2000, () => { maxX = Math.max(maxX, headX(w, tr)); top = Math.max(top, kmh(w, tr)); });
  assert.ok(top > 70, `it got going (${top.toFixed(1)} km/h)`);
  assert.ok(maxX <= 62 + 1e-6 && maxX > 61.8, `stops at the end (${maxX.toFixed(3)})`);
});

test('tender first the 4-4-0 runs at 45 km/h at most; a tank engine runs both ways at full speed', () => {
  for (const [loco, cap] of [['mixed', 45], ['tank', 60]]) {
    const w = flat(); lay(w, 2, 10, '80S');
    const d = w.stations.addDepot(2, 10), tr = w.trains.buy(d.id, loco, ['coach']);
    run(w, 3000, () => {}); // to the end and turned round
    assert.ok(tr.flip, `${loco} turned round at the end`);
    let top = 0; run(w, 600, () => { if (tr.flip) top = Math.max(top, kmh(w, tr)); });
    assert.ok(top <= cap + 1e-6 && top > cap - 6, `${loco} backwards: ${top.toFixed(1)} km/h (cap ${cap})`);
  }
  assert.equal(STOCK.locos.mixed.tenderFirst, 45);
});

test('a switch taken off the straight is 40 km/h, straight through it is not', () => {
  const tops = [];
  for (const branch of [false, true]) {
    const w = flat(); lay(w, 2, 10, '70S'); lay(w, 40, 10, 'S R 60S');
    const d = w.stations.addDepot(2, 10), sw = w.trains.switchList()[0];
    if (branch !== (sw.to.p !== 0)) flip(w, sw.node, sw.i);
    const tr = w.trains.buy(d.id, 'mixed', []);
    // the switch is at the east side of tile 40: measure while the train runs over it
    const over = () => tr.path.some(q => q.x === 40 && q.p === 0) && tr.path.some(q => q.x === 41);
    let top = 0, after = 0; run(w, 1500, () => { if (over()) top = Math.max(top, kmh(w, tr)); else if (tr.path.some(q => q.x > 46 && q.x < 56)) after = Math.max(after, kmh(w, tr)); });
    if (branch) assert.ok(after > 50, `past the switch it speeds up again (${after.toFixed(1)} km/h)`);
    tops.push(top);
  }
  assert.ok(tops[0] > 60, `straight through: ${tops[0].toFixed(1)} km/h`);
  assert.ok(tops[1] <= 40 + 1e-6 && tops[1] > 30, `onto the branch: ${tops[1].toFixed(1)} km/h`);
});

test('the turn limit applies where the train leaves the straight at a switch', () => {
  const w = flat(); lay(w, 2, 10, '20S'); lay(w, 8, 10, 'S R 6S');
  const west = PIECES[0].sides.find(sd => MID[sd][0] === 0), q = { x: 8, y: 10, p: 0, s: west };
  const pt = w.graph.point(8, 10, otherSide(0, west), 0);                  // the switch: east side of tile 8
  const lims = pt.ends.filter(e => !(e.x === 8 && e.p === 0)).map(e => w.trains.turnLimit(q, e));
  assert.equal(lims.length, 2, 'two ways on');
  assert.deepEqual(lims.map(v => Number.isFinite(v)).sort(), [false, true], `one way is limited (${lims})`);
});

test('the wagon editor: a train in a depot is rebuilt, paying or refunding the difference', () => {
  const w = flat(); lay(w, 2, 10, '40S');
  const d = w.stations.addDepot(2, 10), tr = w.trains.buy(d.id, 'tank', ['coach']);
  const r = w.trains.recompose(tr.id, ['bigHopper', 'coach', 'longTimber']);
  assert.ok(r.tr, r.why);
  assert.deepEqual(r.tr.wagons, ['bigHopper', 'coach', 'longTimber']);
  assert.equal(r.cost, priceOf('tank', ['bigHopper', 'coach', 'longTimber']) - priceOf('tank', ['coach']));
  assert.equal(r.tr.id, tr.id);
  assert.ok(r.tr.len > tr.len);
  const back = w.trains.recompose(tr.id, []);
  assert.ok(back.cost < 0, 'fewer wagons: money back');
  run(w, 300 / PACE);
  assert.equal(w.trains.recompose(tr.id, ['coach']).why, 'notInDepot', 'once it has left the depot');
  assert.equal(w.trains.recompose(tr.id, Array(STOCK.maxWagons + 1).fill('coach')).why, 'notInDepot');
});

test('undo stops at track a train has run over since it was built', () => {
  const w = flat(); lay(w, 2, 10, '10S');
  const d = w.stations.addDepot(2, 10);
  const build = (x, n) => { const p = planPieces(w.track, { x, y: 10, side: 2, h: 0, z: 32 }, [[`${n}S`]]); return w.builder.build(p.pieces, p.spans); };
  assert.notEqual(build(12, 10).status, 'red');
  const tr = w.trains.buy(d.id, 'tank', []);
  run(w, 400);
  assert.ok(tr.path.some(q => q.x >= 12) || tr.flip, 'the train used the new track');
  assert.ok(w.trains.rodeSince(14, 10, 0));
  assert.notEqual(build(30, 4).status, 'red');           // not joined to the line: no train on it
  assert.equal(w.builder.undo(), 'build', 'untouched track can be undone');
  w.claims.release(tr); w.trains.list.delete(tr.id); w.trains.refreshOcc();
  assert.equal(w.builder.undo(), 'ridden', 'track a train has used cannot');
});
