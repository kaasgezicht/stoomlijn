// The guided start (PLAN §57): what it proposes can be built and paid for, the steps follow from the world, saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { visitAll } from '../../sim/rail/allstops.js';
import { World } from '../../sim/world.js';
import { routeSteps } from '../../sim/build/routesteps.js';
import { planPieces } from '../../sim/build/pieces.js';
import { planLoop, headAt } from '../../sim/build/turnloop.js';
import { anchorAt } from '../../sim/build/templates.js';
import { GEN_VERSION, PRESETS } from '../../sim/gen/params.js';

const make = (seed, preset = 'continent') => new World(seed, { size: 256, gen: { v: GEN_VERSION, ...PRESETS[preset] } });
const xy = ([x, y]) => ({ x, y });
function layLine(w) {
  const p = w.guide.plan, r = routeSteps(w.track, { ...xy(p.start), ground: true }, { ...xy(p.goal), track: false }, 'cheapest', p.via.map(xy)), q = planPieces(w.track, r.head, r.steps);
  return w.builder.build(q.pieces, q.spans);
}

const layLoop = (w, l) => w.builder.loop(planLoop(w.track, l.end || headAt(anchorAt(w.track, l.x, l.y, l.variant & 1)), l.size, !!(l.variant & 2)));

for (const [seed, preset, ends] of [['c', 'continent', 2], ['e', 'archipelago', 1], ['a', 'continent', 2]]) test(`the first line can be built and paid for without a loan, and gets its turning loops (${preset} ${seed})`, () => {
  const w = make(seed, preset), g = w.guide, before = w.hash(); g.start(); assert.ok(g.find(), 'a proposal'); assert.equal(w.hash(), before, 'looking changes nothing'); assert.equal(g.looking, false);
  const steps = [g.state().step]; assert.deepEqual(g.state().villages.map(v => v.id), [g.plan.a, g.plan.b]);
  assert.notEqual(layLine(w).status, 'red'); steps.push(g.state().step); assert.equal(g.state().places.length, 2, 'a place at both villages');
  for (let k = 0; k < 2; k++) { const { x, y } = g.state().places[0], s = w.builder.station(w.stations.plan({ x, y, cls: 'station' })); assert.ok(!s.why && s.len === 4, s.why); }
  steps.push(g.state().step); const d = w.builder.depot(...w.stations.depotEnds()[0].from); assert.ok(d.id, d.why); steps.push(g.state().step);
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(tr.id, 'enough iron and money are left'); assert.equal(visitAll(w, tr).n, 2, 'both stations suit it'); steps.push(g.state().step); assert.equal(w.money.loan, 0);
  for (let i = 0; i < 5000 && g.state().step === 'run'; i++) w.step(); steps.push(g.state().step);
  let loops = 0; for (; g.state().loops.length; loops++) {
    assert.ok(loops < 2); const l = g.state().loops[0]; let r = layLoop(w, l); for (let i = 0; i < 3000 && r.status === 'red'; i++) { assert.ok(r.reasons.every(q => q.code === 'train'), JSON.stringify(r.reasons)); w.step(); r = layLoop(w, l); }
    assert.notEqual(r.status, 'red', 'as soon as the train is out of the way');
  }
  assert.equal(loops, ends); steps.push(g.state().step); assert.equal(w.money.loan, 0); assert.ok(w.money.cash > 0);
  assert.deepEqual(steps, ['line', 'stations', 'depot', 'train', 'run', 'loop', 'end']);
  for (let i = 0; i < 4000; i++) w.step(); let back = 0; for (let i = 0; i < 4000; i++) { w.step(); if (tr.v > 0 && tr.flip) back++; }
  if (ends === 2) assert.equal(back, 0, 'the engine stays in front');
});

test('undo goes a step back; a depot first is fine; a line elsewhere counts too', () => {
  const w = make('c'), g = w.guide; g.start(); g.find(); layLine(w); assert.equal(g.state().step, 'stations'); w.builder.undo(); assert.equal(g.state().step, 'line');
  layLine(w); w.builder.depot(...w.stations.depotEnds()[0].from); assert.equal(g.state().step, 'stations');
  for (let k = 0; k < 2; k++) { const { x, y } = g.state().places[0]; w.builder.station(w.stations.plan({ x, y, cls: 'station' })); }
  assert.equal(g.state().step, 'train'); const line = g.plan; g.plan = null; g.start(0, 0); assert.equal(g.state().step, 'train', 'without a proposal'); assert.deepEqual(g.state().villages.map(v => v.id).sort(), [line.a, line.b].sort());
});

test('skipped while looking: nothing more is tried', () => {
  const g = make('c').guide; g.start(); const it = g.search(); assert.equal(it.next().done, false); g.stop(); assert.equal(it.next({ error: 'route-none' }).done, true); assert.equal(g.plan, null); assert.equal(g.on, false);
});

test('save v34 keeps it; older games have it off; damage is told', () => {
  const w = make('c'); w.guide.start(); w.guide.find(); const s = JSON.parse(JSON.stringify(w.toSave())), r = World.fromSave(structuredClone(s), w.map);
  assert.deepEqual(r.guide.export(), w.guide.export()); assert.equal(r.guide.looking, false);
  const old = structuredClone(s); old.v = 33; delete old.game.guide; assert.equal(World.fromSave(old, w.map).guide.on, false);
  const bad = structuredClone(s); bad.game.guide.plan.a = 999; assert.throws(() => World.fromSave(bad, w.map), /guided start/);
  w.guide.start(); assert.equal(World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map).guide.looking, true, 'saved while looking: it looks again');
});
