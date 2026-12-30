// The testing switch (PLAN §60): full purse and stores, nothing locked, and the real ones back afterwards and in a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { setUnlimited, FULL } from '../../sim/testing.js';
import { UPGRADES } from '../../sim/rail/upgrades.js';

test('on: everything can be paid and is unlocked; off: the company is as rich as before', () => {
  const map = new TileMap(32, 32); map.heights.fill(4);
  const w = new World('test', { map, open: false }), cash = w.money.cash, have = { ...w.stores.have };
  assert.ok(!w.stages.has('iron') && !w.stages.sells('bigHopper') && w.stores.free('iron') === 0 && w.upgrades.locked(UPGRADES[0]) && w.office.locked);
  setUnlimited(w, true);
  assert.equal(w.money.cash, FULL.cash); assert.equal(w.stores.have.iron, FULL.goods);
  assert.deepEqual([w.stages.has('iron'), w.stages.sells('bigHopper'), w.stores.free('iron') > 0, w.upgrades.locked(UPGRADES[0]), w.office.locked], [true, true, true, false, false]);
  w.money.book('build', -500); w.stores.take({ iron: 40 }); setUnlimited(w, true);
  assert.equal(w.money.cash, FULL.cash, 'filled up again'); assert.equal(w.stores.have.iron, FULL.goods);
  const saved = [w.money.export().cash, w.stores.export().have]; assert.deepEqual(saved, [cash, have], 'a save holds the real ones');
  setUnlimited(w, false);
  assert.equal(w.money.cash, cash); assert.deepEqual(w.stores.have, have); assert.ok(w.upgrades.locked(UPGRADES[0]) && !w.stages.has('iron')); assert.equal(w.stores.free('iron'), 0, 'what was used meanwhile doesn\'t count');
});
