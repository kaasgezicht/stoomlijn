// The upgrades of S6 pay for themselves in a normal game, but not at once: each in one to five years (PLAN §118.7): the automatic player's company on one world, with each
// of them from the start and without. The better brakes: upgradepay2.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { years, costOf, less } from './upgradeyears.js';

test('each upgrade is worth its price within five years, and not in the first', () => {
  const plain = years(null);
  for (const k of ['sleepers', 'rails', 'firing', 'crew']) { const gain = less(years(k), plain), cost = costOf(k); assert.ok(gain.at(-1) > cost && gain[0] < cost, `${k} costs ${cost} and brings ${gain}`); }
});
