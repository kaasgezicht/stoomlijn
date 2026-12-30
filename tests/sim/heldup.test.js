// The engine in front, also among other trains (W3, PLAN §126): the player's saves, each train alone and all together; waiting at a passing place without
// driving off again; turning back for the same train twice and no more; the engine's side on the way to a depot; what the panel says of a loop.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { World } from '../../sim/world.js';
import { lengthOf, partsOf } from '../../sim/rail/trains.js';
import { outlook } from '../../sim/rail/outlook.js';
import { findWay } from '../../sim/rail/wayfind.js';
import { TWICE, REST } from '../../sim/rail/orders.js';
import { flatWorld, lay, touching } from './layouts.js';
import { setUp } from './frontcases.js';

const load = f => { const w = World.fromSave(JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`players/${f}.stoom`, import.meta.url))))); w.stores.have.coal = 5000; return w; };
/** Half an hour of a player's save with the trains `only` running (null: all that have stops): per train { back (share of the way), turns, calls, late (share in the last third) }. */
function player(f, only = null, back = false, steps = 18000) {
  const w = load(f), T = w.trains.list, out = new Map();
  for (const t of [...T.values()]) { if (!t.orders.length || (only && t.id !== only)) { T.delete(t.id); continue; } t.hold = false; if (back) { w.trains.turnRound(t.id); } out.set(t, { run: 0, back: 0, last: 0, lastBack: 0, turns: 0, calls: 0, flip: t.flip, st: t.station }); }
  w.trains.refreshOcc(); w.claims.restore();
  for (let i = 0; i < steps; i++) {
    w.step(); if (i % 50 === 0) assert.deepEqual(touching(w), []);
    for (const [t, o] of out) { const m = t.lastMove; o.run += m; if (t.flip) o.back += m; if (i > steps * 2 / 3) { o.last += m; if (t.flip) o.lastBack += m; } if (t.flip !== o.flip) { o.turns++; o.flip = t.flip; } if (t.station && t.station !== o.st) o.calls++; o.st = t.station; }
  }
  return [...out].map(([t, o]) => ({ id: t.id, turns: o.turns, calls: o.calls, back: o.back / Math.max(1, o.run), late: o.lastBack / Math.max(1, o.last) }));
}

for (const f of ['fenley', 'fenley1', 'fenley2']) {
  test(`the player's save ${f}, both trains running: neither turns to and fro, and each has its engine in front`, () => {
    for (const r of player(f)) { assert.ok(r.back <= 0.1 && r.late <= 0.1, JSON.stringify(r)); assert.ok(r.turns <= 4, JSON.stringify(r)); assert.ok(r.calls >= 7, JSON.stringify(r)); }
  });
  test(`the player's save ${f}, each train alone, starting either way round`, () => {
    for (const id of [1, 2]) for (const back of [false, true]) { const [r] = player(f, id, back, 12000); assert.ok(r.late <= 0.1, `${back} ${JSON.stringify(r)}`); }
  });
}

/** A line with a passing place in the middle, a train at each end; signals of a kind or none. */
function single({ sig = 'block', bypass = true, cars = 2, far = 170, every = false, lead = 0 } = {}) {
  const Y = 44, w = flatWorld('single', 208, 96); lay(w, 4, Y, 2, 0, `${far + 10}S`); if (bypass) assert.ok(lay(w, 80, Y, 2, 0, 'R 3S L 20S L 3S R'));
  const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12 / 208)));
  if (every) for (const e of [...w.graph.edges.values()]) if (e.pieces.length >= 12) for (const l of [e.pieces, [...e.pieces].reverse()]) { const q = l.find((q, i) => i && q[2] === 0); for (const s of [0, 2]) assert.equal(w.signals.add(q[0], q[1], 0, s, sig), null); }      // at both ends of every stretch, both ways
  else if (sig && bypass) for (const [x, y, s] of [[86, Y, 2], [100, Y, 0], [87, y2, 2], [100, y2, 0]]) assert.equal(w.signals.add(x, y, 0, s, sig), null);
  const a = w.stations.add(20, Y, 4), b = w.stations.add(far, Y, 4), d1 = w.stations.addDepot(4, Y), d2 = w.stations.addDepot(far + 13, Y), trs = [];
  const buy = (d, o) => { for (let i = 0; i < 3000; i++) { const t = w.trains.buy(d.id, 'mixed', Array(cars).fill('coach')); if (t.id) { w.orders.set(t, o.map(s => ({ id: s.id }))); trs.push(t); return; } w.step(); } assert.fail('no train'); };
  buy(d1, [b, a]); for (let i = 0; i < lead; i++) w.step(); buy(d2, [a, b]); return { w, trs, a, b };
}
/** Turns away from the stations and calls, over some steps. */
function count(w, trs, steps) {
  const c = trs.map(t => ({ turns: 0, calls: 0, flip: t.flip, st: t.station }));
  for (let i = 0; i < steps; i++) { w.step(); trs.forEach((t, k) => { const o = c[k], x = t.path.at(-1).x; if (t.flip !== o.flip) { o.flip = t.flip; if (x > 32 && x < 160) o.turns++; } if (t.station && t.station !== o.st) o.calls++; o.st = t.station; }); }
  return c;
}

test('a train that waits at a passing place stays there until the other has come by: nobody turns back on the open line', () => {
  let all = 0;                                               // one is let by: with path signals and 700 steps both come to the place at the very same moment, onto one track
  for (const sig of ['block', 'path', '']) for (const lead of [0, 150, 400, 700]) {
    const { w, trs } = single({ sig }); trs[1].hold = true; for (let i = 0; i < lead; i++) w.step(); trs[1].hold = false; const c = count(w, trs, 12000);
    all += c[0].turns + c[1].turns; assert.ok(c[0].turns + c[1].turns <= 1, `${sig || 'no signals'}, ${lead} steps: ${JSON.stringify(c)}`); assert.ok(c[0].calls > 9 && c[1].calls > 9, `${sig}, ${lead}: ${JSON.stringify(c)}`);
  }
  assert.ok(all <= 1, `${all}`);
});

test('signals at both ends of every stretch: the train stops at the one where it fits, not at the one where it comes in, and stays there', () => {
  for (const [sig, cars, lead] of [['block', 2, 400], ['block', 4, 150], ['block', 1, 0], ['path', 1, 400], ['path', 2, 150], ['path', 4, 150]]) {      // before W3 all of these locked within a few minutes
    const { w, trs } = single({ sig, cars, lead, every: true }), c = count(w, trs, 9000); assert.ok(c[0].turns + c[1].turns <= 1, `${sig} ${cars} ${lead}: ${JSON.stringify(c)}`); assert.ok(c[0].calls >= 12 && c[1].calls >= 12, `${sig} ${cars} ${lead}: ${JSON.stringify(c)}`);
  }
});

test('no place to pass, on a short line: a train turns back twice for the same one, then waits long enough for the player to be told, and only then tries again', () => {
  const { w, trs } = single({ bypass: false, far: 66 }), O = w.orders, gives = O.gives.bind(O), gaveUp = O.gaveUp.bind(O), at = new Map(trs.map(t => [t, []])); let waited = 0, told = false;
  O.moved = () => {};                                        // as if neither got anywhere: nothing changes
  O.gives = t => { at.get(t).push(w.tick); gives(t); }; O.gaveUp = t => { const no = gaveUp(t); if (no) waited++; return no; };
  for (let i = 0; i < 9000; i++) { w.step(); if (w.stuck.list.some(a => trs.every(t => a.ids.includes(t.id)))) told = true; }
  for (const [t, l] of at) for (let k = TWICE; k < l.length; k++) assert.ok(l[k] - l[k - 1] >= REST, `train ${t.id}: ${l}`);
  assert.ok([...at.values()].some(l => l.length > TWICE), `it tries again: ${[...at.values()].join(' and ')}`); assert.ok(waited > 3, `${waited}`); assert.ok(told, 'the player is told');
});

test('how often it turned back is saved, and forgotten when one of them calls at a station or the track changes', () => {
  const { w, trs: [a, b] } = single(); a.behind = b.id; assert.equal(w.orders.gaveUp(a), false);
  w.orders.gives(a); assert.equal(w.orders.gaveUp(a), false, 'once'); w.orders.gives(a); assert.equal(w.orders.gaveUp(a), true, 'twice');
  const r = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map), c = r.trains.list.get(a.id); assert.equal(r.orders.gaveUp(c), true, 'kept in the save');
  r.orders.moved(r.trains.list.get(b.id)); assert.equal(r.orders.gaveUp(c), false, 'the other one has moved on');
  assert.equal(w.orders.gaveUp(a), true); w.graph.version++; assert.equal(w.orders.gaveUp(a), false, 'a signal or the track');
});

test('to a depot and to mend track the side of the engine counts for half of what it does on a route', () => {
  const { w, trs: [tr] } = setUp('no loop', { back: true }); for (let i = 0; i < 40; i++) w.step(); assert.ok(tr.flip && tr.v > 0);
  const [d] = w.stations.depots.values(), goal = [{ x: d.x, y: d.y, p: d.p }], cost = (goals, mind) => findWay(w, tr, goals, { free: true, mind }).cost;
  w.orders.toDepot(tr); tr.v = 1; const [none, half, all] = [0, 0.5, true].map(m => cost(goal, m)); assert.ok(none + 5 < half && half + 5 < all, `${none} ${half} ${all}`);
  assert.ok(Math.abs(w.orders.way(tr, { free: true }).cost - half) < 1e-6);
  tr.depotRun = ''; const s = w.stations.list.values().next().value, job = [s.x + 40, s.y, 0]; tr.job = new Map([[w.trains.key(...job), job]]);      // the same for track to mend
  const at = w.orders.goals(tr, 'job'); assert.ok(at.length); assert.ok(Math.abs(w.orders.way(tr, { free: true }).cost - cost(at, 0.5)) < 1e-6);
});

test('out of storage a train comes with its engine in front, whichever way it went in', () => {
  const { w, trs: [tr] } = setUp('no loop', { back: true }); for (let i = 0; i < 40; i++) w.step(); assert.ok(tr.flip);
  w.orders.toDepot(tr); for (let i = 0; i < 9000 && !w.storage.has(tr); i++) w.step(); assert.ok(w.storage.has(tr)); w.storage.send(tr); for (let i = 0; i < 100 && !w.trains.list.has(tr.id); i++) w.step();
  const o = w.trains.list.get(tr.id); assert.equal(o.flip, false);
});

/** What the panel would say of a train after some steps, while its engine is at the back. */
const says = (w, tr, from = 0, steps = 6000) => { const c = new Set(); for (let i = 0; i < steps; i++) { w.step(); if (i >= from && i % 25 === 0 && tr.flip) { const o = outlook(w, tr); c.add(o ? o.kind : 'nothing'); } } return [...c].sort().join(); };
test('what is said of a train with its engine at the back: where it comes to the front, or why the loop is of no use to it', () => {
  const on = (name, o) => { const { w, trs: [tr] } = setUp(name, { back: true, ...o }); return [w, tr]; };
  assert.equal(says(...on('loops past both stations')), 'front'); assert.equal(says(...on('ring')), 'front');
  assert.match(says(...on('loops before both stations'), 3000), /^(front,)?loop$/); assert.equal(says(...on('triangles before both stations'), 3000), 'front');
  assert.equal(says(...on('no loop'), 3000), 'none'); assert.equal(says(...on('loop past one station'), 3000), 'none'); assert.equal(says(...on('loop halfway, for both ways'), 3000), 'aside');
  { const [w, tr] = on('loops past both stations'); for (let i = 0; i < 300; i++) w.step(); tr.wagons = Array(10).fill('longTimber'); tr.len = lengthOf(partsOf(tr.loco, tr.wagons)); w.orders.replan(tr); assert.equal(says(w, tr, 1500), 'short'); const o = outlook(w, tr); if (o) assert.ok(o.len < o.train); }
  { const [w, tr] = on('loops past both stations'); for (const e of [...w.graph.edges.values()]) if (e.a === e.b) { const [x, y, p] = e.pieces[e.pieces.length >> 1]; for (const s of [0, 1, 2, 3]) w.signals.add(x, y, p, s, 'oneway'); } assert.equal(says(w, tr, 1500), 'oneWay'); }
  const { w, trs: [tr] } = setUp('no loop'); assert.equal(outlook(w, tr), null, 'nothing with the engine in front'); tr.flip = true; w.orders.set(tr, []); assert.equal(outlook(w, tr), null, 'nor without stops');
});

test('the player\'s save fenton: two trains nose to nose beside a station, one goes back and both run on, whenever they meet (PLAN §130.1)', () => {
  for (const k of [-1, 12, 16]) {                              // as saved; and twice with one held up for a while: 12 and 16 meet where the tank engine comes out of the siding
    const w = load('fenton'), t = [1, 2].map(i => w.trains.list.get(i)); if (k < 0) assert.ok(t[0].behind === 2 && t[1].behind === 1, 'they wait for each other');
    else { for (let i = 0; i < 3000 && t.some(q => q.behind); i++) w.step(); for (let i = 0; i < k * 137; i++) w.step(); t[k % 2].hold = true; for (let i = 0; i < 60 + k * 90; i++) w.step(); t[k % 2].hold = false; }
    const st = t.map(q => q.station), last = [0, 0], calls = [0, 0]; for (let i = 0; i < 14000; i++) { w.step(); w.stores.have.coal = 5000; if (i % 50 === 0) assert.deepEqual(touching(w), []); t.forEach((q, j) => { if (q.station && q.station !== st[j]) { calls[j]++; last[j] = i; } st[j] = q.station; }); }
    assert.ok(calls.every(c => c >= 2) && last.every(i => i > 10000), `${k}: calls ${calls}, the last at ${last}`);
  }
});
