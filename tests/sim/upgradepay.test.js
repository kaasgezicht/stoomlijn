// The upgrades of S6 pay for themselves in a normal game, but not at once (PLAN §118.7): the automatic player's company on one world, with each of them from the start and without.
// The brakes bring least, some 3,000 in four years, less than what a few steps' difference in the start does to the cash at the end (from -1,400 to 4,400 in the same game):
// one run says little. So they are measured from three starts, the middle one counts, and over the five years the plan gives them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { GOALS, STORES } from '../../sim/data.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { AutoPlayer } from './autoplayer.js';

const price = STORES.market.price;
/** What a company has, in money and in store, after each year. late: steps before it begins. */
function years(k, n, late = 0) {
  const w = new World('g7', { size: 256, open: false }), a = new AutoPlayer(w, { lines: 3, grow: true }), out = []; for (let i = 0; i < late; i++) w.step(); if (k) w.upgrades.give(k); assert.ok(a.expand());
  for (let y = 0; y < n; y++) { a.play(TICKS_PER_MONTH * 12); out.push(w.money.cash - w.money.loan + Object.keys(price).reduce((n, g) => n + w.stores.have[g] * price[g], 0)); } return out;
}
const costOf = k => { const u = GOALS.upgrades[k]; return u.price + Object.entries(u.bill || {}).reduce((n, [g, t]) => n + t * price[g], 0); }, less = (a, b) => a.map((v, i) => Math.round(v - b[i]));
test('each upgrade is worth its price within some years, and not in the first', () => {
  const plain = years(null, 4);
  for (const k of ['sleepers', 'rails', 'firing', 'crew']) { const gain = less(years(k, 4), plain), cost = costOf(k); assert.ok(gain.at(-1) > cost && gain[0] < cost, `${k} costs ${cost} and brings ${gain}`); }
});
test('the better brakes too, in five years at the most', () => {
  const runs = [0, 7, 90].map(late => less(years('brakes', 5, late), years(null, 5, late))), mid = y => runs.map(r => r[y]).sort((a, b) => a - b)[1], cost = costOf('brakes');
  assert.ok(mid(4) > cost && mid(0) < cost, `brakes cost ${cost} and bring ${runs.join(' | ')}`);
});
