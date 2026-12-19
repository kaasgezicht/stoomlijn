import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateOf, dayIndex, isNewDay, TICKS_PER_DAY, TICKS_PER_MONTH, TICKS_PER_YEAR, START_YEAR, HZ } from '../../sim/clock.js';

test('calendar constants match the decisions (day 30 s, year 1 hour at 1x)', () => {
  assert.equal(TICKS_PER_DAY / HZ, 30);
  assert.equal(TICKS_PER_YEAR / HZ, 3600);
});

test('dateOf at the start and across boundaries', () => {
  assert.deepEqual(
    { ...dateOf(0), dayFrac: undefined },
    { year: START_YEAR, month: 0, day: 0, dayFrac: undefined, hour: 0, minute: 0, season: 'spring' });
  assert.equal(dateOf(TICKS_PER_DAY - 1).day, 0);
  assert.equal(dateOf(TICKS_PER_DAY).day, 1);
  assert.equal(dateOf(TICKS_PER_MONTH).month, 1);
  assert.equal(dateOf(TICKS_PER_YEAR).year, START_YEAR + 1);
  assert.equal(dateOf(TICKS_PER_YEAR).month, 0);
  assert.equal(dateOf(TICKS_PER_DAY / 2).hour, 12);
  assert.equal(dateOf(TICKS_PER_DAY / 4 + TICKS_PER_DAY / 96).minute, 15);
});

test('seasons are three months each', () => {
  const s = m => dateOf(m * TICKS_PER_MONTH).season;
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 11].map(s),
    ['spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter']);
});

test('dayIndex and isNewDay', () => {
  assert.equal(dayIndex(TICKS_PER_DAY * 3 + 5), 3);
  assert.equal(isNewDay(0), false);
  assert.equal(isNewDay(TICKS_PER_DAY), true);
  assert.equal(isNewDay(TICKS_PER_DAY + 1), false);
});
