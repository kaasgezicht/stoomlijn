// core/soundmix.js: how loud each train is, where it sounds from, its chuff beat and its events.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { hearing, trainMix, turnsOf, CHUFFS_PER_TURN } from '../../core/soundmix.js';

const cam = (x, y, vis = 1, isMap = false) => ({ x, y, vis, isMap, W: 640, H: 360 });
const train = o => ({ loco: 'mixed', wagons: ['coach', 'coach'], v: 0, wait: 0, turn: false, odo: 0, ...o });

test('a train is loud in the middle of the screen, quieter far away, zoomed out and on the map', () => {
  const X = 100, Y = 50, Z = 0, sx = X - Y, sy = (X + Y) / 2 - Z;
  const mid = hearing(cam(sx, sy), X, Y, Z), far = hearing(cam(sx + 800, sy), X, Y, Z);
  assert.ok(mid.gain > 0.95 && Math.abs(mid.pan) < 1e-9, `in the middle: ${JSON.stringify(mid)}`);
  assert.ok(far.gain < mid.gain / 5, 'far away');
  assert.ok(far.pan < 0, 'left of the middle sounds from the left');
  assert.ok(hearing(cam(sx - 200, sy), X, Y, Z).pan > 0, 'right of the middle from the right');
  const quarter = hearing(cam(sx, sy, 0.25), X, Y, Z), map = hearing(cam(sx, sy, 0.05, true), X, Y, Z);
  assert.ok(quarter.gain < mid.gain && quarter.gain > 0.3, `1/4 is quieter (${quarter.gain.toFixed(2)})`);
  assert.ok(map.gain < 0.05, 'the map is all but silent');
});

test('the chuff beat keeps time with the wheels: four a driving-wheel turn, either way', () => {
  const tr = train({ v: 10 });
  let m = trainMix(tr, null, 0);
  assert.equal(m.chuffs, 0, 'nothing the first time');
  const turn = 2 * Math.PI * 4.2 / 16;                                  // tiles a turn of the 4-4-0's drivers
  tr.odo += turn; m = trainMix(tr, m, 1);
  assert.equal(m.chuffs, CHUFFS_PER_TURN);
  assert.ok(Math.abs(turnsOf(tr) - 1) < 1e-9);
  tr.odo -= turn / 2; m = trainMix(tr, m, 2);
  assert.equal(m.chuffs, -2, 'backing: beats count down');
  tr.odo += 50; m = trainMix(tr, m, 3);
  assert.equal(m.chuffs, 0, 'a jump gives no burst of chuffs');
  assert.ok(Math.abs(m.rate - PACE * 10 * 4 / (2 * Math.PI * 4.2)) < 1e-9, 'beats a second from the speed');
});

test('loops follow the speed: idle standing, rolling running, brakes when it slows down', () => {
  const tr = train();
  let m = trainMix(tr, null, 0);
  assert.equal(m.idle, 1); assert.equal(m.roll, 0); assert.equal(m.brake, 0);
  tr.v = 20; m = trainMix(tr, m, 10);
  assert.ok(m.roll >= 0.75 && m.idle < 0.5, `running: ${m.roll.toFixed(2)} roll, ${m.idle.toFixed(2)} idle`);
  tr.v = 6; m = trainMix(tr, { ...m, v: 7 }, 11);
  assert.ok(m.brake > 0.3 && m.work < 0.5, 'slowing down: brakes squeal, the engine shuts off');
  const paused = trainMix(tr, m, 11, true);
  assert.equal(paused.roll, 0); assert.equal(paused.brake, 0); assert.equal(paused.chuffs, 0);
});

test('events: a hiss on starting, the whistle leaving a station, two toots on turning round', () => {
  const tr = train({ wait: 5 });
  let m = trainMix(tr, null, 0);
  assert.deepEqual(m.events, [], 'nothing the first time');
  tr.wait = 0; m = trainMix(tr, m, 5);
  assert.deepEqual(m.events, ['whistle']);
  tr.v = 0.2; m = trainMix(tr, m, 6);
  assert.deepEqual(m.events, ['hiss']);
  tr.v = 0; tr.wait = 3; tr.turn = true; m = trainMix(tr, m, 7);
  tr.wait = 0; tr.turn = false; m = trainMix(tr, m, 10);
  assert.deepEqual(m.events, ['pip'], 'turning round toots, it does not whistle');
});
