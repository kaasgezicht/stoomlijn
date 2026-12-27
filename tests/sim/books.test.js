// The books over time, the loan, difficulty and what the company is worth (G3, PLAN §40).
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { play } from './autoplayer.js';
import { flatWorld, lay } from './layouts.js';
import { KINDS, RULES, levelOf } from '../../sim/money.js';
import { KEEP, KEEP_ONE } from '../../sim/books.js';
import { MONEY, STORES } from '../../sim/data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../../sim/clock.js';
import { routeSteps } from '../../sim/build/routesteps.js';
import { planPieces } from '../../sim/build/pieces.js';
import { ticksOf, short, graph } from '../../ui/graphs.js';

const sum = b => KINDS.reduce((s, k) => s + b[k], 0);
const line = (rules = {}) => {
  const w = flatWorld('books'); w.map.sites.villages.push(...[14, 91].map((cx, id) => ({ id, x: cx - 1, y: 47, w: 3, h: 3, cx, cy: 48, built: 9, name: `V${id}` }))); lay(w, 4, 44, 2, 0, '100S'); Object.assign(w.money.rules, rules);
  const a = w.stations.add(12, 44, 4), b = w.stations.add(90, 44, 4), d = w.stations.addDepot(4, 44), tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']); w.orders.set(tr, [{ id: a.id }, { id: b.id }]); return { w, a, b, tr };
};

test('a company grows steadily, not by leaps: every year it is worth more, never much more than the year before', () => {
  const { w, a } = play('d1', 5, { lines: 2 }), ms = w.books.months; assert.equal(ms.length, 60); assert.deepEqual(ms.map(e => e.m), [...Array(60).keys()]);
  const v = [12, 24, 36, 48, 60].map(n => ms[n - 1].value), up = v.slice(1).map((x, i) => x - v[i]); assert.ok(up.every(d => d > 10000), `${v}`);
  assert.ok(Math.max(...up) < 4 * Math.min(...up) && v.at(-1) - a.saved < 5.5 * MONEY.start, `no runaway: ${v}, saved ${a.saved}`);      // 540,000; 493,000 before the start held 550 t more iron, which it then bought for 56,000 (PLAN §118.4); what the engines in storage no longer cost (11,300, PLAN §122) is not counted
  // the months add up to the books, and to the cash
  for (const k of KINDS) assert.equal(ms.reduce((s, e) => s + e[k], 0) + w.money.month[k], w.money.total[k], k);
  let cash = MONEY.start; for (const e of ms) { const loan = e.m ? ms[e.m - 1].loan : 0; cash += sum(e) + e.loan - loan; assert.equal(e.cash, cash, `month ${e.m}`); }
  assert.deepEqual(w.books.years().slice(0, 5).map(y => y.year), [0, 1, 2, 3, 4]); assert.equal(w.books.years().reduce((s, y) => s + sum(y), 0), sum(w.money.total));
  for (const tr of w.trains.list.values()) assert.equal(tr.lost, false, 'every line leads both ways');
});

test('trains and stations have their own books, and the parts add up', () => {
  const { w, a, b, tr } = line(); for (let i = 0; i < 4 * TICKS_PER_MONTH + 10; i++) w.step();
  const S = [a, b].map(s => w.books.year(w.books.stations, s.id)), T = w.books.year(w.books.trains, tr.id), t = w.money.total;
  assert.ok(Math.abs(S[0][2] + S[1][2] - t.fares) < 10, 'both ends share what the trips earned'); assert.ok(Math.abs(S[0][2] - S[1][2]) < 1);
  assert.equal(T[0], t.fares); assert.equal(T[1], -t.running - t.upkeep - t.market - t.trains, 'its price too'); assert.ok(S[0][0] > 50 && S[0][1] > 50); assert.equal(w.books.trains.get(tr.id).months.length, 4);
  assert.ok(S[0][0] + S[1][0] >= S[0][1] + S[1][1], 'nobody gets off who did not get on');
  const t2 = w.trains.buy(tr.depot, 'tank', ['coach']); assert.ok(t2.id, t2.why); assert.ok(w.books.trains.has(t2.id)); assert.ok(w.trains.sell(t2.id)); w.stations.remove(b.id); for (let i = 0; i < TICKS_PER_MONTH; i++) w.step(); assert.deepEqual([...w.books.trains.keys()], [tr.id]); assert.deepEqual([...w.books.stations.keys()], [a.id]);
});

test('buying and building move cash into value; only the newest months are kept', () => {
  const { w } = line(), v = w.books.value(), c = w.money.cash; w.money.borrow(); assert.equal(w.books.value(), v, 'a loan makes nobody richer');
  const d = [...w.stations.depots.values()][0]; for (let i = 0; i < 600; i++) w.step(); w.stores.kept.iron = 0; const iron = w.trains.bill('tank', ['coach']), scrap = Object.entries(iron).reduce((s, [k, n]) => s + n * w.stores.price(k, true), 0), v1 = w.books.value(), c1 = w.money.cash, t2 = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(t2.id, t2.why); assert.ok(c1 - w.money.cash > 3000 && Math.abs(v1 - w.books.value() - scrap) < 3, 'a train keeps its price; its iron is gone'); assert.ok(c > 0);
  for (let i = 0; i < KEEP + 5; i++) { w.tick = (i + 1) * TICKS_PER_MONTH; w.books.month(); } assert.equal(w.books.months.length, KEEP); assert.equal(w.books.months.at(-1).m, KEEP + 4); for (const b of w.books.trains.values()) assert.ok(b.months.length <= KEEP_ONE);
});

test('difficulty names the two sliders; when everything is dearer the bank lends more and there are more goods to begin with', () => {
  for (const [k, r] of Object.entries(MONEY.levels)) { assert.equal(levelOf(r), k); assert.deepEqual(Object.keys(r).sort(), [...RULES].sort()); } assert.equal(levelOf({ income: 5, costs: 9 }), 'custom');
  const at = costs => new World('level', { size: 64, rules: { costs } }), n = at(5), hard = at(10), cheap = at(0);
  assert.equal(n.money.loanMax, MONEY.loanMax); assert.equal(hard.money.loanMax, 4 * MONEY.loanMax); assert.equal(cheap.money.loanMax, MONEY.loanMax);
  for (const k in STORES.start) { assert.equal(n.stores.have[k], STORES.start[k]); assert.equal(hard.stores.have[k], 4 * STORES.start[k]); assert.equal(cheap.stores.have[k], STORES.start[k]); }
  const relaxed = play('d1', 1, { rules: MONEY.levels.relaxed }), dear = play('d1', 1, { rules: MONEY.levels.hard }), top = play('d1', 1, { rules: { costs: 10 }, cheap: true });
  assert.ok(relaxed.gain > dear.gain + 20000, `${relaxed.gain} and ${dear.gain}`); assert.ok(top.w.trains.list.size, 'a first line can be built at the dearest');
  assert.ok(play('d1', 2, { rules: MONEY.levels.hard }).cash.at(-1) > dear.cash.at(-1), 'hard still earns');
});

test('kept in a save; a v25 save begins its books now; damaged ones are refused', () => {
  const { w } = line(); for (let i = 0; i < 2 * TICKS_PER_MONTH + 7 * TICKS_PER_DAY; i++) w.step();
  const s = JSON.parse(JSON.stringify(w.toSave())), o = World.fromSave(s, w.map); assert.deepEqual(o.books.export(), JSON.parse(JSON.stringify(w.books.export()))); assert.equal(o.hash(), w.hash());
  for (let i = 0; i < TICKS_PER_MONTH; i++) { w.step(); o.step(); } assert.equal(o.hash(), w.hash()); assert.equal(o.books.months.length, 3);
  const old = JSON.parse(JSON.stringify(s)); old.v = 25; delete old.game.books; const p = World.fromSave(old, w.map); assert.equal(p.books.months.length, 0); for (let i = 0; i < TICKS_PER_MONTH; i++) p.step(); assert.equal(p.books.months[0].m, 2);
  for (const f of [b => { b.months[0][3] = 'x'; }, b => { b.stations[0][1] = [1]; }, b => { delete b.trains; }]) { const bad = JSON.parse(JSON.stringify(s)); f(bad.game.books); assert.throws(() => World.fromSave(bad, w.map), /damaged/); }
});

test('Route never ends on a stub that leads away from the line', () => {
  for (const at of [60, 61, 62]) {                                       // track from x = 60 to 89: from the east, a join just before its west end leads nowhere
    const w = flatWorld('stub'); lay(w, 60, 44, 2, 0, '30S'); const r = routeSteps(w.track, { x: 100, y: 20, ground: true }, { x: at, y: 44, track: true }); assert.equal(r.error, null); assert.ok(r.joined);
    const p = planPieces(w.track, r.head, r.steps); assert.notEqual(w.builder.build(p.pieces, p.spans).status, 'red'); const s = w.stations.add(80, 44, 4), d = w.stations.addDepot(r.head.x, r.head.y); assert.ok(s.id && d.id, `${s.why} ${d.why}`);
    const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(t.id, t.why); w.orders.set(t, [{ id: s.id }]); for (let i = 0; i < 3000 && t.station !== s.id; i++) w.step(); assert.equal(t.station, s.id, `joined at ${at}`);
  }
  const { w } = play('d1', 1, { lines: 2 }); for (const tr of w.trains.list.values()) assert.deepEqual(w.orders.round(tr).missing, []);
});

test('graphs: round steps with zero on the axis, short sums, one point per value', () => {
  assert.deepEqual(ticksOf(0, 100), [0, 50, 100]); for (const [a, b] of [[0, 1], [3, 97], [-40, 900], [-8000, -10], [95000, 260000]]) { const t = ticksOf(a, b); assert.ok(t.includes(0) && t[0] <= a && t.at(-1) >= b && t.length <= 7, `${t}`); }
  assert.equal(short(125000), '£125K'); assert.equal(short(-2500), '−£2,500'); assert.equal(short(1.25e6), '£1.3M');
  for (const bars of [false, true]) for (const n of [1, 2, 60]) { const g = graph('a', { bars, label: 'a', xs: Array(n).fill('m'), marks: [[0, 'x']], series: [{ name: 's', colour: '#fff', low: '#000', values: Array.from({ length: n }, (_, i) => i * 100 - 200) }] }); assert.ok(!/NaN|undefined|Infinity/.test(g.html), g.html); assert.equal(g.points.x.length, n); }
});
