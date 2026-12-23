// C2/C2b: the build pipeline (PLAN §4.3): plan checks, automatic earthworks, prices, build,
// demolish, undo, and what building leaves in a save. Small flat maps, values worked out by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG, GROUND } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { Builder, UNDO_DEPTH } from '../../sim/build/builder.js';
import { checkPlan } from '../../sim/build/plan.js';
import { COSTS, HEAVY } from '../../sim/build/costs.js';
import { World } from '../../sim/world.js';
import { readSave, SAVE_VERSION } from '../../sim/save.js';

const X = 0, Y = 1, N = 2, S = 4;                   // piece indices (sim/track/bits.js)

/** A flat map at `level`, its track and a builder on them (the builder only needs map + track). */
function flat(size = 48, level = 4) {
  const map = new TileMap(size, size); map.heights.fill(level);
  const track = new Track(map); map.track = track;
  return { map, track, b: new Builder({ map, track }) };
}
/** A straight along x: n X pieces from (x, y) at height z (quarter levels). */
const lineX = (x, y, n, z) => Array.from({ length: n }, (_, i) => ({ x: x + i, y, p: X, za: z, zb: z }));
const codes = r => r.reasons.map(q => q.code);
/** Everything building can change: heights, ground, flags (all of them, not sampled) and the track. */
function fullHash({ map, track }) {
  let h = 2166136261;
  for (const arr of [map.heights, map.ground, map.flags]) for (let i = 0; i < arr.length; i++) h = Math.imul(h ^ arr[i], 16777619);
  return (h >>> 0).toString(16) + track.hash();
}
/** Largest step between neighbouring corners. */
function maxStep(map) {
  let d = 0;
  for (let y = 0; y <= map.h; y++) for (let x = 0; x <= map.w; x++) {
    if (x < map.w) d = Math.max(d, Math.abs(map.corner(x, y) - map.corner(x + 1, y)));
    if (y < map.h) d = Math.max(d, Math.abs(map.corner(x, y) - map.corner(x, y + 1)));
  }
  return d;
}

test('prices come from data/prices.json and are frozen', () => {
  assert.equal(COSTS.track, 100);
  assert.equal(COSTS.refund, 0.5);
  assert.deepEqual({ ...HEAVY }, { volume: 40, depth: 4 });
  assert.throws(() => { COSTS.track = 1; });
  assert.throws(() => { HEAVY.depth = 1; });
});

test('validation: every reason a plan is red', () => {
  const s = flat();
  const red = (pieces, code, msg) => { const r = checkPlan(s.track, pieces); assert.equal(r.status, 'red', msg); assert.ok(codes(r).includes(code), `${msg}: ${codes(r)}`); };
  red([], 'empty', 'nothing planned');
  red(lineX(0, 10, 1, 16), 'edge', 'on the map edge');
  red([{ x: 10, y: 10, p: X, za: 16, zb: 19 }], 'grade', 'too steep (3 quarters in a tile)');
  red([{ x: 10, y: 10, p: N, za: 16, zb: 18 }], 'grade', 'too steep for a slanting piece');
  s.map.flags[10 * 48 + 20] |= FLAG.water;
  red(lineX(19, 10, 3, 16), 'water', 'over water');
  s.map.flags[14 * 48 + 20] |= FLAG.built;
  red(lineX(19, 14, 3, 16), 'built', 'through a building');
  s.track.lay(10, 20, X, 16, 16);
  red([{ x: 10, y: 20, p: Y, za: 16, zb: 18 }], 'grade', 'a crossing whose middle lies higher than the line there');
  red(lineX(11, 20, 1, 20), 'height', 'meets the track there at another height');
  red([{ x: 10, y: 20, p: N, za: 16, zb: 16 }], 'angle', 'a half on a straight with nothing beyond: a bad angle');
  red(lineX(10, 20, 1, 16), 'exists', 'already there');
  // a diamond crossing at 90 degrees is fine
  assert.notEqual(checkPlan(s.track, [{ x: 10, y: 20, p: Y, za: 16, zb: 16 }]).status, 'red');
});

test('industry yards take track only on their track row', () => {
  const s = flat();
  s.map.setSites([], { villages: [], industries: [{ x: 30, y: 30, w: 4, h: 3, track: [30, 33, 34, 33] }], farms: [], pastures: [], ponds: [] });
  assert.deepEqual([...new Set(codes(checkPlan(s.track, lineX(29, 31, 3, 16))))], ['industry']);
  assert.equal(checkPlan(s.track, lineX(29, 33, 6, 16)).status, 'green');
});

test('earthworks: a cut and a fill reach the track bed, with eased slopes around', () => {
  for (const [z, bed] of [[8, 2], [24, 6]]) {           // cut from level 4 to 2, fill to 6
    const s = flat(), r = s.b.build(lineX(10, 20, 5, z));
    assert.notEqual(r.status, 'red', codes(r).join());
    for (let x = 10; x <= 15; x++) for (const y of [20, 21]) assert.equal(s.map.corner(x, y), bed, `bed corner ${x},${y}`);
    assert.equal(maxStep(s.map), 1, 'no step over one level anywhere');
    assert.equal(r.earth.depth, 2);
    // the volume is every level moved: the bed (12 corners x 2) plus the 16 corners beside it (1 each)
    assert.equal(r.earth.volume, 12 * 2 + 16);
    assert.equal(r.cost.earth, r.earth.volume * COSTS.earth);
    assert.equal(r.cost.track, 5 * COSTS.track);
    // the moved land is bare earth; untouched land is not
    assert.equal(s.map.groundAt(12, 20), GROUND.earth);
    assert.equal(s.map.groundAt(12, 26), GROUND.grass);
  }
});

test('beside water, buildings and other track the earth ends in a wall, up to a height; no cutting below water; and not too big', () => {
  const near = (flag, code, wall, high) => {
    const s = flat(); s.map.flags[21 * 48 + 12] |= flag;          // right beside the line
    const r = checkPlan(s.track, lineX(10, 20, 5, wall)); assert.notEqual(r.status, 'red', 'a wall');
    assert.ok(!r.earth.corners.some(([i]) => [21, 22].includes(Math.floor(i / s.map.vw)) && [12, 13].includes(i % s.map.vw) && Math.floor(i / s.map.vw) === 22), 'the land there stays');
    assert.deepEqual(codes(checkPlan(s.track, lineX(10, 20, 5, high))), [code]);
    assert.notEqual(checkPlan(s.track, lineX(10, 20, 5, 20)).status, 'red', 'a fill of 1 level stays clear');
  };
  near(FLAG.water, 'earth-water', 32, 12);
  near(FLAG.built, 'earth-built', 32, 12);
  const s = flat(); s.track.lay(12, 23, X, 16, 16);
  assert.deepEqual(codes(checkPlan(s.track, lineX(10, 20, 5, 32))), ['earth-track']);
  const big = flat(128, 0);
  assert.deepEqual(codes(checkPlan(big.track, lineX(40, 60, 40, 100))), ['earth']);
});

test('amber when a lot of earth moves, green when little does', () => {
  const s = flat();
  assert.equal(checkPlan(s.track, lineX(10, 20, 3, 16)).status, 'green', 'on the land: no earthworks');
  assert.equal(checkPlan(s.track, lineX(10, 20, 3, 20)).status, 'green', 'a fill of 1 level');
  const deep = checkPlan(s.track, lineX(10, 20, 3, 4 * (4 + HEAVY.depth)));
  assert.equal(deep.status, 'amber', `a fill of ${HEAVY.depth} levels`);
  assert.ok(deep.heavy && deep.earth.depth === HEAVY.depth);
  const long = checkPlan(s.track, lineX(10, 20, 12, 24));
  assert.ok(long.earth.volume > HEAVY.volume && long.status === 'amber', `${long.earth.volume} levels moved in all`);
});

test('build then undo gives back the same world, and leaves no edits behind', () => {
  const s = flat(), before = fullHash(s);
  s.map.flags[20 * 48 + 12] |= 2 << FLAG.treeShift;               // a tree on the line
  s.map.flags[22 * 48 + 14] |= 1 << FLAG.rockShift;               // a rock on the slope
  s.map.editedFlags.clear(); s.map.generated.clear();             // as if the generator put them there
  const withScenery = fullHash(s);
  assert.notEqual(withScenery, before);
  const r = s.b.build(lineX(10, 20, 5, 24));
  assert.equal(r.cost.clear, 2 * COSTS.clear, 'the tree and the rock are cleared');
  assert.equal(s.map.flags[20 * 48 + 12] & FLAG.treeMask, 0);
  assert.equal(s.b.spent, r.cost.total);
  assert.ok(s.map.editedCorners.size && s.map.editedFlags.size && s.map.editedGround.size);
  assert.equal(s.b.undo(), 'build');
  assert.equal(fullHash(s), withScenery);
  assert.equal(s.track.count, 0);
  assert.equal(s.b.spent, 0);
  const e = s.map.exportEdits();
  assert.deepEqual(e, { corners: [], ground: [], flags: [] }, 'values back to the generated ones are no edits');
});

test('demolish refunds half and undo lays it again; a drag is one undo entry', () => {
  const s = flat();
  s.b.build(lineX(10, 20, 6, 16));
  s.b.build([{ x: 10, y: 30, p: N, za: 16, zb: 16 }, { x: 10, y: 30, p: S, za: 16, zb: 16 }]);
  const built = fullHash(s), spent = s.b.spent;
  assert.deepEqual(s.b.demolishInfo(12, 20), { pieces: 1, refund: COSTS.track * COSTS.refund, span: null });
  assert.equal(s.b.demolish(12, 20), 50);
  assert.equal(s.b.demolish(10, 30), Math.round(2 * Math.SQRT1_2 * 100 * 0.5), 'two halves on one tile');
  assert.equal(s.b.demolish(30, 30), null, 'no track there');
  assert.equal(s.b.undo(), 'demolish'); assert.equal(s.b.undo(), 'demolish');
  assert.equal(fullHash(s), built);
  assert.equal(s.b.spent, spent);
  const depth = s.b.undoList.length;
  for (const x of [11, 12, 13]) s.b.demolish(x, 20, 7);          // one drag
  s.b.demolish(14, 20, 8);                                         // the next drag
  assert.equal(s.b.undoList.length, depth + 2);
  assert.equal(s.b.undo(), 'demolish');
  assert.equal(s.track.bitsAt(14, 20), 1);
  assert.equal(s.track.bitsAt(12, 20), 0);
  assert.equal(s.b.undo(), 'demolish');
  assert.equal(fullHash(s), built);
});

test(`the undo list keeps the newest ${UNDO_DEPTH}`, () => {
  const s = flat(64);
  for (let i = 0; i < UNDO_DEPTH + 5; i++) s.b.build(lineX(2 + 2 * i, 30, 1, 16));
  assert.equal(s.b.undoList.length, UNDO_DEPTH);
  for (let i = 0; i < UNDO_DEPTH; i++) assert.equal(s.b.undo(), 'build');
  assert.equal(s.b.undo(), null);
  assert.equal(s.track.count, 5, 'the oldest five builds stay');
  assert.equal(s.track.bitsAt(2, 30), 1);
});

test('save v5: building edits (corners, ground, flags) round trip; v4 saves get no flag edits', () => {
  const w = new World('build-save', { size: 64 });
  let r = null;
  // somewhere dry with a tree: a short line one level above the land
  for (let t = 64 * 8; t < 64 * 56 && !r; t++) {
    const x = t % 64, y = (t - x) / 64;
    if (x < 8 || x > 50 || !(w.map.flags[t] & FLAG.treeMask)) continue;
    const z = (Math.max(...w.map.tileCorners(x, y)) + 1) * 4, plan = lineX(x - 1, y, 4, z);
    if (plan.every(q => !w.map.tileRange(q.x, q.y).some(c => c * 4 !== z - 4)) && w.builder.check(plan).status !== 'red') r = w.builder.build(plan);
  }
  assert.ok(r && r.earth.clear.length && r.earth.corners.length, 'found a spot to build with a tree');
  const save = JSON.parse(JSON.stringify(w.toSave()));
  assert.equal(save.v, SAVE_VERSION);
  assert.ok(save.game.edits.flags.length && save.game.edits.corners.length && save.game.edits.ground.length);
  const b = World.fromSave(save);
  assert.equal(b.hash(), w.hash());
  assert.deepEqual([...b.map.flags], [...w.map.flags]);
  assert.deepEqual([...b.map.ground], [...w.map.ground]);
  const v4 = { ...save, v: 4, game: { ...save.game, edits: { corners: save.game.edits.corners, ground: save.game.edits.ground } } };
  assert.deepEqual(readSave(v4).game.edits.flags, []);
  assert.equal(World.fromSave(v4).track.count, w.track.count);
});
