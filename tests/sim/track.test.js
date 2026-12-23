// C1: track bits, side heights, the derived graph and its incremental updates (PLAN §4.1).
// Expected values are worked out by hand: an axis piece is 1 tile, a diagonal half √½.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { TrackGraph, WIDE_KMH, TIGHT_KMH, BUFFER_KMH } from '../../sim/track/graph.js';
import { layPath } from '../../sim/track/lay.js';
import { BIT, PIECES } from '../../sim/track/bits.js';
import { Rng } from '../../sim/rng.js';

const H = Math.SQRT1_2, near = (a, b) => Math.abs(a - b) < 1e-9;
function setup(size = 32) {
  const m = new TileMap(size, size); m.heights.fill(2);
  const t = new Track(m); m.track = t;
  return { m, t, g: new TrackGraph(t) };
}
/** Lay paths ([start, tokens], start defaults: side 2, heading 0, height 8 quarters = level 2). */
function layout(...paths) {
  const s = setup();
  s.ends = paths.map(([st, tok]) => layPath(s.t, { side: 2, h: 0, z: 8, ...st }, tok));
  return s;
}
const kinds = g => { const k = {}; for (const n of g.nodes.values()) k[n.kind] = (k[n.kind] || 0) + 1; return k; };
const edges = g => [...g.edges.values()].sort((a, b) => a.len - b.len || a.vmax - b.vmax);
/** One check per layout: node kinds, and per edge (shortest first) [len, |rise|, grade, vmax]. */
function expectGraph(s, nodes, list) {
  assert.deepEqual(kinds(s.g), nodes);
  const es = edges(s.g);
  assert.equal(es.length, list.length, 'edge count');
  list.forEach(([len, rise, grade, vmax], i) => {
    assert.ok(near(es[i].len, len), `edge ${i} length ${es[i].len} != ${len}`);
    assert.equal(Math.abs(es[i].rise), rise, `edge ${i} rise`);
    assert.equal(es[i].grade, grade, `edge ${i} grade`);
    assert.equal(es[i].vmax, vmax, `edge ${i} speed`);
  });
  assert.equal(new TrackGraph(s.t).canonical(), s.g.canonical(), 'incremental build equals a full rebuild');
}
const I = Infinity;

const LAYOUTS = [
  ['one straight', [[{ x: 4, y: 10 }, 'S']], { end: 2 }, [[1, 0, 0, I]]],
  ['five along x', [[{ x: 4, y: 10 }, '5S']], { end: 2 }, [[5, 0, 0, I]]],
  ['five along y', [[{ x: 4, y: 4, side: 3, h: 2 }, '5S']], { end: 2 }, [[5, 0, 0, I]]],
  ['diagonal', [[{ x: 4, y: 4, h: 1 }, '4S']], { end: 2 }, [[4 * H, 0, 0, I]]],
  ['other diagonal', [[{ x: 4, y: 20, h: 7 }, '6S']], { end: 2 }, [[6 * H, 0, 0, I]]],
  ['one wide bend right', [[{ x: 4, y: 10 }, 'S R S']], { end: 2 }, [[1 + 2 * H, 0, 0, WIDE_KMH]]],
  ['one wide bend left', [[{ x: 4, y: 10 }, 'S L S']], { end: 2 }, [[1 + 2 * H, 0, 0, WIDE_KMH]]],
  ['tight right angle', [[{ x: 4, y: 10 }, 'S R R S']], { end: 2 }, [[3 + H, 0, 0, TIGHT_KMH]]],
  ['wide right angle', [[{ x: 4, y: 10 }, 'S R 2S R S']], { end: 2 }, [[3 + 3 * H, 0, 0, WIDE_KMH]]],
  ['wide S-bend', [[{ x: 4, y: 10 }, 'S R S L S']], { end: 2 }, [[3 + 2 * H, 0, 0, WIDE_KMH]]],
  ['diagonal jog by one tile (bends 1 tile apart: tight)', [[{ x: 4, y: 4, h: 1 }, '2S L R 2S']], { end: 2 }, [[1 + 5 * H, 0, 0, TIGHT_KMH]]],
  ['diagonal jog by two tiles (wide)', [[{ x: 4, y: 4, h: 1 }, '2S L S R 2S']], { end: 2 }, [[2 + 5 * H, 0, 0, WIDE_KMH]]],
  ['tight ring', [[{ x: 10, y: 10 }, 'S R R S R R S R R S R R']], { loop: 1 }, [[4 * (2 + H), 0, 0, TIGHT_KMH]]],
  ['wide ring', [[{ x: 10, y: 10 }, 'S R 2S R S R 2S R S R 2S R S R 2S R']], { loop: 1 }, [[8 + 12 * H, 0, 0, WIDE_KMH]]],
  // switch branches carry no limit of their own: trains slow to 40 where they turn off the straight (D2)
  ['switch right', [[{ x: 4, y: 10 }, '6S'], [{ x: 6, y: 10 }, 'R 3S']], { end: 3, switch: 1 }, [[2, 0, 0, I], [4 * H, 0, 0, I], [4, 0, 0, I]]],
  ['switch left', [[{ x: 4, y: 10 }, '6S'], [{ x: 6, y: 10 }, 'L 3S']], { end: 3, switch: 1 }, [[2, 0, 0, I], [4 * H, 0, 0, I], [4, 0, 0, I]]],
  ['Y switch', [[{ x: 4, y: 10 }, '2S'], [{ x: 6, y: 10 }, 'R 2S'], [{ x: 6, y: 10 }, 'L 2S']], { end: 3, switch: 1 }, [[2, 0, 0, I], [3 * H, 0, 0, I], [3 * H, 0, 0, I]]],
  ['three-way junction', [[{ x: 4, y: 10 }, '5S'], [{ x: 6, y: 10 }, 'R 2S'], [{ x: 6, y: 10 }, 'L 2S']], { end: 4, junction: 1 }, [[2, 0, 0, I], [3 * H, 0, 0, I], [3 * H, 0, 0, I], [3, 0, 0, I]]],
  ['flat crossing in a tile', [[{ x: 4, y: 10 }, '8S'], [{ x: 8, y: 6, side: 3, h: 2 }, '8S']], { end: 4 }, [[8, 0, 0, I], [8, 0, 0, I]]],
  ['diagonals crossing at a point', [[{ x: 6, y: 6, h: 1 }, '8S'], [{ x: 6, y: 13, h: 7 }, '8S']], { end: 4 }, [[8 * H, 0, 0, I], [8 * H, 0, 0, I]]],
  ['easy climb', [[{ x: 4, y: 10 }, '2S 4S+ 2S']], { end: 2 }, [[8, 4, 1, I]]],
  ['steep climb', [[{ x: 4, y: 10 }, '2S 2S++ 2S']], { end: 2 }, [[6, 4, 2, I]]],
  ['easy descent', [[{ x: 4, y: 10 }, '4S-']], { end: 2 }, [[4, 4, 1, I]]],
  ['climb then fall back', [[{ x: 4, y: 10 }, '3S+ 3S-']], { end: 2 }, [[6, 0, 1, I]]],
  ['two separate lines', [[{ x: 4, y: 4 }, '3S'], [{ x: 4, y: 20 }, '5S']], { end: 4 }, [[3, 0, 0, I], [5, 0, 0, I]]],
  ['balloon loop', [[{ x: 8, y: 10 }, '2S'], [{ x: 10, y: 10 }, 'R S L L L L L L S']], { end: 1, switch: 1 }, [[2, 0, 0, I], [3 + 6 * H, 0, 0, TIGHT_KMH]]],
  ['switch on a gradient line (flat switch, climb after)', [[{ x: 4, y: 10 }, '3S 4S+'], [{ x: 6, y: 10 }, 'R 3S']], { end: 3, switch: 1 }, [[2, 0, 0, I], [4 * H, 0, 0, I], [5, 4, 1, I]]],
];

for (const [name, paths, nodes, list] of LAYOUTS) test(`layout: ${name}`, () => expectGraph(layout(...paths), nodes, list));

test('layout: a 90 degree kink is a dead end for both lines', () => {
  const s = setup();
  s.t.lay(10, 10, 4, 8, 8);           // S half: leaves its +x side heading +x-y
  s.t.lay(11, 10, 5, 8, 8);           // W half: enters its -x side heading +x+y, 90 degrees off
  expectGraph(s, { end: 3 }, [[H, 0, 0, I], [H, 0, 0, I]]);
});

test('layout: removing a middle piece splits the line', () => {
  const s = layout([{ x: 4, y: 10 }, '7S']);
  s.t.remove(7, 10, 0);
  expectGraph(s, { end: 4 }, [[3, 0, 0, I], [3, 0, 0, I]]);
});

test('layout: removing a switch branch leaves one line', () => {
  const s = layout([{ x: 4, y: 10 }, '6S'], [{ x: 6, y: 10 }, 'R 3S']);
  for (const [x, y, p] of [[6, 10, 5], [6, 11, 3], [7, 11, 5], [7, 12, 3]]) assert.ok(s.t.remove(x, y, p), `piece ${x},${y},${p}`);
  expectGraph(s, { end: 2 }, [[6, 0, 0, I]]);
});

test('ends of a line know their stopping speed', () => assert.equal(BUFFER_KMH, 15));

test('incremental updates equal a full rebuild through random laying and lifting', () => {
  const s = setup(32), rng = new Rng('track-incremental'), laid = [];
  for (let k = 0; k < 400; k++) {
    if (laid.length && rng.next() < 0.35) {
      const [x, y, p] = laid.splice(Math.floor(rng.next() * laid.length), 1)[0];
      s.t.remove(x, y, p);
    } else {
      const x = 2 + Math.floor(rng.next() * 20), y = 2 + Math.floor(rng.next() * 20), p = Math.floor(rng.next() * 6);
      const za = 8 + Math.floor(rng.next() * 3) - 1, zb = za + Math.floor(rng.next() * 3) - 1;
      if (!s.t.whyNot(x, y, p, za, zb)) { s.t.lay(x, y, p, za, zb); laid.push([x, y, p]); }
    }
    if (k % 20 === 19) assert.equal(s.g.canonical(), new TrackGraph(s.t).canonical(), `after ${k + 1} changes`);
  }
  assert.ok(s.g.edges.size > 5);
});

test('laying rules: edge, water, buildings, grades, switches and crossings on a slope', () => {
  const s = setup();
  assert.equal(s.t.whyNot(0, 5, 0, 8, 8), 'edge');
  s.m.flags[5 * 32 + 5] |= FLAG.water;
  assert.equal(s.t.whyNot(5, 5, 0, 8, 8), 'water');
  s.m.flags[5 * 32 + 6] |= FLAG.built;
  assert.equal(s.t.whyNot(6, 5, 0, 8, 8), 'built');
  assert.equal(s.t.whyNot(8, 8, 0, 8, 11), 'grade', 'steeper than 2 quarters a tile');
  assert.equal(s.t.whyNot(8, 8, 2, 8, 9), null, 'a slanting piece rises a quarter');
  assert.equal(s.t.whyNot(8, 8, 2, 8, 10), 'grade', 'but not two: it is short');
  s.t.lay(8, 8, 0, 8, 9);
  assert.equal(s.t.whyNot(8, 8, 5, 8, 8), null, 'a switch on a sloping tile, level');
  assert.equal(s.t.whyNot(8, 8, 5, 9, 8), null, 'or climbing along');
  assert.equal(s.t.whyNot(8, 8, 5, 9, 9), 'height', 'at one height where they part');
  assert.equal(s.t.whyNot(8, 8, 1, 8, 9), null, 'a crossing where both are as high in the middle');
  assert.equal(s.t.whyNot(8, 8, 1, 8, 8), null, 'or half a quarter apart');
  assert.equal(s.t.whyNot(8, 8, 1, 9, 10), 'grade', 'no more');
  assert.equal(s.t.whyNot(9, 8, 0, 8, 8), 'height', 'must meet the height already at the shared point');
  assert.equal(s.t.whyNot(9, 8, 0, 9, 9), null);
  assert.equal(s.t.whyNot(8, 8, 0, 8, 9), 'exists');
});

test('laying clears trees and rocks on the tile', () => {
  const s = setup();
  s.m.flags[10 * 32 + 10] |= (2 << FLAG.treeShift) | (1 << FLAG.rockShift);
  s.t.lay(10, 10, 0, 8, 8);
  assert.equal(s.m.flags[10 * 32 + 10] & (FLAG.treeMask | FLAG.rockMask), 0);
});

test('a lifted piece frees the heights nothing else uses', () => {
  const s = layout([{ x: 4, y: 10 }, '2S+']);
  s.t.remove(5, 10, 0);
  assert.equal(s.t.sideZ(4, 10, 0), 9, 'shared point keeps its height');
  assert.equal(s.t.sideZ(5, 10, 0), 255, 'far end is free again');
  assert.equal(s.t.whyNot(5, 10, 0, 9, 8), null, 'and can be laid back down hill');
});

test('track export / import round trip', () => {
  const a = layout([{ x: 4, y: 10 }, '3S R S L 4S+'], [{ x: 6, y: 10 }, 'L 3S']);
  const b = setup();
  b.t.import(JSON.parse(JSON.stringify(a.t.export())));
  assert.equal(b.t.hash(), a.t.hash());
  assert.equal(b.g.canonical(), a.g.canonical());
  assert.throws(() => setup().t.import([1, 2, 3]), /damaged/);
  assert.throws(() => setup().t.import([0, 64, 0, 0]), /damaged/);
});

test('piece table: every piece joins two different sides, halves are √½ long', () => {
  for (const pc of PIECES) assert.notEqual(pc.sides[0], pc.sides[1]);
  assert.equal(BIT.X | BIT.Y | BIT.N | BIT.E | BIT.S | BIT.W, 63);
  assert.ok(near(PIECES[2].len, H));
});

test('a world saves and loads its track (save v4), and v3 saves load with none', async () => {
  const { World } = await import('../../sim/world.js');
  const { readSave } = await import('../../sim/save.js');
  const w = new World('rails', { size: 64 });
  // lay on the first dry, unbuilt stretch of 6 tiles along x, at the land's highest corner
  let done = false;
  for (let y = 4; y < 60 && !done; y++) for (let x = 4; x < 54 && !done; x++) {
    let ok = true, top = 0;
    for (let i = 0; i < 6; i++) { const f = w.map.flagsAt(x + i, y); if (f & (FLAG.water | FLAG.built)) ok = false; top = Math.max(top, ...w.map.tileCorners(x + i, y)); }
    if (ok) { layPath(w.track, { x, y, side: 2, h: 0, z: top * 4 }, '6S'); done = true; }
  }
  assert.ok(done && w.graph.edges.size === 1);
  const back = World.fromSave(JSON.parse(JSON.stringify(w.toSave())));
  assert.equal(back.hash(), w.hash());
  assert.equal(back.graph.canonical(), w.graph.canonical());
  const v3 = JSON.parse(JSON.stringify(w.toSave()));
  v3.v = 3; delete v3.game.track;
  assert.deepEqual(readSave(v3).game.track, []);
  assert.equal(World.fromSave(v3).track.count, 0);
});
