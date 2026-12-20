// C6: the Land tool (sim/build/terraform.js): raise, lower, level and smooth with a brush or an
// area; slopes eased round it; land under track, buildings, stations, industries and plots kept;
// water filled and dug; prices; build and undo through the builder; edits saved with the map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG, GROUND } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { Builder } from '../../sim/build/builder.js';
import { COSTS } from '../../sim/build/costs.js';
import { planTerraform, brushTiles, rectTiles, tileLevel, MAX_AREA } from '../../sim/build/terraform.js';

const S = 48;
function flat(level = 4) {
  const map = new TileMap(S, S); map.heights.fill(level);
  const track = new Track(map); map.track = track;
  const w = { map, track }; w.builder = new Builder(w);
  return w;
}
/** A lake on tiles x0..x1, y0..y1 at `level` (its corners there too). */
function lake(map, x0, y0, x1, y1, level) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = y * S + x; map.flags[t] |= FLAG.water | FLAG.lake; map.ground[t] = GROUND.water; }
  for (let y = y0; y <= y1 + 1; y++) for (let x = x0; x <= x1 + 1; x++) map.heights[y * map.vw + x] = level;
}
function maxStep(map) {
  let d = 0;
  for (let y = 0; y <= map.h; y++) for (let x = 0; x <= map.w; x++) {
    if (x < map.w) d = Math.max(d, Math.abs(map.corner(x, y) - map.corner(x + 1, y)));
    if (y < map.h) d = Math.max(d, Math.abs(map.corner(x, y) - map.corner(x, y + 1)));
  }
  return d;
}
const fullHash = ({ map, track }) => { let h = 2166136261; for (const a of [map.heights, map.ground, map.flags]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return (h >>> 0).toString(16) + track.hash(); };

test('brushes and areas', () => {
  const { map } = flat();
  assert.equal(brushTiles(map, 10, 10, 1).length, 1);
  assert.equal(brushTiles(map, 10, 10, 3).length, 9);
  assert.equal(brushTiles(map, 0, 0, 5).length, 9, 'cut off at the map edge');
  assert.equal(rectTiles(map, 5, 5, 8, 6).length, 8);
  assert.equal(rectTiles(map, 0, 0, 100, 0).length, Math.min(S, MAX_AREA), 'at most MAX_AREA a side');
  map.heights[10 * map.vw + 10] = 8;
  assert.equal(tileLevel(map, 10, 10), 5);
});

test('raise, lower, level, smooth: the area moves, the slopes round it are eased', () => {
  let w = flat();
  let r = planTerraform(w, { mode: 'raise', tiles: brushTiles(w.map, 20, 20, 3) });
  assert.equal(r.status, 'green');
  assert.equal(r.corners.length, 16, 'a 3x3 brush raises its 16 corners');
  assert.equal(r.volume, 16);
  assert.equal(r.cost.earth, 16 * COSTS.earth);
  assert.equal(r.cost.total, r.cost.earth + r.cost.clear + r.cost.water);
  w.builder.terraform({ mode: 'raise', tiles: brushTiles(w.map, 20, 20, 3) });
  w.builder.terraform({ mode: 'raise', tiles: brushTiles(w.map, 20, 20, 3) });
  w.builder.terraform({ mode: 'raise', tiles: brushTiles(w.map, 20, 20, 3) });
  assert.equal(w.map.corner(20, 20), 7, 'three times up');
  assert.equal(maxStep(w.map), 1, 'no step over one level anywhere');
  assert.equal(w.map.ground[20 * S + 20], GROUND.earth, 'moved land is bare earth');
  w = flat(10);
  w.builder.terraform({ mode: 'lower', tiles: brushTiles(w.map, 20, 20, 5) });
  assert.equal(w.map.corner(20, 20), 9);
  w = flat();
  r = w.builder.terraform({ mode: 'level', tiles: rectTiles(w.map, 10, 10, 15, 13), level: 8 });
  assert.equal(r.status, 'green');
  for (let y = 10; y <= 14; y++) for (let x = 10; x <= 16; x++) assert.equal(w.map.corner(x, y), 8);
  assert.equal(maxStep(w.map), 1);
  // smooth takes a spike down
  w = flat(); w.map.heights[20 * w.map.vw + 20] = 9;
  r = w.builder.terraform({ mode: 'smooth', tiles: brushTiles(w.map, 20, 20, 3) });
  assert.ok(w.map.corner(20, 20) < 9 && r.status === 'green', 'the spike comes down');
  assert.equal(planTerraform(flat(), { mode: 'smooth', tiles: brushTiles(w.map, 20, 20, 3) }).why, 'terra-nothing', 'flat land: nothing to smooth');
  assert.equal(planTerraform(flat(0), { mode: 'lower', tiles: [100] }).why, 'terra-nothing', 'nothing below level 0');
});

test('land that carries something stays: quietly inside the area, red when the slopes must move it', () => {
  const w = flat();
  w.track.lay(20, 20, 0, 16, 16); w.track.lay(21, 20, 0, 16, 16);
  let r = planTerraform(w, { mode: 'raise', tiles: brushTiles(w.map, 20, 21, 3) });
  assert.equal(r.status, 'green', 'raising beside track by one level is fine');
  assert.ok(!r.corners.some(([i]) => i === 20 * w.map.vw + 20 || i === 21 * w.map.vw + 21), 'the track\'s corners stay');
  r = planTerraform(w, { mode: 'level', tiles: brushTiles(w.map, 20, 23, 3), level: 8 });
  assert.equal(r.why, 'earth-track', 'levelling far up next to track would undermine it');
  assert.deepEqual(r.at && r.at[1] <= 21, true, 'marked where the track is');
  w.map.flags[30 * S + 30] |= FLAG.built;
  assert.equal(planTerraform(w, { mode: 'level', tiles: brushTiles(w.map, 30, 32, 1), level: 7 }).why, 'earth-built');
  w.map.flags[10 * S + 30] |= FLAG.site;
  assert.equal(planTerraform(w, { mode: 'level', tiles: brushTiles(w.map, 30, 12, 1), level: 7 }).why, 'earth-site');
  w.stations = { blocks: (x, y) => x === 40 && y === 40 };
  assert.equal(planTerraform(w, { mode: 'level', tiles: brushTiles(w.map, 40, 42, 1), level: 7 }).why, 'earth-station');
  // a bridge or a tunnel holds its land too (layer 1)
  const v = flat(); v.track.addSpan({ kind: 'bridge', type: 'trestle', x: 10, y: 10, side: 2, h: 0, n: 3, z: 40, g: 0 });
  assert.ok(!planTerraform(v, { mode: 'raise', tiles: brushTiles(v.map, 11, 10, 1) }).corners.length);
});

test('water: raising fills it, lowering beside it digs it out', () => {
  const w = flat();
  lake(w.map, 20, 10, 25, 15, 3);
  // fill the middle of the lake: the tiles turn to land; corners shared with the rest of the water stay
  let r = w.builder.terraform({ mode: 'raise', tiles: brushTiles(w.map, 22, 12, 3) });
  assert.equal(r.status, 'green');
  assert.equal(r.filled, 9);
  assert.equal(r.cost.water, 9 * COSTS.water);
  const t = 12 * S + 22;
  assert.equal(w.map.flags[t] & FLAG.water, 0);
  assert.equal(w.map.ground[t], GROUND.earth);
  assert.equal(w.map.corner(22, 12), 4, 'the inner corners rise');
  assert.equal(w.map.corner(21, 11), 3, 'the shore stays at the water');
  // dig beside the lake: land at 4 comes down to the water at 3 and turns to water, spreading through the brush
  r = w.builder.terraform({ mode: 'lower', tiles: brushTiles(w.map, 27, 12, 3) });
  assert.equal(r.status, 'green');
  assert.equal(r.dug, 9);
  for (const x of [26, 27, 28]) { const u = 12 * S + x; assert.ok(w.map.flags[u] & FLAG.water && w.map.ground[u] === GROUND.water, `tile ${x} is water`); }
  assert.equal(maxStep(w.map), 1);
  // levelling below the water's level beside it digs too; above it fills
  const v = flat(); lake(v.map, 20, 10, 25, 15, 3);
  assert.equal(planTerraform(v, { mode: 'level', tiles: rectTiles(v.map, 26, 10, 27, 15), level: 2 }).dug, 12);
  assert.equal(planTerraform(v, { mode: 'level', tiles: rectTiles(v.map, 20, 10, 21, 15), level: 5 }).filled, 12);
  assert.equal(planTerraform(v, { mode: 'level', tiles: rectTiles(v.map, 20, 10, 21, 15), level: 3 }).why, 'terra-nothing', 'level with the water: nothing');
  // lowering land away from water makes no water
  assert.equal(planTerraform(v, { mode: 'lower', tiles: brushTiles(v.map, 5, 30, 3) }).dug, 0);
});

test('trees and rocks are cleared and paid for; build, undo, and the save keeps the edits', () => {
  const w = flat();
  w.map.flags[20 * S + 20] |= 2 << FLAG.treeShift;
  const h0 = fullHash(w);
  const r = w.builder.terraform({ mode: 'raise', tiles: brushTiles(w.map, 20, 20, 3) });
  assert.deepEqual(r.clear, [20 * S + 20]);
  assert.equal(r.cost.clear, COSTS.clear);
  assert.equal(w.map.flags[20 * S + 20] & FLAG.treeMask, 0);
  assert.equal(w.builder.spent, r.cost.total);
  const edits = w.map.exportEdits();
  assert.ok(edits.corners.length && edits.ground.length && edits.flags.length, 'corners, ground and flags are edits the save keeps');
  const m2 = new TileMap(S, S); m2.heights.fill(4); m2.flags[20 * S + 20] |= 2 << FLAG.treeShift;
  m2.applyEdits(edits);
  assert.deepEqual([...m2.heights], [...w.map.heights]);
  assert.equal(w.builder.undo(), 'build');
  assert.equal(fullHash(w), h0, 'undo gives the same world back');
  assert.equal(w.builder.spent, 0);
  // a red plan changes nothing
  w.track.lay(20, 20, 0, 16, 16);
  assert.equal(w.builder.terraform({ mode: 'level', tiles: brushTiles(w.map, 20, 22, 1), level: 9 }).status, 'red');
  assert.equal(w.builder.canUndo, false);
});
