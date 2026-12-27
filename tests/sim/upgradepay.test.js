// The upgrades of S6 pay for themselves in a normal game, but not at once (PLAN §118.7): the automatic player's company on one world, with each of them from the start and without.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { GOALS, STORES } from '../../sim/data.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { AutoPlayer } from './autoplayer.js';

const YEARS = 4, price = STORES.market.price;
/** What a company has, in money and in store, after each year. */
function years(k) {
  const w = new World('g7', { size: 256, open: false }), a = new AutoPlayer(w, { lines: 3, grow: true }), out = []; if (k) w.upgrades.give(k); assert.ok(a.expand());
  for (let y = 0; y < YEARS; y++) { a.play(TICKS_PER_MONTH * 12); out.push(w.money.cash - w.money.loan + Object.keys(price).reduce((n, g) => n + w.stores.have[g] * price[g], 0)); } return out;
}
test('each upgrade is worth its price within some years, and not in the first', () => {
  const plain = years(null);
  for (const k of ['sleepers', 'rails', 'brakes', 'firing', 'crew']) {
    const u = GOALS.upgrades[k], cost = u.price + Object.entries(u.bill || {}).reduce((n, [g, t]) => n + t * price[g], 0), gain = years(k).map((v, i) => Math.round(v - plain[i]));
    assert.ok(gain.at(-1) > cost && gain[0] < cost, `${k} costs ${cost} and brings ${gain}`);
  }
});
