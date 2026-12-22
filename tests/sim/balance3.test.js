// Long balance runs with the automatic player (autoplayer.js) on generated worlds (PLAN §22.6, §34).
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './autoplayer.js';

for (const [seed, pace] of [['d1', 'normal'], ['s1', 'long']]) test(`${pace} pace: second tracks joined by themselves and a second train; every platform is used, and the line still earns`, () => {
  const { w, a, cash } = play(seed, 4, { grow: true, pace }), l = a.lines[0];
  assert.ok(l.grown, `the line grew (${cash})`);
  for (const id of l.stations) { const s = w.stations.list.get(id); assert.equal(s.tracks.length, 2); assert.equal(a.used.get(id).size, 2, `${s.name}: platforms used ${[...a.used.get(id)]} of ${s.tracks}`); }
  assert.equal(w.stuck.list.length, 0); assert.ok(cash.at(-1) > cash[1], `earned since it grew: ${cash}`);      // two villages fill one train: the second is for its own running cost
});
