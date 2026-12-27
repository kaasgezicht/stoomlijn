// Trains that get nowhere, and layouts that can lock (E3b, PLAN §31): three trains on a line with one
// loop lock and are named with their spot; the warning counts right for the same line with 2, 3 and
// 4 trains, with path and with one-way signals; lost and held trains; none of it changes the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, bigNetwork } from './layouts.js';
import { lockRisks, singleLines } from '../../sim/rail/lockrisk.js';
import { World } from '../../sim/world.js';

/** A line from A to B, one platform at each, a loop between (x 51 to 73); signals: '', 'path' or 'oneway'. */
function line(signals, n, loop = true) {
  const w = flatWorld('lock'); lay(w, 10, 40, 2, 0, '100S'); if (loop) lay(w, 50, 40, 2, 0, 'R 7S L 14S L 7S R');
  const d = w.stations.addDepot(10, 40), A = w.stations.add(20, 40, 6), B = w.stations.add(98, 40, 6), sg = (x, y, s, k) => assert.equal(w.signals.add(x, y, 0, s, k), null);
  if (signals === 'path') { for (const y of [40, 44]) { sg(66, y, 0, 'path'); sg(58, y, 2, 'path'); } sg(48, 40, 0, 'path'); sg(78, 40, 2, 'path'); }
  if (signals === 'oneway') { sg(66, 40, 0, 'oneway'); sg(58, 44, 2, 'oneway'); sg(47, 40, 0, 'path'); sg(79, 40, 2, 'path'); }
  const ts = [], run = k => { while (k--) w.step(); };
  while (ts.length < n && w.tick < 5000) { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); if (t.id) { w.orders.set(t, [{ id: A.id }, { id: B.id }]); ts.push(t); } run(50); }
  assert.equal(ts.length, n);
  return { w, ts, A, B, run };
}
const risks = w => lockRisks(w, new Map([...w.trains.list.values()].map(t => [t.id, w.orders.round(t)])));
/** Have all trains moved on in the last hour? */
const alive = (L, k = 6000) => { const ran = L.ts.map(() => 0); while (k--) { L.run(1); L.ts.forEach((t, i) => { ran[i] += t.lastMove; }); } return ran.every(r => r > 100); };

for (const [signals, fits] of [['path', 2], ['oneway', 3]]) test(`a line with one loop, ${signals} signals: runs with ${fits} trains, locks with ${fits + 1}, and both the warning and the message say so`, () => {
  const good = line(signals, fits); good.run(12000);
  assert.ok(alive(good)); assert.deepEqual(good.w.stuck.list, []); assert.deepEqual(risks(good.w), []);
  const bad = line(signals, fits + 1), r = risks(bad.w);
  assert.equal(r.length, 1); assert.deepEqual(r[0].trains, bad.ts.map(t => t.id)); assert.equal(r[0].most, fits); assert.equal(r[0].at[1], 40);
  bad.run(9000); assert.ok(!alive(bad), 'they stand');
  const [a, ...rest] = bad.w.stuck.list; assert.equal(rest.length, 0); assert.equal(a.kind, 'circle'); assert.ok(a.ids.length >= 3 || signals === 'path');
  for (let i = 0; i < a.ids.length; i++) assert.equal(bad.w.trains.list.get(a.ids[i]).behind, a.ids[(i + 1) % a.ids.length]);
  assert.equal(new Set([...a.ids, ...a.behind]).size, fits + 1, 'all of them are in the message'); assert.ok(a.at[0] > 50 && a.at[0] < 80 && Math.abs(a.at[1] - 42) < 4, `at the loop: ${a.at}`);
  // the train it says can get to a depot opens the lock, and stored there it is in nobody's way
  const out = bad.w.stuck.wayOut(a), rest3 = bad.ts.filter(t => t.id !== out); assert.ok(out); bad.w.orders.toDepot(bad.w.trains.list.get(out)); bad.run(3000);
  assert.ok(bad.w.trains.stored.has(out)); bad.run(3000); assert.deepEqual(bad.w.stuck.list, []); assert.ok(alive({ ...bad, ts: rest3 }), 'the others run on');
});

test('a jam of five trains: sent to the depot one after another, the one the message names, or else the nearest, all are stored and the line is free (PLAN §122)', () => {
  const J = line('path', 5), { w } = J; J.run(9000); assert.ok(!alive(J), 'they stand'); const seen = [];
  for (let k = 0; k < 5; k++) {
    const a = w.stuck.list[0], id = (a && w.stuck.wayOut(a)) || [...w.trains.list.values()].sort((p, q) => w.storage.choices(p)[0].tiles - w.storage.choices(q)[0].tiles)[0].id, tr = w.trains.list.get(id); assert.ok(tr, `${k}: one can go`);
    w.orders.toDepot(tr); for (let i = 0; i < 6000 && !w.storage.has(tr); i++) w.step(); assert.ok(w.storage.has(tr), `${k}: train ${id} is in (${[...w.trains.list.values()].map(t => [t.id, t.path.at(-1).x, t.path.at(-1).y, t.depotRun, t.behind, t.flip])}, ${a && w.stuck.wayOut(a)})`); seen.push(id);
  }
  assert.equal(new Set(seen).size, 5); assert.equal(w.trains.list.size, 0); assert.equal(w.trains.occ.size, 0); assert.equal(w.claims.res.size, 0); assert.equal(w.stuck.list.length, 0);
  // and out again, one by one, as there is room
  for (const tr of [...w.trains.stored.values()]) w.storage.send(tr); for (let i = 0; i < 9000 && w.trains.stored.size > 3; i++) w.step(); assert.equal(w.trains.stored.size <= 3, true);
});

test('two trains on a line without any loop: a warning; one train: none', () => {
  assert.deepEqual(risks(line('', 1, false).w), []);
  const r = risks(line('', 2, false).w); assert.equal(r.length, 1); assert.equal(r[0].most, 1);
});

test('single lines: the plain line, not the loop', () => {
  const { w } = line('', 1), { single } = singleLines(w.graph), at = (x, y) => w.graph.at.get(w.graph.pieceKey(x, y, 0)).e.id;
  assert.ok(single.has(at(30, 40)) && single.has(at(90, 40)) && !single.has(at(62, 40)) && !single.has(at(62, 44)));
});

test('single lines agree with taking each edge away, on a random network', () => {
  const w = flatWorld('lines', 192, 160); bigNetwork(w, 4, { W: 192, H: 160 }); const g = w.graph, { single } = singleLines(g), es = [...g.edges.values()].filter(e => e.a !== e.b); let n = 0;
  for (const e of es) {
    const seen = new Set([e.a]), todo = [e.a]; while (todo.length) { const id = todo.pop(); for (const o of es) if (o !== e) for (const [p, q] of [[o.a, o.b], [o.b, o.a]]) if (p === id && !seen.has(q)) { seen.add(q); todo.push(q); } }
    assert.equal(single.has(e.id), !seen.has(e.b)); if (single.has(e.id)) n++;
  }
  assert.ok(n > 5 && n < es.length);
});

test('a train without a way, and one the player stopped with others behind it, are told; none when they go on', () => {
  const L = line('', 1), [t] = L.ts; L.run(1500);
  const x = Math.round((t.path.at(-1).x + (t.at ? 98 : 20)) / 2); L.w.track.remove(x, 40, 0); if (x > 48 && x < 76) L.w.track.remove(x, 44, 0);
  L.run(3000); assert.equal(L.w.stuck.list.length, 1); assert.equal(L.w.stuck.list[0].kind, 'lost'); assert.deepEqual(L.w.stuck.list[0].ids, [t.id]);
  L.w.orders.set(t, []); L.run(200); assert.deepEqual(L.w.stuck.list.map(s => [s.kind, s.ids]), [['nostops', [t.id]]]);     // not lost now: it waits for stops
  const M = line('path', 2), [a, b] = M.ts; M.run(3000); while (a.path.at(-1).x < 82 || a.path.at(-1).x > 90) M.run(1);       // on the single line, where nothing gets past
  a.hold = true; M.run(9000);
  assert.deepEqual(M.w.stuck.list.map(s => [s.kind, s.ids, s.behind]), [['held', [a.id], [b.id]]]);
  a.hold = false; M.run(1500); assert.deepEqual(M.w.stuck.list, []);
});

test('the messages come back after loading, and looking changes nothing', () => {
  const { w, run } = line('path', 3); run(9000); const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); v.stuck.look = () => {};
  const u = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map); for (let i = 0; i < 700; i++) { u.step(); v.step(); }
  assert.equal(u.stuck.list.length, 1); assert.deepEqual(u.stuck.list[0].ids, w.stuck.list[0].ids); assert.equal(u.hash(), v.hash());
});

test('three trains, a loop, two platforms at one end only (PLAN §121.3): told as soon as the third gets its route, not for two, nor once the loop has one-way signals', () => {
  for (const [signals, warns] of [['', true], ['path', true], ['oneway', false]]) {
    const L = line(signals, 1), { w, ts, A, B } = L, add = [-1, 1].flatMap(q => [1, 2].map(n => [q, n])).find(([q, n]) => { const p = w.builder.planTracks(A.id, q, n, true); return !p.why && p.throat?.joined === 2; });
    assert.ok(add, 'room for a second platform'); assert.ok(!w.builder.addTracks(A.id, add[0], add[1], true).why); assert.equal(w.stations.list.get(A.id).tracks.length, 2);
    const more = () => { let t; for (let i = 0; i < 100 && !(t = w.trains.clone(ts[0].id)).id; i++) L.run(50); assert.ok(t.id, t.why); ts.push(t); };
    more(); assert.deepEqual(risks(w), [], `${signals}: two trains are safe`); more(); const r = risks(w); assert.equal(w.stuck.list.length, 0, 'nothing has locked yet');
    if (warns) { assert.equal(r.length, 1, signals); assert.equal(r[0].most, 2); assert.equal(r[0].trains.length, 3); } else { assert.deepEqual(r, []); L.run(6000); assert.ok(alive(L), 'and they run'); assert.deepEqual(w.stuck.list, []); }
  }
});
