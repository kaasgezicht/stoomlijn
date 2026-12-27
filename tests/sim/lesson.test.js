// The second train's lesson (PLAN §105): when it starts, that what it proposes can be built, and that two trains then keep running past
// each other by its loop and signals; other ways of doing it, saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, touching } from './layouts.js';
import { World } from '../../sim/world.js';
import { anchorAt, planTemplate } from '../../sim/build/templates.js';
import { planLoop, headAt } from '../../sim/build/turnloop.js';
import { readSave } from '../../sim/save.js';

/** A line with a station near each end and a depot at one or both. diag: its middle runs diagonally. */
function line(diag = false) {
  const w = flatWorld('lesson'); assert.ok(diag ? lay(w, 4, 10, 2, 0, '20S R 61S L 60S') : lay(w, 4, 44, 2, 0, '130S'));
  const [x, y] = diag ? [80, [...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12)).reduce((m, t) => Math.max(m, Math.floor(t / 160)), 0)] : [118, 44];
  const a = w.stations.add(10, diag ? 10 : 44, 4), b = w.stations.add(x, y, 4), d = w.stations.addDepot(4, diag ? 10 : 44); assert.ok(a.id && b.id && d.id, JSON.stringify([a, b, d]));
  const buy = () => { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(t.id, t.why); w.orders.set(t, [{ id: b.id }, { id: a.id }]); return t; };
  return { w, a, b, d, buy, L: w.lesson };
}
const run = (w, n, f = () => false) => { for (let i = 0; i < n; i++) { w.step(); if (f()) return true; } return false; };
function loop(w) { const p = w.lesson.state().at, q = planTemplate(w.track, anchorAt(w.track, p.x, p.y, p.variant & 1), p.name, !!(p.variant & 2)); let r; run(w, 3000, () => (r = w.builder.build(q.pieces, q.spans)).status !== 'red'); assert.notEqual(r.status, 'red', JSON.stringify(r.reasons)); }

for (const diag of [false, true]) test(`the lesson, done as it says, keeps two trains running (${diag ? 'diagonal' : 'straight'})`, () => {
  const { w, buy, L } = line(diag), one = buy(); run(w, 400); assert.equal(L.on, false, 'not with one train');
  const two = buy(); run(w, 20); assert.equal(L.on, true); assert.equal(L.state().step, 'loop'); assert.ok(L.state().at);
  loop(w); assert.equal(L.state().step, 'signals'); assert.equal(L.state().signals.length, 2);
  while (L.state().step === 'signals') { const g = L.state().signals[0]; assert.ok(!w.builder.signals([{ ...g, kind: 'oneway' }]).why); }
  const [p, q] = L.state().signals; assert.equal(L.state().step, 'run'); assert.ok(p.x !== q.x || p.y !== q.y);
  assert.ok(run(w, 20000, () => L.state().step === 'end'), 'both signals passed');
  const calls = new Map([[one, 0], [two, 0]]), was = new Map(); let met = false;
  run(w, 20000, () => { assert.equal(touching(w).length, 0); for (const t of calls.keys()) { if (t.calling && !was.get(t)) calls.set(t, calls.get(t) + 1); was.set(t, t.calling); } met ||= [...calls.keys()].some(t => t.atRed); return false; });
  assert.ok([...calls.values()].every(n => n >= 8), `both keep calling (${[...calls.values()]})`); assert.equal(w.stuck.list.length, 0); assert.ok(met, 'and one has waited at red for the other');
  L.stop(); run(w, 50); assert.equal(L.on, false, 'once a game');
});

test('it does not start on two lines apart, on track with a place to pass, nor with a third train', () => {
  const far = line(); far.w.stations.addDepot(133, 44); lay(far.w, 4, 70, 2, 0, '60S'); const d = far.w.stations.addDepot(4, 70); far.buy(); far.w.trains.buy(d.id, 'tank', []); run(far.w, 50); assert.equal(far.L.on, false);
  const wide = line(); lay(wide.w, 50, 44, 2, 0, 'R S L 14S L S R'); wide.buy(); run(wide.w, 400); wide.buy(); run(wide.w, 50); assert.equal(wide.L.on, false);
});

// Found by playing the first half hour (S7): the guided start ends with a turning loop at both ends, one of them round the platform, and that counted as a place to pass: the lesson never came.
test('turning loops are no place to pass: with the two of the guided start the lesson still comes, and leads to a passing loop', () => {
  const { w, buy, L } = line(), at = (x, side, h) => ({ ...headAt(anchorAt(w.track, x, 44)), side, h });
  for (const [x, side, h] of [[15, 0, 4], [116, 2, 0]]) { const p = [false, true].map(m => planLoop(w.track, at(x, side, h), 'small', m)).find(p => !p.error && w.builder.check(p.pieces, p.spans, p.signals).status !== 'red'); assert.ok(p, `a loop at ${x}`); assert.notEqual(w.builder.loop(p).status, 'red'); }
  assert.equal(w.signals.size, 4); buy(); run(w, 400); assert.equal(L.on, false); buy(); run(w, 20); assert.equal(L.on, true, 'it comes'); const s = L.state(); assert.equal(s.step, 'loop'); assert.ok(s.at.x > 30 && s.at.x < 100, `on the open line (${s.at.x})`);
  loop(w); assert.equal(L.state().step, 'signals'); assert.ok(L.state().signals.every(g => g.x > 30 && g.x < 110));
});

test('the player’s own way: another loop, signals of another kind, on the right; undone it goes back a step; a train sold it waits', () => {
  const { w, buy, L } = line(); buy(); run(w, 400); const two = buy(); run(w, 20); assert.ok(L.on);
  lay(w, 30, 44, 2, 0, 'R 3S L 20S L 3S R'); assert.equal(L.state().step, 'signals'); const want = L.state().signals, y2 = want.find(g => g.y !== 44).y;
  const first = want.find(g => g.y === 44), turned = first.s === 0 ? 2 : 0; w.signals.add(first.x - 6, 44, 0, turned, 'path');
  const next = L.state().signals; assert.equal(next.length, 1); assert.equal(next[0].y, y2); assert.equal(next[0].x > 44, first.x > 44, 'the other track goes the other way then: its signal is at the end where the first one was wanted');
  w.builder.signals([{ ...next[0], kind: 'block' }]); assert.equal(L.state().step, 'run'); w.builder.undo(); assert.equal(L.state().step, 'signals');
  w.trains.list.delete(two.id); L.seen = null; assert.equal(L.state(), null);
});

test('save v38 keeps it; older games with two trains have had it; damage is told', () => {
  const { w, buy, L } = line(); buy(); run(w, 400); buy(); run(w, 20); loop(w); const s = JSON.parse(JSON.stringify(w.toSave())), r = World.fromSave(structuredClone(s), w.map);
  assert.deepEqual(r.lesson.export(), L.export()); assert.equal(r.lesson.state().step, 'signals');
  const old = structuredClone(s); old.v = 37; delete old.game.lesson; assert.deepEqual(readSave(old).game.lesson, { on: false, over: true, used: [] });
  s.game.lesson.used = 'x'; assert.throws(() => World.fromSave(s, w.map), /lesson/);
});
