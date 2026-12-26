// The engine in front, when it can (Q1, PLAN §112): every sort of line, loop, triangle and ring; setting back on the line; several trains; the hint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { readSave } from '../../sim/save.js';
import { LAYS, setUp, share } from './frontcases.js';

// the most of the way it may run with its engine at the back once it has settled; the old game: 0.5 for all that are not 0 here
const MOST = { 'loops before both stations': 0.26, 'one before, one past': 0.15, 'triangles before both stations': 0.22, 'loops before both, a long line': 0.16, 'triangle past one, loop past the other': 0.12, 'loop past a middle station': 0.24, 'ring with a branch to a terminus': 0.53 };
for (const back of [false, true]) test(`with a route, starting ${back ? 'backwards' : 'forwards'}: a loop or triangle is used wherever it lies`, () => {
  for (const [name, [, best]] of Object.entries(LAYS)) { const r = share(name, { back }), most = MOST[name] ?? (best ? 0.53 : 0); assert.ok(r.back <= most, `${name}: ${r.back.toFixed(2)} of the way, at most ${most}`); assert.ok(r.calls > 1.2 && r.stuck < 300, `${name}: ${JSON.stringify(r)}`); }
});

test('without a route it never runs backwards for ever, on a ring either', () => {
  for (const name of Object.keys(LAYS)) for (const back of [false, true]) { const r = share(name, { back, route: false }), best = LAYS[name][1]; assert.ok(r.back <= (best ? 0.58 : 0), `${name}, back ${back}: ${r.back.toFixed(2)}`); assert.ok(r.calls > 1.2, name); }
});

test('it stops with its tail just clear of the switch, sets back, and a save in the middle of it goes on the same', () => {
  const { w, trs: [tr] } = setUp('loops before both stations'); let seen = 0;
  for (let i = 0; i < 6000 && seen < 3; i++) {
    const stop = tr.plan?.stop, f = tr.flip; w.step(); if (!stop || tr.turn !== true || tr.flip !== f) continue;
    const h = tr.path.at(-1); assert.deepEqual([h.x, h.y, h.p, h.s], stop.slice(0, 4)); assert.ok(Math.abs(tr.d - stop[4]) < 0.11); assert.equal(tr.v, 0); seen++; while (tr.turn) w.step();
  }
  assert.equal(seen, 3, 'three times');
  for (let i = 0; i < 6000 && !tr.plan?.stop; i++) w.step(); assert.ok(tr.plan.stop);
  const r = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); for (let i = 0; i < 3000; i++) { w.step(); r.step(); } assert.equal(r.hash(), w.hash());
});

test('two trains keep going on every one of them', () => {
  for (const name of Object.keys(LAYS)) { const { w, trs } = setUp(name, { trains: 2, cars: 1 }), last = [0, 0], was = [0, 0]; for (let i = 0; i < 7000; i++) { w.step(); trs.forEach((t, k) => { if (t.station && t.station !== was[k]) last[k] = i; was[k] = t.station; }); } assert.ok(Math.min(...last) > 4500, `${name}: last calls at ${last}`); }
});

test('the hint: once a game, for a train that goes on backwards; never when it turns by itself, nor for an engine that is not slower', () => {
  const hints = (name, o, n = 9000) => { const { w, trs } = setUp(name, o); let k = 0; for (let i = 0; i < n; i++) { w.step(); if (w.facing.hint) { assert.ok(trs.some(t => t.id === w.facing.hint)); w.facing.hint = 0; k++; } } return [k, w]; };
  const [once, w] = hints('no loop', {}, 16000); assert.equal(once, 1); assert.equal(w.facing.told, true);
  assert.equal(World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map).facing.told, true, 'kept in the save');
  for (const name of ['loops past both stations', 'ring', 'triangles before both stations', 'one before, one past']) for (const back of [false, true]) assert.equal(hints(name, { back })[0], 0, `${name}, back ${back}`);
  assert.equal(hints('no loop', { loco: 'tank' })[0], 0, 'a tank engine runs as fast either way');
  const l = setUp('no loop').w; l.lesson.on = true; for (let i = 0; i < 6000; i++) l.step(); assert.equal(l.facing.told, false, 'nor during the signals lesson'); l.lesson.stop(); for (let i = 0; i < 2000; i++) l.step(); assert.equal(l.facing.told, true, 'but after it');
  const g = setUp('no loop').w; g.guide.on = true; for (let i = 0; i < 6000; i++) g.step(); assert.equal(g.facing.told, false, 'not during the guided start');
});

test('save v39: older games have not had the hint', () => {
  const { w } = setUp('no loop'); for (let i = 0; i < 500; i++) w.step(); const s = JSON.parse(JSON.stringify(w.toSave())); s.v = 38; delete s.game.facing; for (const t of s.game.rail.trains.trains) { delete t.stop; delete t.legs; }
  const r = readSave(s); assert.equal(r.game.facing.told, false); const v = World.fromSave(r, w.map); for (let i = 0; i < 1000; i++) v.step(); assert.ok([...v.trains.list.values()][0].legs[0] >= 0);
});
