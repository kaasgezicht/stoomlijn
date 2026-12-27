// Many trains (E3, PLAN §30): 200 on one large network, no two ever touch, and most keep moving;
// the network's caches (points, traffic, blocks) agree with working everything out again.
import test from 'node:test';
import { held } from '../../sim/rail/path.js';
import assert from 'node:assert/strict';
import { wander } from './wander.js';
import { PACE } from '../../sim/clock.js';
import { flatWorld, bigNetwork, touching } from './layouts.js';
import { TrackGraph } from '../../sim/track/graph.js';

test('200 random trains, signals on every stretch: five game days without a collision', () => {
  const w = wander(flatWorld('many', 512, 512)), { add } = bigNetwork(w, 1, { signals: 'path' });
  const step = () => { w.step(); const c = touching(w); assert.equal(c.length, 0, `step ${w.tick}: ${JSON.stringify(c[0])}`); };
  const SEEN = Math.round(1500 / PACE);                    // the same way run as before trains ran PACE times as fast: a random network fills up with waiting trains as they go
  while (w.trains.list.size < 200 && w.tick < 6000) { for (let k = 0; k < 4 && w.trains.list.size < 200; k++) add(); for (let k = 0; k < 20 / PACE; k++) step(); }
  assert.equal(w.trains.list.size, 200);
  let moving = 0; for (let k = 0; k < 1500; k++) { step(); if (k < SEEN) for (const t of w.trains.list.values()) if (t.lastMove > 0) moving++; }
  assert.ok(moving / SEEN / 200 > 0.4, `they moved ${(moving / SEEN / 2).toFixed(0)} % of the time`);
});

test('points kept from before are the same as points worked out afresh, after building, demolishing and undo', () => {
  const w = wander(flatWorld('points', 160, 160)); bigNetwork(w, 2, { W: 160, H: 160 });
  const same = () => {
    const g = new TrackGraph(w.track);
    for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) if (w.track.bitsAt(x, y)) for (let s = 0; s < 4; s++) assert.deepEqual(w.graph.points(x, y, s), g.work(x, y, s), `${x},${y},${s}`);
    for (const [k, a] of w.graph.at) { const q = a.e.pieces[a.k]; assert.equal(w.graph.pieceKey(...q), k); assert.equal(w.graph.edges.get(w.graph.pieceEdge.get(k)), a.e); }
    assert.equal(w.graph.at.size, w.graph.pieceEdge.size);
  };
  same();
  const tiles = [...w.graph.pieceEdge.keys()].filter((_, i) => i % 97 === 0).map(k => Math.floor(k / 12)); let n = 0;
  for (const t of tiles) if (w.builder.demolish(t % 160, Math.floor(t / 160)) !== null) n++;
  assert.ok(n > 5); same(); while (w.builder.canUndo) w.builder.undo(); same();
});

test('what the signals say about blocks agrees with looking at every train', () => {
  const w = wander(flatWorld('blocks', 256, 208)), { add } = bigNetwork(w, 3, { W: 256, H: 208, signals: 'block' }), c = w.claims, s = w.signals;
  const slow = (q, id) => { const b = s.parts(), at = b.get(c.key(q)), out = []; for (const t of w.trains.list.values()) if (t.id !== id && (t.path.slice(held(t)).some(a => b.get(c.key(a)) === at) || t.res.some(k => b.get(k) === at))) out.push(t.id); return out; };
  const taken = s.taken.bind(s); let asked = 0;
  s.taken = (q, id) => { const a = taken(q, id), b = slow(q, id); assert.ok(a ? b.includes(a) : !b.length, `step ${w.tick}: ${a} of ${b}`); asked++; return a; };
  for (let k = 0; k < 2500; k++) { if (k % 40 === 0 && w.trains.list.size < 40) add(); w.step(); if (k % 50 === 0) for (const g of s.list.values()) s.shows(g); }
  assert.ok(asked > 1000);
});
