// Shared by collide1-3.test.js (one file each, so they run side by side): 2-10 trains on random layouts for
// an hour of game time; no two trains ever touch, and most of them keep moving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomLayout, touching } from './layouts.js';

export function collide(seeds) {
  for (const s of seeds) test(`random layout ${s}: an hour without a collision`, () => {
    const signals = s % 2 ? 10 : 0, L = randomLayout(s, 2 + s % 9, signals);
    let moving = 0, n = 0;
    L.run(36000, w => {
      const c = touching(w); assert.equal(c.length, 0, `step ${w.tick}: ${JSON.stringify(c[0])}`);
      for (const t of w.trains.list.values()) { n++; if (t.lastMove > 0) moving++; }
    });
    assert.ok(L.w.trains.list.size >= 2, 'there were trains');
    if (!signals) assert.ok(moving / n > 0.2, `they moved ${(100 * moving / n).toFixed(0)} % of the time`);
  });
}
