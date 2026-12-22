import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Loop } from '../../core/loop.js';

function make(opts = {}) {
  let steps = 0, t = 0;
  const loop = new Loop({ step: () => { steps++; t += opts.stepMs || 0; }, now: () => t, ...opts });
  return { loop, steps: () => steps };
}
const run = (loop, frames, dt = 1 / 60) => { for (let i = 0; i < frames; i++) loop.frame(dt); };

test('1x, 2x and 4x give 10, 20 and 40 steps per real second', () => {
  for (const [speed, want] of [[1, 10], [2, 20], [4, 40]]) {
    const { loop, steps } = make();
    loop.setSpeed(speed);
    run(loop, 60);
    assert.equal(steps(), want, `speed ${speed}`);
  }
});

test('the same holds at other frame rates', () => {
  for (const fps of [30, 50, 120, 144]) {
    const { loop, steps } = make();
    loop.setSpeed(4);
    run(loop, fps * 10, 1 / fps);
    assert.equal(steps(), 400, `${fps} fps`);
  }
});

test('pause runs no steps and keeps alpha steady', () => {
  const { loop, steps } = make();
  run(loop, 7);
  const a = loop.alpha;
  loop.setSpeed(0);
  run(loop, 60);
  assert.equal(steps(), 1);
  assert.equal(loop.alpha, a);
});

test('alpha stays in 0..1 and grows between steps', () => {
  const { loop } = make();
  let prev = -1;
  for (let i = 0; i < 5; i++) {
    loop.frame(1 / 60);
    assert.ok(loop.alpha >= 0 && loop.alpha <= 1);
    assert.ok(loop.alpha > prev);
    prev = loop.alpha;
  }
});

test('a long frame (hidden tab) counts at most maxFrameDt', () => {
  const { loop, steps } = make({ maxFrameDt: 0.25 });
  loop.setSpeed(4);
  loop.frame(30);
  assert.equal(steps(), 10);
});

test('when steps are too slow, the budget stops them and the game slows down', () => {
  const { loop, steps } = make({ stepMs: 5, budgetMs: 8 });
  loop.setSpeed(4);
  loop.frame(0.25);                 // wants 10 steps = 50 ms
  assert.ok(steps() <= 3, `ran ${steps()}`);
  assert.equal(loop.slowed, true);
  assert.ok(loop.acc < 1);          // backlog dropped, no spiral
  loop.setSpeed(1);
  loop.frame(1 / 60);
  assert.equal(loop.slowed, false);
});

test('the slowdown is told only when it lasts, and no longer once it keeps up again', () => {
  const { loop } = make({ stepMs: 5, budgetMs: 8 });
  loop.setSpeed(4); loop.frame(0.25); assert.equal(loop.tooMuch, false);     // one slow frame
  for (let i = 0; i < 4; i++) loop.frame(0.25);
  assert.equal(loop.tooMuch, true);
  loop.setSpeed(1); for (let i = 0; i < 200; i++) loop.frame(1 / 60);
  assert.equal(loop.tooMuch, false);
});
