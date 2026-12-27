// A train takes the free track of a passing place (P1, PLAN §106): two trains come towards each other on a single line with a passing loop, the
// switches set to the same track, as the player had it. With signals neither turns back; without, only out on the single line, where nothing else is left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, touching } from './layouts.js';
import { flip } from './wander.js';
import { visitAll } from '../../sim/rail/allstops.js';

const Y = 44;
/** A line with a passing loop from x 60 to 84. set: the track both switches send trains to; sig: '' or a kind, before and after both tracks. */
export function passing({ sig = 'block', set = 'branch' } = {}) {
  const w = flatWorld('passing'); lay(w, 4, Y, 2, 0, '130S');
  assert.ok(lay(w, 60, Y, 2, 0, 'R 3S L 20S L 3S R'), 'the loop');
  const y2 = Math.max(...[...w.graph.pieceEdge.keys()].map(k => Math.floor(k / 12 / 160)));
  if (sig) for (const [x, y, s] of [[61, Y, 0], [62, Y, 2], [80, Y, 0], [66, y2, 2], [81, y2, 0]]) assert.ok(!w.signals.add(x, y, 0, s, sig)?.why, `signal ${x},${y}`);
  const a = w.stations.add(12, Y, 4), b = w.stations.add(118, Y, 4), d1 = w.stations.addDepot(4, Y), d2 = w.stations.addDepot(133, Y);
  const up = w.trains.buy(d1.id, 'tank', ['coach', 'coach']), down = w.trains.buy(d2.id, 'tank', ['coach', 'coach']);
  { w.orders.set(up, [{ id: b.id }, { id: a.id }]); w.orders.set(down, [{ id: a.id }, { id: b.id }]); }
  for (const n of [...w.graph.nodes.values()].filter(n => n.kind === 'switch')) n.partners.forEach((ps, i) => { if (ps.length > 1) { const to = w.trains.way(n, i); if ((to.y === Y && to.p === 0) === (set === 'branch')) flip(w, n, i); } });
  return { w, up, down, y2 };
}
/** Run them, the first one `lead` steps later: { turns: [[x, step]] away from the stations, met: both were in the loop at once, on two tracks, rounds: calls at the far ends }. */
export function meet(o, lead, steps = 3000) {
  const { w, up, down } = passing(o), turns = [], two = [up, down], f = new Map(two.map(t => [t, t.flip])); let met = false, ends = 0; up.hold = true;
  for (let i = 0; i < steps; i++) {
    if (i === lead) up.hold = false; w.step();
    const [p, q] = two.map(t => t.path.at(-1)); if ([p, q].every(h => h.x > 60 && h.x < 85) && p.y !== q.y) met = true;
    for (const t of two) if (t.flip !== f.get(t)) { f.set(t, t.flip); const x = t.path.at(-1).x; if (x > 20 && x < 115) turns.push([x, i]); else ends++; }
    if (i % 5 === 0) assert.equal(touching(w).length, 0, `trains touch at step ${i}`);
  }
  return { turns, met, ends };
}

for (const sig of ['block', 'path']) for (const set of ['branch', 'line'])
  test(`${sig} signals, switches to the ${set}: no train turns back at the passing loop`, () => {
    let met = 0;
    for (const lead of [0, 40, 110, 180, 250, 330]) { const r = meet({ sig, set }, lead); assert.deepEqual(r.turns, [], `started ${lead} steps later`); assert.ok(r.ends >= 2, `both got to the end (${r.ends})`); if (r.met) met++; }
    assert.ok(met >= 2, `they passed each other in the loop (${met})`);
  });

test('without signals they pass in the loop when they come to it together, and a train never runs into a siding with one end', () => {
  for (const set of ['branch', 'line']) for (const lead of [0, 35]) { const r = meet({ sig: '', set }, lead, 1500); assert.deepEqual(r.turns, [], `${set}, ${lead}`); assert.ok(r.met); }
  const w = flatWorld('siding'); lay(w, 4, Y, 2, 0, '130S'); lay(w, 60, Y, 2, 0, 'R 3S L 20S');
  w.stations.add(12, Y, 4); w.stations.add(118, Y, 4); const [d1, d2] = [w.stations.addDepot(4, Y), w.stations.addDepot(133, Y)], up = w.trains.buy(d1.id, 'tank', ['coach']), down = w.trains.buy(d2.id, 'tank', ['coach']); visitAll(w, up); visitAll(w, down);
  for (const { node, i, to } of w.trains.switchList()) if (to.y !== Y || to.p !== 0) flip(w, node, i);
  for (let i = 0; i < 3000; i++) { w.step(); assert.equal(up.path.at(-1).y, Y, `step ${i}`); }
});

test('diagonal: they pass', () => {
  for (const lead of [0, 10, 20]) {                          // they meet at the loop: there are no signals to wait at
    const w = flatWorld('diagonal', 160, 160); assert.ok(lay(w, 30, 30, 2, 0, '10S R 91S L 10S')); const [x, y] = [...w.graph.edges.values()][0].pieces[36];
    assert.ok(lay(w, x, y, 2, 1, 'L 2S R 24S R 2S L'), 'the loop'); const nodes = [...w.graph.nodes.values()], ends = nodes.filter(n => n.kind === 'end').map(n => n.ends[0]), sw = nodes.filter(n => n.kind === 'switch');
    assert.deepEqual([ends.length, sw.length], [2, 2]);
    const ts = ends.map(e => w.trains.buy(w.stations.addDepot(e.x, e.y).id, 'tank', ['coach'])); for (const n of sw) n.partners.forEach((ps, i) => { if (ps.length > 1) { const to = w.trains.way(n, i); if (to.p < 2) flip(w, n, i); } });
    const st = ends.map(e => w.stations.add(e.x + (e.x < 60 ? 4 : -4), e.y, 4)); assert.ok(st.every(s => s.id), JSON.stringify(st)); for (const t of ts) visitAll(w, t);
    const away = ends.map(e => q => Math.hypot(q.x - e.x, q.y - e.y)); let far = [0, 0]; ts[0].hold = true;
    for (let i = 0; i < 900; i++) { if (i === lead) ts[0].hold = false; w.step(); assert.equal(touching(w).length, 0); ts.forEach((t, j) => { far[j] = Math.max(far[j], away[j](t.path.at(-1))); }); }
    assert.ok(far.every(d => d > 60), `both came past the loop (${far.map(Math.round)}, ${lead})`);
  }
});
