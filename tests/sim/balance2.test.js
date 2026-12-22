// Long balance runs with the automatic player (autoplayer.js) on generated worlds (PLAN §22.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './autoplayer.js';

test('long game: about half of it; a second line comes when there is money for it', () => {
  const n = play('d1', 1), l = play('d1', 1, { pace: 'long', map: null });
  assert.ok(Math.abs(l.gain * 2 / n.gain - 1) < 0.1, `${l.gain} against ${n.gain}`);
  const two = play('s1', 2, { lines: 2 }); assert.equal(two.a.lines.length, 2); assert.ok(two.cash.at(-1) > two.cash[1] + 20000, `${two.cash}`);
});

test('the sliders: dear and poor still turns no loss', () => {
  const dear = play('d1', 1, { rules: { costs: 8 }, cheap: true }), poor = play('d1', 1, { rules: { income: 2 } });
  assert.ok(dear.gain > 0, `Costs 8: ${dear.cash}`); assert.ok(poor.gain > 0, `Income 2: ${poor.cash}`);
});
