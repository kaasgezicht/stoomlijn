// A tapped signal turned round (PLAN §115): free, one undo, the pair and what refuses, with trains near and passing, and at random in
// traffic: nothing touches and no train stops harder than it can brake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, touching, randomLayout } from './layouts.js';
import { turnPlan } from '../../sim/build/signalplan.js';
import { World, wander } from './wander.js';
import { STOCK } from '../../sim/data.js';
import { RUN_DT } from '../../sim/clock.js';

const all = w => [...w.signals.list.values()], head = tr => tr.path.at(-1);

test('turned to the other side of its joint and back, of each kind, free; undo; not in the save as anything new', () => {
  for (const kind of ['block', 'path', 'oneway']) {
    const w = wander(flatWorld('turn')); lay(w, 4, 44, 2, 0, '40S'); w.signals.add(20, 44, 0, 0, kind); const cash = w.money.cash, iron = JSON.stringify(w.stores.have), g = all(w)[0];
    const r = w.builder.turnSignal(g); assert.deepEqual(r.signal, { x: 21, y: 44, p: 0, s: 2, kind }); assert.deepEqual(all(w), [r.signal]);
    assert.equal(w.builder.undo(), 'signals'); assert.deepEqual(all(w).map(q => [q.x, q.s, q.kind]), [[20, 0, kind]]);
    const t = w.builder.turnSignal(all(w)[0]).signal; assert.deepEqual(w.builder.turnSignal(t).signal, { x: 20, y: 44, p: 0, s: 0, kind }, 'twice: as it was');
    assert.equal(w.money.cash, cash); assert.equal(JSON.stringify(w.stores.have), iron);
    assert.equal(World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map).signals.size, 1);
  }
});

test('a pair, and a signal that is gone, are not turned', () => {
  const w = wander(flatWorld('pair')); lay(w, 4, 44, 2, 0, '40S'); w.signals.add(20, 44, 0, 0, 'block'); w.signals.add(21, 44, 0, 2, 'path');
  const g = all(w)[0]; assert.equal(w.builder.turnSignal(g).why, 'pair'); assert.equal(w.signals.size, 2);
  w.signals.remove(20, 44, 0, 0); assert.equal(w.builder.turnSignal(g).why, 'noTrack'); assert.equal(w.signals.size, 1);
});

test('a one-way signal is not turned against a train that is about to pass it, and is before and after', () => {
  const w = wander(flatWorld('coming')); lay(w, 4, 44, 2, 0, '110S'); w.signals.add(60, 44, 0, 0, 'oneway'); const g = all(w)[0], tr = w.trains.buy(w.stations.addDepot(4, 44).id, 'tank', ['coach']);
  const seen = []; let id = 0;
  for (let i = 0; i < 3000 && head(tr).x < 80; i++) { w.step(); const r = turnPlan(w, g), s = r.why || 'ok'; if (s === 'coming') id = r.id; if (s !== seen.at(-1)) seen.push(s); }
  assert.deepEqual(seen, ['ok', 'coming', 'ok']); assert.equal(id, tr.id);
  w.builder.turnSignal(g); assert.equal(w.signals.get(61, 44, 0, 2).kind, 'oneway');
});

test('signals turned at random in traffic: nothing touches, no train stops harder than it brakes', () => {
  let turned = 0; const why = new Set(), hardest = turn => {
    let most = 0;
    for (const seed of [21, 24, 27]) {
      const L = randomLayout(seed, 6, 10), w = L.w, kinds = ['path', 'oneway', 'block', 'oneway'], was = new Map();
      all(w).forEach((g, i) => w.signals.add(g.x, g.y, g.p, g.s, kinds[i % 4]));
      L.run(6000, () => {
        assert.equal(touching(w).length, 0, `seed ${seed} step ${w.tick}`);
        for (const tr of w.trains.list.values()) { most = Math.max(most, (was.get(tr.id) || 0) - tr.v); was.set(tr.id, tr.v); }
        if (turn && w.tick % 7 === 0) { const l = all(w), r = w.builder.turnSignal(l[(w.tick / 7 * 5) % l.length]); if (r.signal) turned++; else why.add(r.why); }
      });
    }
    return most;
  };
  const plain = hardest(false), with_ = hardest(true);
  assert.ok(turned > 500, `${turned} turned`); assert.ok(why.has('coming'), `${[...why]}`);
  const full = Math.max(...Object.values(STOCK.locos).map(l => l.brake)) * 2 * RUN_DT;      // the full brake of trains.js
  assert.ok(plain <= full + 1e-6 && with_ <= full + 1e-6, `drop in speed a step: ${with_} with, ${plain} without, ${full} at full brake`);
});
