// C3: layer 1 and spans (PLAN §15): a bridge or tunnel is a straight run of layer-1 pieces that
// joins ground track at its two end points; track under a bridge (or over a tunnel) is separate,
// even where points coincide, as long as the clearance (2 levels) is kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { Track, CLEARANCE } from '../../sim/track/track.js';
import { TrackGraph } from '../../sim/track/graph.js';
import { layPath } from '../../sim/track/lay.js';
import { spanPieces } from '../../sim/track/spans.js';
import { PIECES, LAYER } from '../../sim/track/bits.js';
import { World } from '../../sim/world.js';
import { readSave, SAVE_VERSION } from '../../sim/save.js';

function setup(size = 48) {
  const m = new TileMap(size, size); m.heights.fill(2);
  const t = new Track(m); m.track = t;
  return { m, t, g: new TrackGraph(t) };
}
const kinds = g => { const k = {}; for (const n of g.nodes.values()) k[n.kind] = (k[n.kind] || 0) + 1; return k; };
const same = s => assert.equal(new TrackGraph(s.t).canonical(), s.g.canonical(), 'incremental graph equals a full rebuild');
/** Ground line, bridge, ground line along +x at height z: 5 + n + 5 pieces from x0. */
function bridgeLine(s, x0, y, n, z) {
  const a = layPath(s.t, { x: x0, y, side: 2, h: 0, z }, '5S');
  const sp = s.t.addSpan({ kind: 'bridge', type: 'girder', x: a.x, y: a.y, side: a.side, h: 0, n, z, g: 0 });
  const end = spanPieces(sp).end;
  layPath(s.t, end, '5S');
  return sp;
}

test('span pieces: axis with a grade, diagonal level', () => {
  const ax = spanPieces({ x: 10, y: 10, side: 2, h: 0, n: 4, z: 8, g: 1 });
  assert.deepEqual(ax.pieces.map(q => [q.x, q.y, PIECES[q.p].name, q.za, q.zb]), [[10, 10, 'X^', 8, 9], [11, 10, 'X^', 9, 10], [12, 10, 'X^', 10, 11], [13, 10, 'X^', 11, 12]]);
  assert.deepEqual(ax.end, { x: 14, y: 10, side: 2, h: 0, z: 12 });
  const dg = spanPieces({ x: 10, y: 10, side: 2, h: 1, n: 4, z: 8, g: 0 });
  assert.ok(dg.pieces.every(q => q.p >= LAYER && !PIECES[q.p].name.startsWith('X') && !PIECES[q.p].name.startsWith('Y')));
  const len = dg.pieces.reduce((a, q) => a + PIECES[q.p].len, 0);
  assert.ok(Math.abs(len - 4 * Math.SQRT1_2) < 1e-9);
});

test('a bridge over a line: two separate edges, no nodes where they cross', () => {
  const s = setup();
  layPath(s.t, { x: 15, y: 4, side: 3, h: 2, z: 8 }, '20S');          // the line underneath, along +y
  bridgeLine(s, 5, 14, 11, 8 + CLEARANCE);
  assert.deepEqual(kinds(s.g), { end: 4 });
  const lens = [...s.g.edges.values()].map(e => e.len).sort((a, b) => a - b);
  assert.deepEqual(lens, [20, 21]);
  same(s);
  assert.equal(s.t.spanAt(15, 14).kind, 'bridge');
  assert.equal(s.t.spanAt(9, 14), null);
});

test('a diagonal bridge over a line shares points with it at another height', () => {
  const s = setup();
  layPath(s.t, { x: 15, y: 4, side: 3, h: 2, z: 8 }, '20S');
  const a = layPath(s.t, { x: 8, y: 8, side: 3, h: 1, z: 16 }, '6S');      // diagonal approach, level
  const sp = s.t.addSpan({ kind: 'bridge', type: 'girder', ...a, n: 10, g: 0 });
  layPath(s.t, spanPieces(sp).end, '6S');
  assert.deepEqual(kinds(s.g), { end: 4 });
  assert.equal(s.g.edges.size, 2);
  // some point is used by both lines: two heights, two point ids
  const both = [...s.g.pointEdges.keys()].filter(id => id >= s.g.sky && s.g.pointEdges.has(id - s.g.sky));
  assert.ok(both.length >= 1, 'a shared point');
  same(s);
});

test('clearance: track under a bridge and over a tunnel keeps 2 levels', () => {
  const s = setup();
  bridgeLine(s, 5, 14, 11, 20);
  assert.equal(s.t.whyNot(15, 14, 1, 20 - CLEARANCE + 1, 20 - CLEARANCE + 1), 'clearance');
  assert.equal(s.t.whyNot(15, 14, 1, 20 - CLEARANCE, 20 - CLEARANCE), null);
  const tn = { kind: 'tunnel', type: 'tunnel', x: 10, y: 30, side: 2, h: 0, n: 6, z: 8, g: 0 };
  s.t.addSpan(tn);
  assert.equal(s.t.whyNot(12, 30, 1, 8 + CLEARANCE - 1, 8 + CLEARANCE - 1), 'clearance');
  assert.equal(s.t.whyNot(12, 30, 1, 8 + CLEARANCE, 8 + CLEARANCE), null);
  // a span over a tile whose ground track is too close
  s.t.lay(30, 5, 1, 12, 12);
  assert.equal(s.t.whyNotSpan({ kind: 'bridge', type: 'girder', x: 28, y: 5, side: 2, h: 0, n: 4, z: 16, g: 0 }), 'clearance');
  assert.equal(s.t.whyNotSpan({ kind: 'bridge', type: 'girder', x: 28, y: 5, side: 2, h: 0, n: 4, z: 20, g: 0 }), null);
  // one span per tile
  assert.equal(s.t.whyNotSpan({ kind: 'bridge', type: 'girder', x: 15, y: 10, side: 3, h: 2, n: 8, z: 40, g: 0 }), 'span');
});

test('removing a span gives back the track as it was', () => {
  const s = setup(), before = s.t.hash(), g0 = s.g.canonical();
  const sp = s.t.addSpan({ kind: 'bridge', type: 'trestle', x: 10, y: 10, side: 2, h: 0, n: 5, z: 12, g: 1 });
  assert.equal(s.t.count, 5);
  assert.deepEqual(kinds(s.g), { end: 2 });
  assert.equal(s.t.removeSpan(sp.id).id, sp.id);
  assert.equal(s.t.hash(), before);
  assert.equal(s.g.canonical(), g0);
  assert.equal(s.t.removeSpan(sp.id), null);
});

test('spans round trip through a save (v6); a v5 save gets none; damage is reported', () => {
  const w = new World('spans', { size: 64 });
  w.track.addSpan({ kind: 'tunnel', type: 'tunnel', x: 20, y: 20, side: 2, h: 0, n: 8, z: 4, g: 1 });
  w.track.addSpan({ kind: 'bridge', type: 'viaduct', x: 20, y: 30, side: 3, h: 1, n: 6, z: 40, g: 0 });
  const save = JSON.parse(JSON.stringify(w.toSave()));
  assert.equal(save.v, SAVE_VERSION);
  assert.equal(save.game.spans.length, 2);
  const b = World.fromSave(save);
  assert.equal(b.hash(), w.hash());
  assert.equal(b.graph.canonical(), w.graph.canonical());
  assert.equal(b.track.spanAt(22, 20).kind, 'tunnel');
  const v5 = JSON.parse(JSON.stringify(save)); v5.v = 5; delete v5.game.spans;
  assert.deepEqual(readSave(v5).game.spans, []);
  for (const bad of [[{ id: 1 }], [{ ...save.game.spans[0], n: -1 }], [save.game.spans[0], save.game.spans[0]], 'x'])
    assert.throws(() => World.fromSave({ ...save, game: { ...save.game, spans: bad } }), /bridges and tunnels/);
});
