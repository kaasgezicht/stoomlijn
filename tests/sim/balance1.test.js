// Long balance runs with the automatic player (autoplayer.js) on generated worlds (PLAN §22.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './autoplayer.js';

test('normal pace: a first line pays for itself in one to two hours, wear, coal and overhauls included', () => {
  for (const seed of ['d1', 's1']) {
    const { w, cash, gain } = play(seed, 3), spent = -w.money.total.build - w.money.total.trains;
    for (let i = 1; i < cash.length; i++) assert.ok(cash[i] > cash[i - 1] + 5000, `${seed}: every year earns (${cash})`);
    const years = spent / (gain / 3); assert.ok(years > 0.5 && years < 2, `${seed}: £${spent} back in ${years.toFixed(1)} hours at 1×`);
    assert.ok(w.money.total.upkeep < 0, 'an overhaul was paid'); assert.ok(w.stores.have.iron < 300);
  }
});
