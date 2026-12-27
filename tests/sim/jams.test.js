// Out of a jam by hand (V13, PLAN §92): passing a signal at red, once and on sight; one-way signals from behind; turning before a red signal; the
// known layouts that lock, cleared by a driver; at random among other trains nothing ever touches, and a save goes on the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, wander } from './wander.js';
import { Rng } from '../../sim/rng.js';
import { readSave, SAVE_VERSION } from '../../sim/save.js';
import { flatWorld, lay, randomLayout, touching } from './layouts.js';

const steps = (w, n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) { w.step(); if (i % 5 === 0) assert.deepEqual(touching(w), []); } return i; };
const head = tr => tr.path[tr.path.length - 1], kmh = (w, tr) => w.trains.speedKmh(tr);
/** A line with a depot at each end; a train standing (held) with its head near x, and one more at the depot, driven. */
function two(x, kind, { signal = 40, side = 0 } = {}) {
  const w = wander(flatWorld('jam')); lay(w, 5, 40, 2, 0, '110S'); const d = w.stations.addDepot(5, 40), D = w.driving, o = w.trains.buy(d.id, 'tank', ['coach']);
  D.take(o); D.set(o, 'reg', 4); steps(w, 3000, () => head(o).x >= x); D.set(o, 'reg', 0); D.set(o, 'brake', 3); steps(w, 300, () => o.v === 0); D.give(o); o.hold = true;
  if (kind) assert.equal(w.signals.add(signal, 40, 0, side, kind), null);
  const tr = w.trains.buy(d.id, 'mixed', ['coach', 'coach']); assert.ok(tr.id, tr.why); D.take(tr); D.set(tr, 'reg', 4); steps(w, 40); return { w, D, o, tr, d };
}

for (const kind of ['block', 'path']) test(`a red ${kind} signal holds the train; passed by hand it goes on, slowly, and stops behind the train there`, () => {
  const { w, D, o, tr } = two(60, kind); steps(w, 3000, () => tr.v > 5); assert.equal(D.heldBy(tr), 0, 'far off: nothing to pass'); assert.equal(D.pass(tr), false);
  steps(w, 3000, () => tr.v === 0); assert.equal(head(tr).x, 40); assert.ok(D.heldBy(tr)); assert.equal(D.look(tr).signal.go, false); steps(w, 100); assert.equal(head(tr).x, 40, 'it stays there by itself');
  assert.equal(D.pass(tr), true); assert.equal(D.heldBy(tr), 0); assert.equal(tr.drive.sight, false); steps(w, 100, () => tr.drive.sight); assert.ok(tr.drive.sight && !tr.drive.pass, 'one signal, once');
  let most = 0; steps(w, 3000, () => { most = Math.max(most, kmh(w, tr)); return tr.v === 0 && head(tr).x > 45; }); assert.ok(most > 10 && most <= 15.01, `on sight: ${most}`);
  const gap = o.path.find(q => q.x >= 0).x - head(tr).x; assert.ok(head(tr).x > 50 && gap >= 0 && gap <= 3, `close up behind it (${gap})`); assert.equal(tr.drive.guard, 'train'); assert.equal(tr.behind, o.id);
  o.hold = false; const D2 = w.driving; D2.set(tr, 'reg', 0); steps(w, 4); D2.reverse(tr); D2.set(tr, 'reg', 3); steps(w, 600, () => head(tr).x < 30); assert.ok(head(tr).x < 30, 'and back past the signal, seen from behind'); assert.equal(tr.drive.sight, false, 'alone again: at speed');
});

test('other trains take the block of a train that passed a red signal for taken', () => {
  const { w, D, o, tr, d } = two(70, 'block'); w.signals.add(25, 40, 0, 0, 'block'); steps(w, 3000, () => tr.v === 0 && head(tr).x === 40); D.pass(tr); steps(w, 20); steps(w, 2000, () => tr.v === 0); assert.ok(head(tr).x > 55); D.give(tr); tr.hold = true;
  const third = w.trains.buy(d.id, 'tank', []); steps(w, 2500); assert.equal(head(third).x, 40, 'it waits at the signal'); assert.ok(third.atRed); assert.ok([o.id, tr.id].includes(third.behind));
});

test('the permission ends: taken back by turning, by handing back, and useless once the signal is gone', () => {
  const at = () => { const L = two(60, 'block'); steps(L.w, 3000, () => L.tr.v === 0); assert.ok(L.D.pass(L.tr)); return L; };
  let L = at(); assert.equal(L.D.reverse(L.tr), 'now'); assert.equal(L.tr.drive.pass, 0); L = at(); L.D.give(L.tr); steps(L.w, 200); assert.equal(head(L.tr).x, 40);
  L = at(); L.w.signals.remove(40, 40, 0, 0); steps(L.w, 5); assert.equal(L.tr.drive.pass, 0);
});

test('a one-way signal from behind: the end of the way, until the driver passes it', () => {
  const { w, D, tr } = two(100, 'oneway', { signal: 50, side: 2 }); steps(w, 3000, () => tr.v === 0); assert.equal(head(tr).x, 49); assert.equal(tr.drive.guard, 'back'); assert.ok(D.look(tr).end.back); steps(w, 50); assert.equal(head(tr).x, 49);
  assert.equal(D.pass(tr), true); steps(w, 400, () => head(tr).x > 56); assert.ok(head(tr).x > 56, 'past it'); assert.ok(kmh(w, tr) <= 15.01);
});

/** A line from A to B with one loop (x 51 to 73), n trains; signals of a kind round the loop; or 'outer': block signals before it only. */
function loop(signals, n) {
  const w = wander(flatWorld('lock')); lay(w, 10, 40, 2, 0, '100S'); lay(w, 50, 40, 2, 0, 'R 7S L 14S L 7S R');
  const d = w.stations.addDepot(10, 40), A = w.stations.add(20, 40, 6), B = w.stations.add(98, 40, 6), sg = (x, y, s, k) => assert.equal(w.signals.add(x, y, 0, s, k), null);
  if (signals === 'path') { for (const y of [40, 44]) { sg(66, y, 0, 'path'); sg(58, y, 2, 'path'); } sg(48, 40, 0, 'path'); sg(78, 40, 2, 'path'); }
  if (signals === 'oneway') { sg(66, 40, 0, 'oneway'); sg(58, 44, 2, 'oneway'); sg(47, 40, 0, 'path'); sg(79, 40, 2, 'path'); }
  if (signals === 'outer') { sg(48, 40, 0, 'block'); sg(78, 40, 2, 'block'); for (const y of [40, 44]) { sg(68, y, 0, 'block'); sg(56, y, 2, 'block'); } }
  const ts = []; while (ts.length < n && w.tick < 5000) { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); if (t.id) { w.orders.set(t, [{ id: A.id }, { id: B.id }]); ts.push(t); } for (let k = 50; k--;) w.step(); }
  return { w, ts, A, B };
}
/** The driver takes one train of the jam after another, turns it, and drives it out of the way, past what holds it. Returns how many trains that took. */
function clear(w) {
  const D = w.driving, tried = new Set(); let n = 0;
  while (w.stuck.list.length && n < 12) {
    const a = w.stuck.list[0], id = [w.stuck.wayOut(a), ...a.ids, ...a.behind].find(i => i && !tried.has(i)) ?? a.ids[0], tr = w.trains.list.get(id); tried.add(id); n++;
    D.take(tr); D.reverse(tr); D.set(tr, 'reg', 3); let far = 0, still = 0; steps(w, 1500, () => { far += tr.lastMove; still = tr.v ? 0 : still + 1; if (D.heldBy(tr)) { D.pass(tr); D.set(tr, 'reg', 3); } return far > 45 || still > 60; });
    D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); steps(w, 200, () => tr.v === 0); steps(w, 900); D.give(tr); w.stuck.look();
  }
  return n;
}
for (const [signals, n] of [['path', 3], ['path', 4], ['oneway', 4]]) test(`a line with one loop, ${signals} signals, ${n} trains: locked; a driver clears it`, () => {
  const { w, ts } = loop(signals, n); steps(w, 14000, () => w.stuck.list.length > 0); assert.ok(w.stuck.list.length, 'locked');
  const took = clear(w); assert.deepEqual(w.stuck.list, [], `after ${took} trains`); const ran = ts.map(() => 0); steps(w, 500, () => { ts.forEach((t, i) => { ran[i] += t.lastMove; }); }); assert.ok(ran.filter(r => r > 5).length >= 2, `they run again: ${ran.map(Math.round)}`);
});

test('a train at red before a loop with one track free: the driver takes it in there, and the other gets out', () => {
  const w = wander(flatWorld('meet')); lay(w, 10, 40, 2, 0, '100S'); lay(w, 50, 40, 2, 0, 'R 7S L 14S L 7S R'); const d = w.stations.addDepot(10, 40), e = w.stations.addDepot(109, 40), D = w.driving;
  w.signals.add(48, 40, 0, 0, 'block'); w.signals.add(70, 40, 0, 2, 'block');
  const o = w.trains.buy(e.id, 'tank', ['coach']); D.take(o); D.set(o, 'reg', 3); steps(w, 3000, () => head(o).x <= 66); D.set(o, 'reg', 0); D.set(o, 'brake', 3); steps(w, 200, () => o.v === 0); assert.ok(head(o).y === 40 && head(o).x > 52, JSON.stringify(head(o))); D.give(o); o.hold = true;
  const tr = w.trains.buy(d.id, 'tank', ['coach']); D.take(tr); D.set(tr, 'reg', 3); steps(w, 40); steps(w, 3000, () => tr.v === 0); assert.equal(head(tr).x, 48); assert.equal(tr.behind, o.id);
  assert.equal(D.choose(tr, 1), null); assert.ok(D.pass(tr)); steps(w, 2000, () => head(tr).y === 44 && head(tr).x > 68); assert.equal(head(tr).y, 44, 'on the free track'); D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); steps(w, 60);
  o.hold = false; steps(w, 1500, () => head(o).x < 40); assert.ok(head(o).x < 40, `and the other one is out: ${JSON.stringify([head(o), o.atRed, o.behind, head(tr), tr.len])}`); assert.deepEqual(touching(w), []);
});

test('at random, passing whatever is red, with signals of all kinds: nothing touches, and a save goes on the same', () => {
  let passed = 0; for (let seed = 1; seed <= 6; seed++) {
    const { w, run } = randomLayout(seed, 7, 9), r = new Rng(`jam ${seed}`), D = w.driving; let twin = null, k = 0; for (const g of [...w.signals.list.values()]) w.signals.add(g.x, g.y, g.p, g.s, ['block', 'path', 'oneway', 'path'][k++ % 4]);
    const act = (w, a, k) => { const D = w.driving, tr = D.current || [...w.trains.list.values()][k % Math.max(1, w.trains.list.size)]; if (!tr) return 0; if (!tr.drive) D.take(tr);
      if (D.heldBy(tr) && a < 0.8) return D.pass(tr) ? 1 : 0; if (a < 0.5) { D.set(tr, 'brake', 0); D.set(tr, 'reg', 1 + k % 4); } else if (a < 0.6) D.choose(tr, k % 3 - 1); else if (a < 0.72) D.reverse(tr); else if (a > 0.95) D.give(tr); return 0; };
    run(8000, () => {
      if (twin) twin.step();
      if (w.tick % 25 === 0) { const a = r.next(), n = Math.floor(r.next() * 60); passed += act(w, a, n); if (twin) act(twin, a, n); }
      if (w.tick % 5 === 0) assert.deepEqual(touching(w), [], `layout ${seed}, step ${w.tick}`);
      if (w.tick === 5000) twin = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
      if (twin && w.tick === 6000) { assert.equal(JSON.stringify(twin.toSave().game.rail), JSON.stringify(w.toSave().game.rail), `layout ${seed}: the saved game`); twin = null; }
    });
  }
  assert.ok(passed > 20, `red signals passed: ${passed}`);
});

test('a save halfway past a signal goes on; an old one has no permission', () => {
  const { w, D, tr } = two(60, 'block'); steps(w, 3000, () => tr.v === 0); D.pass(tr); steps(w, 12); const s = JSON.parse(JSON.stringify(w.toSave())); assert.equal(s.v, SAVE_VERSION); const v = World.fromSave(s, w.map), t = v.trains.list.get(tr.id); assert.deepEqual(t.drive, tr.drive);
  steps(w, 200); for (let i = 0; i < 200; i++) v.step(); assert.deepEqual([head(t), t.d, t.drive], [head(tr), tr.d, tr.drive]);
  const old = JSON.parse(JSON.stringify(s)); old.v = 35; for (const t of old.game.rail.trains.trains) if (t.drive) { delete t.drive.turn; delete t.drive.pass; delete t.drive.sight; } assert.deepEqual(readSave(old).game.rail.trains.trains.find(t => t.id === tr.id).drive.pass, 0);
});
