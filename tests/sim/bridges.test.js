// C3: planning bridges and tunnels with the Pieces tool (PLAN §4.2, §15): the span finds its own
// length, its type follows from what it crosses (or the player's choice), and building, demolishing
// and undo treat it as one thing. Terrain is shaped by hand; values worked out from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { TrackGraph } from '../../sim/track/graph.js';
import { Builder } from '../../sim/build/builder.js';
import { planPieces, tokensFor } from '../../sim/build/pieces.js';
import { checkPlan } from '../../sim/build/plan.js';
import { spanCost } from '../../sim/build/bridges.js';
import { layPath } from '../../sim/track/lay.js';
import { PRICES } from '../../sim/data.js';

/** A 48² map whose corner (x, y) has level f(x, y); its track, graph and a builder. */
function land(f, size = 48) {
  const map = new TileMap(size, size);
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) map.heights[y * map.vw + x] = f(x, y);
  const track = new Track(map); map.track = track;
  return { map, track, graph: new TrackGraph(track), b: new Builder({ map, track }) };
}
const canyon = (lo, x0, x1, hi = 10) => (x, y) => (x >= x0 && x <= x1 ? lo : hi);
const head = (x, y, z, h = 0) => ({ x, y, side: [2, 2, 3, 3, 0, 0, 1, 1][h], h, z });
const plan = (s, hd, steps) => { const p = planPieces(s.track, hd, steps); return { p, c: checkPlan(s.track, p.pieces, p.spans) }; };
const S = ['S'], bridge = (type = null, grade = '') => tokensFor('bridge', grade, type), tunnel = tokensFor('tunnel', '');
const codes = c => c.reasons.map(r => r.code);

test('a viaduct across a canyon: the length is found, the type follows the height', () => {
  const s = land(canyon(2, 15, 20));
  const { p, c } = plan(s, head(10, 20, 40), [S, S, S, S, bridge()]);
  assert.equal(p.error, null);
  const sp = p.spans[0].span;
  assert.deepEqual([sp.kind, sp.type, sp.x, sp.n, sp.z, sp.g], ['bridge', 'viaduct', 14, 7, 40, 0]);
  assert.equal(p.spans[0].height, 8);
  assert.deepEqual(p.head, { x: 21, y: 20, side: 2, h: 0, z: 40 });
  assert.equal(c.status, 'green', codes(c).join());
  assert.equal(c.cost.bridge, 7 * PRICES.bridges.viaduct.perTile);
  assert.equal(c.cost.total, c.cost.track + c.cost.joint + c.cost.earth + c.cost.clear + c.cost.bridge);
  // the player's choice is checked against the type's limits
  assert.deepEqual(codes(plan(s, head(10, 20, 40), [S, S, S, S, bridge('trestle')]).c), ['type-high']);
});

test('a girder bridge over track keeps the clearance; too low is red', () => {
  const valley = (lo) => (x, y) => (x >= 15 && x <= 20 ? lo : 4);
  const s = land(valley(2));
  layPath(s.track, { x: 17, y: 2, side: 3, h: 2, z: 8 }, '40S');      // a line along the valley floor
  const { p, c } = plan(s, head(10, 20, 16), [S, S, S, S, bridge(), S, S]);
  assert.equal(p.spans[0].span.type, 'girder');
  assert.ok(p.spans[0].over.track);
  assert.notEqual(c.status, 'red', codes(c).join());
  const r = s.b.build(p.pieces, p.spans);
  assert.notEqual(r.status, 'red');
  const kinds = [...s.graph.nodes.values()].map(n => n.kind).sort();
  assert.deepEqual(kinds, ['end', 'end', 'end', 'end'], 'two lines, crossing without meeting');
  // the same with the valley only a level below: no room for a train under the deck
  const t = land(valley(3));
  layPath(t.track, { x: 17, y: 2, side: 3, h: 2, z: 12 }, '40S');
  assert.ok(codes(plan(t, head(10, 20, 16), [S, S, S, S, bridge()]).c).includes('clearance'));
});

test('a tunnel through a mountain; the land over it stays', () => {
  const hill = (x, y) => (x >= 15 && x <= 25 ? 10 : 2);
  const s = land(hill);
  const { p, c } = plan(s, head(10, 20, 8), [S, S, S, S, tunnel, S, S]);
  const sp = p.spans[0].span;
  assert.deepEqual([sp.kind, sp.type, sp.x, sp.n], ['tunnel', 'tunnel', 14, 12]);
  assert.equal(c.cost.tunnel, 12 * PRICES.tunnel.perTile + 2 * PRICES.tunnel.portal);
  assert.equal(c.cost.tunnel, spanCost(sp));
  assert.equal(c.status, 'green', codes(c).join());
  s.b.build(p.pieces, p.spans);
  for (let x = 16; x <= 25; x++) assert.equal(s.map.corner(x, 20), 10, `the hill over the tunnel at ${x}`);
  assert.equal(s.graph.edges.size, 1, 'one line through the tunnel');
  assert.equal([...s.graph.edges.values()][0].len, 4 + 12 + 2);
  // demolish lifts the whole tunnel; undo brings it back
  const before = s.track.hash();
  assert.deepEqual(s.b.demolishInfo(20, 20), { pieces: 12, refund: Math.round(spanCost(sp) * PRICES.refund), span: 'tunnel' });
  s.b.demolish(20, 20);
  assert.equal(s.track.spans.size, 0);
  assert.equal(s.graph.edges.size, 2);
  s.b.undo();
  assert.equal(s.track.hash(), before);
  s.b.undo();
  assert.equal(s.track.count, 0, 'undoing the build lifts the tunnel and its approaches');
});

test('every reason a span is red', () => {
  const flat = land(() => 2);
  assert.equal(plan(flat, head(10, 20, 8), [bridge()]).p.error, 'span-nothing');
  assert.equal(plan(flat, head(10, 20, 8), [tunnel]).p.error, 'tunnel-nothing');
  assert.equal(plan(flat, head(10, 20, 8, 1), [bridge(null, '+')]).p.error, 'span-nothing', 'slanting, on a slope: the same');
  const wide = land(canyon(2, 12, 40));
  assert.equal(plan(wide, head(5, 20, 40), [S, S, S, S, S, S, bridge()]).p.error, 'span-long');
  const cliff = land((x) => (x >= 15 && x <= 20 ? 2 : x > 20 ? 20 : 10));
  assert.equal(plan(cliff, head(10, 20, 40), [S, S, S, S, bridge()]).p.error, 'span-hill');
  const shelf = land((x) => (x < 15 ? 2 : x <= 25 ? 12 : 0));
  assert.equal(plan(shelf, head(10, 20, 8), [S, S, S, S, tunnel]).p.error, 'tunnel-air');
  // a girder can't be longer than its limit
  const s = land(canyon(2, 15, 26));
  const r = plan(s, head(10, 20, 40), [S, S, S, S, bridge('girder')]);
  assert.ok(r.p.spans[0].span.n > PRICES.bridges.girder.maxLen);
  assert.deepEqual(codes(r.c), ['type-long']);
  assert.equal(plan(s, head(10, 20, 40), [S, S, S, S, bridge()]).c.status, 'amber', 'a long viaduct is amber');
});

test('a diagonal bridge and a climbing one', () => {
  const s = land(canyon(2, 15, 20));
  // the first diagonal start from which a bridge reaches across
  let d = null;
  for (let k = 0; k < 16 && !d; k++) { const r = plan(s, head(10, 10, 40, 1), [...Array(k).fill(S), bridge()]); if (!r.p.error) d = r; }
  assert.ok(d, 'a diagonal bridge across the canyon');
  assert.equal(d.p.spans[0].span.g, 0);
  assert.notEqual(d.c.status, 'red', codes(d.c).join());
  const up = plan(land((x) => (x >= 15 && x <= 20 ? 2 : x > 20 ? 11 : 10)), head(10, 20, 40), [S, S, S, S, bridge(null, '+')]);
  assert.equal(up.p.error, null);
  assert.equal(up.p.spans[0].span.g, 1);
  assert.equal(up.p.head.z, 40 + up.p.spans[0].span.n);
});
