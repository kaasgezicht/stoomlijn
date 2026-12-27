// Trains pass each other at a passing place (PLAN §127), as in the player's save: one had left the bypass while the other had
// yet to come the other way, stood at red on the single line beyond it, and never moved again.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { World } from '../../sim/world.js';
import { passing } from '../../sim/rail/meet.js';
import { flatWorld, lay, touching } from './layouts.js';

const load = () => World.fromSave(JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('players/fenley2.stoom', import.meta.url)))));

test("the player's save: the upper train goes back into the bypass, the other passes, and both go on calling", () => {
  const w = load(), [a, b] = [1, 2].map(id => w.trains.list.get(id)), calls = new Map([[a, []], [b, []]]), was = new Map(); let there = false;
  for (let i = 0; i < 18000; i++) {
    w.step(); if (i % 5 === 0) assert.deepEqual(touching(w), []);
    if (i < 1500 && b.v === 0 && b.path.at(-1).y > 953 && b.path.at(-1).y < 966) there = true;
    for (const t of [a, b]) { if (t.station && t.station !== was.get(t)) calls.get(t).push(t.station); was.set(t, t.station); }
  }
  assert.ok(there, 'it stood in the bypass within two and a half minutes');
  for (const t of [a, b]) for (const id of [1, 2]) assert.ok(calls.get(t).filter(s => s === id).length >= 2, `${t.name} calls at both: ${calls.get(t)}`);
});

test('saved on its way back to the bypass, it goes on the same', () => {
  const w = load(), b = w.trains.list.get(2); let i = 0; while (i++ < 3000 && !(b.any === 3 && b.plan?.stop && b.v > 0)) w.step();
  assert.equal(b.any, 3, 'it runs back'); const again = World.fromSave(JSON.parse(JSON.stringify(w.toSave()))); for (let k = 0; k < 1500; k++) { w.step(); again.step(); }
  assert.equal(again.hash(), w.hash());
});

/** A line from A to B with one bypass (x 60 to 84), signals on its tracks and two out on the single line, and a train that starts at each end; the second `lead` steps later. */
function line(lead, sig) {
  const w = flatWorld('bypass'); lay(w, 4, 44, 2, 0, '130S'); assert.ok(lay(w, 60, 44, 2, 0, 'R 3S L 20S L 3S R'));
  const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12 / 160)));
  if (sig) for (const [x, y, s] of [[62, 44, 2], [80, 44, 0], [66, y2, 2], [81, y2, 0], [98, 44, 0], [46, 44, 2]]) assert.ok(!w.signals.add(x, y, 0, s, 'block')?.why);
  const A = w.stations.add(12, 44, 4), B = w.stations.add(118, 44, 4), d = [w.stations.addDepot(4, 44), w.stations.addDepot(133, 44)], ts = [];
  for (let i = 0; i < 12000; i++) {
    if (i === 0 || i === lead) { const k = ts.length, t = w.trains.buy(d[k].id, 'tank', ['coach', 'coach']); assert.ok(t.id); w.orders.set(t, k ? [{ id: A.id }, { id: B.id }] : [{ id: B.id }, { id: A.id }]); ts.push(t); }
    w.step(); if (i % 5 === 0) assert.deepEqual(touching(w), []);
    if (i > 6000) for (const t of ts) if (t.station) (t.seen ||= new Set()).add(t.station);
  }
  return ts.map(t => t.seen?.size || 0);
}
for (const sig of [false, true]) test(`one bypass, ${sig ? 'signals on its tracks and out on the line' : 'no signals'}: two trains go on calling at both ends, whenever the second sets out`, () => {
  for (const lead of [150, 450, 750, 1050]) assert.deepEqual(line(lead, sig), [2, 2], `${lead} steps later`);
});

test('a triangle and a loop to turn round in are no places to pass, two tracks side by side are', () => {
  const w = load(), long = [...w.graph.edges.values()].filter(e => passing(w, e)).map(e => e.pieces[5]?.slice(0, 2).join()).filter(Boolean);
  const at = (x, y) => [...w.graph.edges.values()].find(e => e.pieces.some(p => p[0] === x && p[1] === y));
  assert.ok(passing(w, at(672, 958)) && passing(w, at(673, 958)), 'the bypass'); assert.ok(!passing(w, at(681, 987)), 'the loop beside the line'); assert.ok(!passing(w, at(668, 974)), 'the single line'); assert.equal(long.length, 4);
});
