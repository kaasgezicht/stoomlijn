// Claims, switches and blocks (PLAN §27): a crossing carries one train at a time, a train doesn't stop
// on a switch, a claimed switch can't be set by hand, block signals and blocks, two trains passing in
// a loop, nose to nose, signals go with their track, saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, touching } from './layouts.js';
import { World } from '../../sim/world.js';

const run = (w, n, f = () => false) => { let i = 0; for (; i < n; i++) { w.step(); assert.equal(touching(w).length, 0, `touching at ${w.tick}`); if (f()) break; } return i; };
const x = tr => tr.path.at(-1).x;

function crossing() {
  const w = flatWorld('cross'); lay(w, 4, 44, 2, 0, '80S'); lay(w, 40, 4, 3, 2, '80S');
  const a = w.stations.addDepot(4, 44), b = w.stations.addDepot(40, 4);
  return { w, a: w.trains.buy(a.id, 'tank', ['coach', 'coach']), b: w.trains.buy(b.id, 'tank', ['coach', 'coach', 'coach', 'coach']) };
}

test('a flat crossing carries one train at a time; the other waits before it', () => {
  const reach = alone => {
    const { w, a, b } = crossing(); a.hold = true; run(w, 2000, () => b.path.at(-1).y > 8); a.hold = alone;
    return run(w, 3000, () => b.path.at(-1).y > 45);
  };
  const free = reach(true), met = reach(false); assert.ok(met > free + 10, `it slowed down for the other: ${met} steps, alone ${free}`);
});

test('a train standing across a crossing or just past a switch: the next one stops before the switch, not on it', () => {
  const { w, a, b } = crossing();
  a.hold = true; run(w, 3000, () => b.path.at(-1).y > 45 && b.path.at(-1).y < 47); b.hold = true; run(w, 60); a.hold = false;
  run(w, 2000, () => a.behind === b.id);
  assert.equal(a.behind, b.id); assert.equal(x(a), 39, 'right before the crossing');
  b.hold = false; run(w, 1500, () => x(a) > 45); assert.ok(x(a) > 45, 'and goes on when it is clear');
});

function branch() {
  const w = flatWorld('branch'); lay(w, 4, 44, 2, 0, '100S'); lay(w, 40, 44, 2, 0, 'R 21S L 30S');
  const d = w.stations.addDepot(4, 44), node = [...w.graph.nodes.values()].find(n => n.kind === 'switch');
  return { w, d, node, i: node.partners.findIndex(ps => ps.length > 1) };
}

test('a switch claimed by a train coming over it cannot be set by hand', () => {
  const { w, d, node, i } = branch(), tr = w.trains.buy(d.id, 'tank', []);
  assert.ok(w.trains.flip(node, i)); assert.ok(w.trains.flip(node, i), 'free: yes');
  run(w, 2000, () => tr.res.some(k => w.claims.owner(node.ends[i], 0) === tr.id)); assert.ok(x(tr) < node.x, 'still before it');
  assert.equal(w.trains.flip(node, i), false);
  run(w, 2000, () => x(tr) > node.x + 12); assert.ok(w.trains.flip(node, i), 'and again when it has passed');
});

test('signals cut the track into blocks; a train waits at red until the block is empty', () => {
  const w = flatWorld('blocks'); lay(w, 4, 44, 2, 0, '100S');
  for (const at of [30, 50, 70]) assert.equal(w.signals.add(at, 44, 0, 0), null);
  assert.equal(w.signals.add(103, 44, 0, 0), 'end'); assert.equal(w.signals.add(30, 45, 0, 0), 'noTrack');
  const part = at => w.signals.parts().get(w.trains.key(at, 44, 0));
  assert.equal(new Set([10, 30, 31, 50, 51, 70, 71, 100].map(part)).size, 4); assert.equal(part(31), part(50)); assert.notEqual(part(30), part(31));
  const d = w.stations.addDepot(4, 44), a = w.trains.buy(d.id, 'tank', ['coach']);
  run(w, 3000, () => x(a) === 60); a.hold = true;
  const b = w.trains.buy(d.id, 'tank', ['coach']);
  run(w, 3000, () => b.v === 0 && x(b) > 40); assert.equal(x(b), 50, 'at the signal'); assert.equal(b.behind, a.id);
  run(w, 1500); assert.equal(x(b), 50, 'and stays'); assert.equal(b.flip, false, 'without turning round');
  a.hold = false; run(w, 1500, () => x(a) > 74); run(w, 200, () => x(b) > 50); assert.ok(x(b) > 50, 'green');
});

test('a signal needs plain track, goes with its track and comes back with undo', () => {
  const { w, node } = branch();
  assert.equal(w.signals.add(node.x, node.y, 0, node.s === 2 ? 2 : 0), 'switch');
  w.signals.add(20, 44, 0, 0); w.signals.add(20, 44, 0, 2);
  w.builder.demolish(21, 44); assert.equal(w.signals.size, 1, 'the one towards the gap');
  w.builder.undo(); assert.equal(w.signals.size, 2);
});

test('two trains pass each other in a loop, again and again; better with signals', () => {
  for (const signals of [false, true]) {
    const w = flatWorld('loop'); lay(w, 4, 44, 2, 0, '120S'); lay(w, 50, 44, 2, 0, 'R 7S L 20S L 7S R');
    if (signals) for (const g of [[76, 44, 0], [53, 44, 2], [70, 48, 0], [59, 48, 2]]) assert.equal(w.signals.add(g[0], g[1], 0, g[2]), null);
    const d1 = w.stations.addDepot(4, 44), d2 = w.stations.addDepot(123, 44), a = w.stations.add(12, 44, 4), b = w.stations.add(110, 44, 4);
    const ts = [w.trains.buy(d1.id, 'tank', ['coach', 'coach']), w.trains.buy(d2.id, 'tank', ['coach', 'coach'])], calls = [0, 0], was = [false, false];
    ts.forEach((t, k) => w.orders.set(t, k ? [{ id: a.id }, { id: b.id }] : [{ id: b.id }, { id: a.id }]));
    run(w, 18000, () => { ts.forEach((t, k) => { if (t.calling && !was[k]) calls[k]++; was[k] = t.calling; }); return false; });
    assert.ok(Math.min(...calls) >= (signals ? 8 : 4), `signals ${signals}: ${calls}`);
  }
});

test('nose to nose on one line without a loop: they do not touch, and one goes back', () => {
  const w = flatWorld('nose'); lay(w, 4, 44, 2, 0, '80S');
  const d1 = w.stations.addDepot(4, 44), d2 = w.stations.addDepot(83, 44), t = [w.trains.buy(d1.id, 'tank', []), w.trains.buy(d2.id, 'tank', [])];
  run(w, 3000, () => t[0].behind === t[1].id && t[1].behind === t[0].id); assert.ok(t[0].behind && t[1].behind);
  run(w, 400); assert.equal(t[1].flip, true, 'the younger one'); assert.equal(t[0].flip, false);
});

test('a save with claims, a red signal and trains under way goes on the same', () => {
  const w = flatWorld('save'); lay(w, 4, 44, 2, 0, '120S'); lay(w, 50, 44, 2, 0, 'R 7S L 20S L 7S R');
  w.signals.add(76, 44, 0, 0); w.signals.add(53, 44, 0, 2);
  const d1 = w.stations.addDepot(4, 44), d2 = w.stations.addDepot(123, 44), a = w.stations.add(12, 44, 4), b = w.stations.add(110, 44, 4);
  w.orders.set(w.trains.buy(d1.id, 'tank', ['coach']), [{ id: b.id }, { id: a.id }]); w.orders.set(w.trains.buy(d2.id, 'tank', ['coach']), [{ id: a.id }, { id: b.id }]);
  for (const n of [333, 480, 700]) {
    run(w, n); const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), flatWorld('save').map);
    for (let i = 0; i < 900; i++) { v.step(); }
    run(w, 900);
    assert.equal(JSON.stringify(v.toSave().game), JSON.stringify(w.toSave().game), `after ${n}`);
  }
});
