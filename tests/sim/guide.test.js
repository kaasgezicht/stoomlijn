// The guided start (PLAN §57): what it proposes can be built and paid for, the steps follow from the world, saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { routeSteps } from '../../sim/build/routesteps.js';
import { planPieces } from '../../sim/build/pieces.js';
import { GEN_VERSION, PRESETS } from '../../sim/gen/params.js';

const make = (seed, preset = 'continent') => new World(seed, { size: 256, gen: { v: GEN_VERSION, ...PRESETS[preset] } });
const xy = ([x, y]) => ({ x, y });
function layLine(w) {
  const p = w.guide.plan, r = routeSteps(w.track, { ...xy(p.start), ground: true }, { ...xy(p.goal), track: false }, 'cheapest', p.via.map(xy)), q = planPieces(w.track, r.head, r.steps);
  return w.builder.build(q.pieces, q.spans);
}

for (const [seed, preset] of [['c', 'continent'], ['e', 'archipelago'], ['a', 'continent']]) test(`the first line can be built and paid for without a loan (${preset} ${seed})`, () => {
  const w = make(seed, preset), g = w.guide, before = w.hash(); g.start(); assert.ok(g.find(), 'a proposal'); assert.equal(w.hash(), before, 'looking changes nothing'); assert.equal(g.looking, false);
  const steps = [g.state().step]; assert.deepEqual(g.state().villages.map(v => v.id), [g.plan.a, g.plan.b]);
  assert.notEqual(layLine(w).status, 'red'); steps.push(g.state().step); assert.equal(g.state().places.length, 2, 'a place at both villages');
  for (let k = 0; k < 2; k++) { const { x, y } = g.state().places[0], s = w.builder.station(w.stations.plan({ x, y, cls: 'station' })); assert.ok(!s.why && s.len === 4, s.why); }
  steps.push(g.state().step); const d = w.builder.depot(...w.stations.depotEnds()[0].from); assert.ok(d.id, d.why); steps.push(g.state().step);
  assert.ok(w.trains.buy(d.id, 'tank', ['coach', 'coach']).id, 'enough iron and money are left'); steps.push(g.state().step); assert.equal(w.money.loan, 0);
  for (let i = 0; i < 5000 && g.state().step === 'run'; i++) w.step(); steps.push(g.state().step);
  assert.deepEqual(steps, ['line', 'stations', 'depot', 'train', 'run', 'end']);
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
