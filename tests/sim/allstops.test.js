// Trains set the switches, never the player (PLAN §119): a train without stops waits and the player hears of it; "All suitable stations"
// gives it every station that suits its wagons and that it can get to, on a line, a ring and a branched net.
import { oldTrain } from './oldworks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { suits, visitAll } from '../../sim/rail/allstops.js';
import { MAX_ORDERS } from '../../sim/rail/orders.js';
import { alertText } from '../../ui/trainlist.js';
import { flatWorld, lay } from './layouts.js';
import { setUp } from './frontcases.js';

const Y = 44, run = (w, n) => { for (let i = 0; i < n; i++) w.step(); }, ids = tr => tr.orders.map(o => o.id);
function line(xs, len = 140) { const w = flatWorld('all', len + 20); lay(w, 4, Y, 2, 0, `${len}S`); return { w, st: xs.map(x => w.stations.add(x, Y, 4).id), d: w.stations.addDepot(4, Y) }; }

test('a train without stops stays where it is, and the player is told after ten seconds, once', () => {
  const { w, d } = line([20, 60]), tr = w.trains.buy(d.id, 'tank', ['coach']), at = JSON.stringify(tr.path);
  run(w, 90); assert.equal(w.stuck.list.length, 0, 'time to give it stops'); run(w, 500); assert.equal(JSON.stringify(tr.path), at);
  assert.deepEqual(w.stuck.list.map(a => [a.kind, a.ids]), [['nostops', [tr.id]]]); assert.match(alertText(w, w.stuck.list[0]), /no stops/);
  tr.hold = true; run(w, 20); assert.equal(w.stuck.list.length, 0, 'not one the player stopped'); tr.hold = false; run(w, 20); assert.equal(w.stuck.list.length, 1);
  visitAll(w, tr); run(w, 20); assert.equal(w.stuck.list.length, 0); assert.ok(tr.v > 0);
});

test('a train whose stops are taken off brakes and waits; it can still go to a depot; a repair train without work is no alert', () => {
  const { w, d } = line([20, 60]), tr = w.trains.buy(d.id, 'tank', ['coach']); visitAll(w, tr); run(w, 150); assert.ok(tr.v > 0);
  w.orders.set(tr, []); let most = 0, v = tr.v; for (let i = 0; i < 300; i++) { w.step(); most = Math.max(most, v - tr.v); v = tr.v; } assert.equal(tr.v, 0); assert.ok(most < 0.6, `brakes as when the player stops it (${most})`);
  w.orders.toDepot(tr); run(w, 3000); assert.ok(w.trains.inDepot(tr) && tr.hold);
  const q = line([20]), works = oldTrain(q.w, q.d.id, 'tank', ['works']); run(q.w, 300); assert.equal(works.v, 0); assert.equal(q.w.stuck.list.length, 0);
});

test('on a line it calls at every station there and back, on a ring round and round', () => {
  const { w, st: [a, b, c, e], d } = line([12, 40, 70, 110]), tr = w.trains.buy(d.id, 'tank', ['coach']); assert.deepEqual(visitAll(w, tr), { n: 4, left: 0 });
  assert.deepEqual(ids(tr), [a, b, c, e, c, b]); const calls = []; for (let i = 0; i < 6000; i++) { w.step(); if (tr.station && calls.at(-1) !== tr.station) calls.push(tr.station); }
  assert.deepEqual(calls.slice(0, 7), [a, b, c, e, c, b, a]);
  const r = setUp('ring, stations on both sides'); visitAll(r.w, r.trs[0]); assert.equal(ids(r.trs[0]).length, 2);
});

test('it chooses its way at every switch, however they lie', () => {
  const w = flatWorld('fork'); lay(w, 4, Y, 2, 0, '130S'); lay(w, 60, Y, 2, 0, 'R 3S L 40S'); const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(Math.floor(k / 12) / 160)));
  const st = [w.stations.add(20, Y, 4), w.stations.add(110, Y, 4), w.stations.add(90, y2, 4)], d = w.stations.addDepot(4, Y), tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(st.every(s => s.id));
  assert.equal(visitAll(w, tr).n, 3); const seen = new Set(), set = new Set(); for (let i = 0; i < 6000; i++) { w.step(); if (tr.station) seen.add(tr.station); set.add(JSON.stringify([...w.trains.switches])); } assert.equal(seen.size, 3); assert.ok(set.size > 1, 'the train set the switch');
});

test('only stations that suit the wagons', () => {
  const s = cls => ({ cls });
  for (const [wagons, want] of [[['coach'], 'station halt'], [['coach', 'works'], 'station halt'], [['longTimber'], 'wood'], [['longTimber', 'coach'], 'station halt wood'], [['bigHopper'], 'bulk'], [['bigHopper', 'coach'], 'station halt bulk'], [['works'], ''], [[], '']])
    assert.equal(['station', 'halt', 'wood', 'bulk'].filter(c => suits(wagons, s(c))).join(' '), want, wagons.join());
});

test('a hopper train on a line with a village station between mine and factory only calls at those two', () => {
  const map = new TileMap(128, 48); map.heights.fill(4);
  map.sites = { villages: [], industries: [{ id: 0, type: 'coalmine', x: 12, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [12, 20, 19, 20] }, { id: 1, type: 'factory', x: 72, y: 17, w: 10, h: 4, rot: 0, z: 4, track: [72, 20, 81, 20] }] };
  const w = new World('goods', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '84S'); w.industries.wood = 200; w.goals.done.add('bulk'); w.money.cash = 1e6; w.stores.have.iron = 500;
  const a = w.stations.add(13, 20, 0, 'bulk'), v = w.stations.add(40, 20, 4), b = w.stations.add(75, 20, 0, 'bulk'), d = w.stations.addDepot(5, 20); assert.ok(a.id && v.id && b.id && d.id);
  const tr = w.trains.buy(d.id, 'tank', ['bigHopper', 'bigHopper']); assert.equal(visitAll(w, tr).n, 2); assert.deepEqual(ids(tr).sort(), [a.id, b.id].sort());
  let iron = 0; for (let i = 0; i < 6000; i++) { w.step(); iron = Math.max(iron, w.industries.get(1).stock); } assert.ok(iron > 0, 'coal was brought');
});

test('what it can\'t reach is left out; nothing that suits changes nothing; the list has an end', () => {
  const { w, st, d } = line([12, 40]); lay(w, 4, 70, 2, 0, '40S'); assert.ok(w.stations.add(20, 70, 4).id); const tr = w.trains.buy(d.id, 'tank', ['coach']);
  assert.deepEqual(visitAll(w, tr), { n: 2, left: 1 }); assert.deepEqual(ids(tr), st); tr.wagons = ['longTimber']; assert.deepEqual(visitAll(w, tr), { n: 0, left: 0 }); assert.deepEqual(ids(tr), st);
  const many = line(Array.from({ length: 28 }, (_, i) => 6 + i * 10), 300), t = many.w.trains.buy(many.d.id, 'tank', []); t.wagons = ['coach']; const r = visitAll(many.w, t); assert.equal(r.n, MAX_ORDERS); assert.equal(r.left, 28 - MAX_ORDERS); assert.equal(t.orders.length, MAX_ORDERS);
});
