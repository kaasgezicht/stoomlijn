// The sawmill station (H2, PLAN §42): what the crane puts on is what the train carries, looked at or not; the mill's saw and carriage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO } from '../../sim/data.js';
import { TICKS_PER_DAY } from '../../sim/clock.js';
import { woodSprites } from '../../render/gantry.js';
import { tripOf } from '../../render/woodwork.js';
import { MILL, TRIP, TRUNK_LEN, millPose } from '../../models/wood/mill.js';

function setup(wagons = ['longTimber', 'longTimber', 'longTimber']) {
  const map = new TileMap(112, 48); map.heights.fill(4); for (let y = 6; y < 16; y++) for (let x = 2; x < 34; x++) map.flags[y * map.w + x] = 3 << FLAG.treeShift;
  map.sites = { villages: [], industries: [{ id: 0, type: 'sawmill', x: 14, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [14, 20, 21, 20] }] };
  const w = new World('mill', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '60S'); w.passengers.carried = 200; w.money.cash = 1e6; w.stores.have.iron = 500;
  const d = w.stations.addDepot(5, 20), s = w.stations.add(16, 20, 0, 'wood'), tr = w.trains.buy(d.id, 'tank', wagons); assert.ok(s.id && tr.id); w.orders.set(tr, [{ id: s.id, mode: 'full' }]);
  return { w, s, tr, ind: w.industries.get(0) };
}
/** Everything drawn for the wood stations now: { name: how many }. */
const drawn = (w, alpha = 0.5, near) => { const n = {}; woodSprites(w, alpha, name => { n[name] = (n[name] || 0) + 1; }, () => {}, t => t.wagons.concat('loco').map(() => ({ X: 0, Y: 0, Z: 0, th: 0 })), near); return n; };

test('a train carries exactly the bundles the crane put on it, whether it is drawn or not', () => {
  const run = look => {
    const { w, s, tr, ind } = setup(); let put = 0, take = 0; const ev = w.gantry.event.bind(w.gantry), made = [ind.stock]; w.gantry.event = (st, k, e) => { const had = !!k.carry; ev(st, k, e); if (e.what === 'take' && k.carry) take++; if (e.what === 'put' && had) put++; };
    for (let i = 0; i < 9000 && w.gantry.onBoard(tr) < 60; i++) {
      const b = ind.stock, t0 = take; w.step(); made[0] += ind.stock - b + (take - t0) * CARGO.bundle;                                // what the saws added
      if (look && i % 3 === 0) { const n = drawn(w, (i % 10) / 10), k = w.gantry.crane(s), aboard = w.gantry.onBoard(tr) / CARGO.bundle; assert.equal(n['load.bundle'], w.industries.bundles(ind) + aboard + (k.carry ? 1 : 0), 'every bundle is drawn once'); }
      assert.equal(w.gantry.onBoard(tr), put * CARGO.bundle); assert.ok(Math.abs(made[0] - ind.stock - take * CARGO.bundle) < 1e-6);
    }
    assert.equal(w.gantry.onBoard(tr), 60); assert.equal(put, 6); return { hash: w.hash(), tick: w.tick };
  };
  assert.deepEqual(run(true), run(false));
});

test('a trunk rolls onto the carriage, goes through the saw and into the shed; the carriage comes back for the next', () => {
  assert.deepEqual(millPose(0), { x: MILL.out, log: null, cut: false }); let cut = 0;
  for (let i = 1; i <= TRIP; i++) {
    const a = millPose((i - 1) / TRIP), b = millPose(i === TRIP ? 0 : i / TRIP); assert.ok(Math.abs(a.x - b.x) < 5, `no jumps (${i}: ${a.x} ${b.x})`); if (b.cut) cut++;
    if (a.log && b.log) assert.ok(Math.hypot(a.log[0] - b.log[0], a.log[1] - b.log[1]) < 2); if (a.log && !b.log) assert.ok(a.log[0] + TRUNK_LEN / 2 < MILL.mouth, 'gone only inside the shed');
    if (b.log && b.log[1] !== MILL.y) assert.equal(b.x, MILL.out, 'the carriage waits for its trunk');
  }
  assert.ok(cut > 10); assert.equal(TICKS_PER_DAY % TRIP, 0);
});

test('the saws stop with a full yard, after the trunk they are at, and start again when there is room', () => {
  const { w, ind } = setup(); w.trains.list.clear(); assert.ok(w.industries.sawing(ind)); w.step(); assert.ok(tripOf(w, ind) > 0); assert.ok(drawn(w)['mill.trunk']);
  ind.stock = w.industries.cap(ind); assert.equal(w.industries.sawing(ind), false); w.step(); assert.ok(tripOf(w, ind) > 0, 'this trunk first');
  while (w.tick % TRIP) w.step(); w.step(); assert.equal(tripOf(w, ind), 0); assert.equal(drawn(w)['mill.trunk'], undefined); assert.equal(drawn(w)['mill.carriage'], 1);
  w.industries.take(ind); w.step(); assert.equal(tripOf(w, ind), 0, 'from the next trip on'); while (w.tick % TRIP) w.step(); w.step(); assert.ok(tripOf(w, ind) > 0);
  ind.idle = CARGO.neglect.days + 5; ind.stock = CARGO.sawmill.start; assert.equal(w.industries.sawing(ind), false, 'sold off: no more than it keeps'); assert.equal(drawn(w, 0.5, () => false)['mill.carriage'], undefined, 'not when far away');
});
