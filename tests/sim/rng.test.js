import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../../sim/rng.js';

const seq = (r, n = 20) => Array.from({ length: n }, () => r.u32());

test('same seed gives the same numbers', () => {
  assert.deepEqual(seq(new Rng('abc')), seq(new Rng('abc')));
});

test('different seeds give different numbers', () => {
  assert.notDeepEqual(seq(new Rng('abc')), seq(new Rng('abd')));
  assert.notDeepEqual(seq(new Rng(1)), seq(new Rng(2)));
});

test('fork depends only on the seed and label, not on draws so far', () => {
  const a = new Rng('w'), b = new Rng('w');
  seq(b, 100);
  assert.deepEqual(seq(a.fork('trains')), seq(b.fork('trains')));
  assert.notDeepEqual(seq(a.fork('trains')), seq(a.fork('villages')));
});

test('save and restore continue the same sequence', () => {
  const r = new Rng('s');
  seq(r, 7);
  const copy = Rng.from(JSON.parse(JSON.stringify(r.save())));
  assert.deepEqual(seq(r), seq(copy));
});

test('int, range and next stay in bounds and spread evenly', () => {
  const r = new Rng('bounds');
  const buckets = new Array(10).fill(0);
  for (let i = 0; i < 100000; i++) {
    const f = r.next();
    assert.ok(f >= 0 && f < 1);
    const k = r.int(10);
    assert.ok(Number.isInteger(k) && k >= 0 && k < 10);
    buckets[k]++;
    const x = r.range(-3, 5);
    assert.ok(x >= -3 && x < 5);
  }
  for (const b of buckets) assert.ok(Math.abs(b - 10000) < 500, `bucket ${b}`);
});

test('pick and chance', () => {
  const r = new Rng('p');
  const arr = ['a', 'b', 'c'];
  for (let i = 0; i < 100; i++) assert.ok(arr.includes(r.pick(arr)));
  let hits = 0;
  for (let i = 0; i < 10000; i++) if (r.chance(0.3)) hits++;
  assert.ok(Math.abs(hits - 3000) < 200);
});
