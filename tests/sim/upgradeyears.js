// What an upgrade brings the automatic player's company (upgradepay.test.js, upgradepay2.test.js; PLAN §118.7).
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { GOALS, STORES } from '../../sim/data.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { AutoPlayer } from './autoplayer.js';

const price = STORES.market.price;
/** What a company has, in money and in store, in each of five years: the mean of its twelve month ends. late: steps before it begins. One day a year says little: every two
 * years a repair train closes the line for two months, and what a company is behind then (some 17,000) depends on whether that has just been or is still to come. */
export function years(k, late = 0) {
  const w = new World('g7', { size: 256, open: false }), a = new AutoPlayer(w, { lines: 3, grow: true }), out = []; for (let i = 0; i < late; i++) w.step(); if (k) w.upgrades.give(k); assert.ok(a.expand());
  for (let y = 0; y < 5; y++) { let sum = 0; for (let m = 0; m < 12; m++) { a.play(TICKS_PER_MONTH); sum += w.money.cash - w.money.loan + Object.keys(price).reduce((n, g) => n + w.stores.have[g] * price[g], 0); } out.push(sum / 12); } return out;
}
export const costOf = k => { const u = GOALS.upgrades[k]; return u.price + Object.entries(u.bill || {}).reduce((n, [g, t]) => n + t * price[g], 0); };
/** Year by year, a less b. */
export const less = (a, b) => a.map((v, i) => Math.round(v - b[i]));
