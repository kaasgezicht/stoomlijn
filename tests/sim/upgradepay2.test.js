// The better brakes pay for themselves too (PLAN §118.7). They bring least, some 3,000 in four years, less than what a few steps' difference in the start does to the cash at
// the end (from -1,400 to 4,400 in the same game): one run says little. So they are measured from three starts, and the middle one counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { years, costOf, less } from './upgradeyears.js';

test('the better brakes too; the middle one of three starts', () => {
  const runs = [0, 7, 90].map(late => less(years('brakes', late), years(null, late))), mid = y => runs.map(r => r[y]).sort((a, b) => a - b)[1], cost = costOf('brakes');
  assert.ok(mid(4) > cost && mid(0) < cost, `brakes cost ${cost} and bring ${runs.join(' | ')}`);
});
