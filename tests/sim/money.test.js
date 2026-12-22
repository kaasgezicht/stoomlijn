// FT1: money and passengers on small flat maps with two (or three) villages beside a line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { readSave } from '../../sim/save.js';
import { MONEY } from '../../sim/data.js';
import { KINDS, runningOf } from '../../sim/money.js';
import { fareOf, crowdCap } from '../../sim/rail/passengers.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../../sim/clock.js';

const run = (w, n) => { for (let i = 0; i < n; i++) w.step(); };
const village = (id, cx, built = 5) => ({ id, x: cx - 7, y: 14, w: 15, h: 15, cx, cy: 21, built, name: `V${id}` });

/** A straight line along y = 10 from x = 5, `len` tiles; villages at the given middles; a depot on its first tile. */
function line(len, middles = [15, len - 3], pace = 'normal') {
  const size = Math.ceil((len + 40) / 16) * 16, map = new TileMap(size, 48);
  map.heights.fill(4);
  map.sites = { villages: middles.map((cx, i) => village(i, cx)), industries: [] };
  const w = new World('money', { map, pace });
  layPath(w.track, { x: 5, y: 10, side: 2, h: 0, z: 16 }, `${len + 6}S`);
  const d = w.stations.addDepot(5, 10);
  return { w, d };
}
const sum = b => KINDS.reduce((s, k) => s + b[k], 0);

test('a new company has the starting cash and no loan', () => {
  const { w } = line(40);
  assert.equal(w.money.loan, 0);
  assert.equal(w.money.cash, MONEY.start - MONEY.depot, 'the depot was paid for');
  assert.equal(w.money.total.build, -MONEY.depot);
});

test('villages make passengers at the stations that reach them, up to the crowd limit', () => {
  const { w } = line(120);
  const a = w.stations.add(12, 10, 4), b = w.stations.add(120, 10, 4), lone = w.stations.add(60, 10, 2, 'halt');
  assert.equal(w.passengers.rateAt(a.id), 5 * MONEY.passengers.perHouse);
  assert.equal(w.passengers.rateAt(lone.id), 0, 'no village in reach');
  run(w, TICKS_PER_DAY * 2);
  assert.equal(w.passengers.waitingAt(a.id), 2 * 5 * MONEY.passengers.perHouse);
  assert.equal(w.passengers.waitingAt(lone.id), 0);
  run(w, TICKS_PER_DAY * 20);
  assert.equal(w.passengers.waitingAt(b.id), crowdCap(b), 'the crowd stops at the limit');
  // a second station by the same village shares its passengers
  const a2 = w.stations.add(22, 10, 2, 'halt', true);
  assert.equal(w.passengers.rateAt(a.id) + w.passengers.rateAt(a2.id), 5 * MONEY.passengers.perHouse);
});

test('a train between two villages earns money', () => {
  const { w, d } = line(200);
  const a = w.stations.add(12, 10, 4), b = w.stations.add(206, 10, 4);
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  assert.ok(tr.id, tr.why);
  const cash0 = w.money.cash;
  run(w, TICKS_PER_DAY * 40);
  const books = w.money.trains.get(tr.id).year;
  assert.ok(w.money.total.fares > 20000, `fares ${w.money.total.fares}`);
  assert.ok(books.income > books.costs, `the train has paid for itself (${books.income} in, ${books.costs} out)`);
  assert.ok(w.money.cash > cash0 + 10000, `cash rose from ${cash0} to ${w.money.cash}`);
  assert.equal(w.money.total.running, -Math.round(runningOf('tank', ['coach', 'coach'])) * 40, 'running costs every day');
  assert.ok(w.money.popups.length > 0 && w.money.popups.every(p => p.train === tr.id && p.amount > 0), 'pop-ups over the train');
});

test('half get off at the next station, the rest one later; at the end of the line all get off', () => {
  const { w, d } = line(200, [15, 105, 197]);
  const a = w.stations.add(12, 10, 4), m = w.stations.add(105, 10, 4), b = w.stations.add(206, 10, 4);
  run(w, TICKS_PER_DAY * 4);                      // about 50 wait at each
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
  const calls = [], call = w.passengers.call.bind(w.passengers);
  w.passengers.call = (t, id) => { const r = call(t, id); calls.push({ id, ...r, riding: w.passengers.onBoard(t.id).n }); return r; };
  while (calls.length < 4) w.step();
  const [atA, atM, atB, back] = calls;
  assert.equal(atA.id, a.id); assert.equal(atA.off, 0); assert.ok(atA.on >= 50, `${atA.on} board`);
  assert.equal(atM.id, m.id); assert.equal(atM.off, Math.ceil(atA.on / 2), 'half get off at the next station');
  assert.ok(atM.paid > 0);
  assert.equal(atB.id, b.id); assert.equal(atB.riding, atB.on, 'at the end of the line everyone gets off');
  assert.equal(atB.off, atA.on - atM.off + atM.on);
  assert.equal(back.id, m.id, 'then it runs back');
});

test('nobody pays for riding back to where they got on', () => {
  const { w } = line(40);
  const a = w.stations.add(12, 10, 4);
  assert.equal(fareOf(a, a, 3000, false), 0);
  const b = w.stations.add(40, 10, 4);
  assert.ok(fareOf(a, b, 1000, true) > fareOf(a, b, 1000, false), 'first class pays more');
  assert.ok(fareOf(a, b, 300 / PACE, false) > fareOf(a, b, 3000 / PACE, false), 'a fast run pays more');
});

test('money keeps balance: income − costs = change in cash over a long run', () => {
  const { w, d } = line(160);
  w.stations.add(12, 10, 4); const b = w.stations.add(166, 10, 4);
  w.money.borrow(); w.money.borrow();
  const t1 = w.trains.buy(d.id, 'tank', ['coach', 'first']);
  run(w, TICKS_PER_MONTH * 3);
  w.trains.sell(t1.id);
  w.stations.remove(b.id);
  w.money.repay();
  run(w, TICKS_PER_MONTH);
  const m = w.money;
  assert.equal(m.cash, MONEY.start + m.loan + sum(m.total), `cash ${m.cash}, loan ${m.loan}, books ${JSON.stringify(m.total)}`);
  assert.ok(m.total.interest < 0, 'interest was paid');
  assert.equal(m.loan, MONEY.loanStep);
});

test('no building or buying without the cash; the game goes on', () => {
  const { w, d } = line(60);
  w.money.cash = 50;
  assert.equal(w.stations.plan({ x: 30, y: 10, len: 4, cls: 'station' }).why, 'money');
  assert.equal(w.stations.add(30, 10, 4).why, 'money');
  assert.equal(w.trains.buy(d.id, 'tank', []).why, 'money');
  const r = w.builder.check([{ x: 30, y: 20, p: 0, za: 16, zb: 16 }]);
  assert.equal(r.status, 'red'); assert.ok(r.reasons.some(x => x.code === 'money'));
  w.money.cash = 1e6;
  const tr = w.trains.buy(d.id, 'tank', []);
  w.money.cash = -50;
  run(w, TICKS_PER_DAY);
  assert.ok(w.money.cash < -50, 'running costs go on below zero');
  assert.equal(w.money.repay(), 0, 'nothing to repay with');
  assert.ok(w.trains.list.has(tr.id), 'the train keeps running');
});

test('interest is charged monthly; the loan has a limit', () => {
  const { w } = line(30);
  for (let i = 0; i < 20; i++) w.money.borrow();
  assert.equal(w.money.loan, MONEY.loanMax);
  run(w, TICKS_PER_MONTH);
  assert.equal(w.money.last.interest, -Math.round(MONEY.loanMax * MONEY.interest / 12));
  assert.equal(w.money.month.interest, 0, 'a new month starts');
});

test('the Long game halves fares and running costs', () => {
  const runFor = pace => {
    const { w, d } = line(120, undefined, pace);
    w.stations.add(12, 10, 4); w.stations.add(126, 10, 4);
    w.trains.buy(d.id, 'tank', ['coach']);
    run(w, TICKS_PER_DAY * 20);
    return w.money.total;
  };
  const n = runFor('normal'), l = runFor('long');
  assert.equal(l.running * 2, n.running);
  assert.ok(Math.abs(l.fares * 2 - n.fares) <= 20, `fares ${n.fares} and ${l.fares}`);
});

test('taking a station or depot away gives half its price back; selling a train its price', () => {
  const { w, d } = line(40);
  const s = w.stations.add(20, 10, 4), before = w.money.cash, paid = -w.money.total.build - MONEY.depot;
  w.stations.remove(s.id);
  assert.equal(w.money.cash - before, Math.round(paid * MONEY.refund));
  const tr = w.trains.buy(d.id, 'tank', ['coach']), c = w.money.cash;
  w.trains.sell(tr.id);
  assert.equal(w.money.cash - c, 3500 + 1200);
});

test('money and passengers survive a save; an older save starts with the starting cash', () => {
  const { w, d } = line(100);
  w.stations.add(12, 10, 4); w.stations.add(106, 10, 4);
  w.trains.buy(d.id, 'tank', ['coach']); w.money.borrow();
  run(w, TICKS_PER_DAY * 6);
  const save = JSON.parse(JSON.stringify(w.toSave()));
  const w2 = World.fromSave(save, w.map);
  assert.deepEqual(w2.money.export(), w.money.export());
  assert.deepEqual(w2.passengers.export(), w.passengers.export());
  run(w, 2000); run(w2, 2000);
  assert.equal(w2.hash(), w.hash(), 'they run on the same');
  const old = JSON.parse(JSON.stringify(save)); old.v = 8; delete old.game.money; delete old.game.pax;
  const g = readSave(old).game;
  assert.equal(g.money.cash, MONEY.start); assert.equal(g.money.loan, 0); assert.deepEqual(g.pax.riders, []);
});
