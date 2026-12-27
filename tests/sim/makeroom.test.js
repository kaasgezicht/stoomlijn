// A panel never hides what was tapped (S7, PLAN §118.10): the shortest way out from under it, if there is room (ui/makeroom.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { outOf } from '../../ui/makeroom.js';

const phone = { left: 10, top: 54, bottom: 400 }, desk = { left: 944, top: 60, bottom: 500 };
test('in the open nothing moves', () => {
  for (const [p, low, x, y] of [[phone, 600, 200, 460], [desk, 700, 400, 300], [desk, 700, 1000, 640], [phone, 600, 200, 20]]) assert.deepEqual(outOf(p, low, x, y), [0, 0]);
});
test('on a phone it goes down, just clear of the panel', () => { assert.deepEqual(outOf(phone, 600, 200, 300), [0, 144]); assert.deepEqual(outOf(phone, 600, 200, 420), [0, 24]); });
test('with little room left: into the middle of that; with none it stays', () => { assert.deepEqual(outOf(phone, 440, 200, 300), [0, 120]); assert.deepEqual(outOf(phone, 410, 200, 300), [0, 0]); });
test('at a desk the shortest way: beside it or below it', () => { assert.deepEqual(outOf(desk, 700, 960, 200), [-60, 0]); assert.deepEqual(outOf(desk, 700, 1200, 480), [0, 64]); assert.deepEqual(outOf(desk, 510, 1200, 480), [-300, 0]); });
