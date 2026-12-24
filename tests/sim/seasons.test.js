// The colours of the year (PLAN §91): the land's ramps by half months, trees that turn, fall bare and bloom, leaves on the ground, chunks that join in
// every season, the calendar that begins in March, and grass growing back over moved earth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, stageOf, grassAt, greenAt, shapeAt, GRASS, LITTER_RAMP } from '../../render/season.js';
import { BANK } from '../../render/track.js';
import { shining } from '../../render/light.js';
import { renderChunk, RAMPS } from '../../render/terrain.js';
import { LOOKS, lookOf } from '../../models/scenery/looks.js';
import { plantAt, stateOf, stepOf, sheds } from '../../models/scenery/year.js';
import { drawPlant } from '../../render/foliage.js';
import { dateOf, TICKS_PER_DAY, TICKS_PER_MONTH, TICKS_PER_YEAR, START_YEAR } from '../../sim/clock.js';
import { TileMap, GROUND, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { regrow } from '../../sim/regrow.js';
import { T } from '../../ui/strings.js';
import { seamCheck } from './chunkcheck.js';

const all = [...Array(STAGES).keys()], rgb = c => [c & 255, c >> 8 & 255, c >> 16 & 255];

test('24 steps a year, summer as it always was, no jump between two of them', () => {
  assert.equal(stageOf(0), 0); assert.equal(stageOf(TICKS_PER_YEAR - 1), 23); assert.equal(stageOf(TICKS_PER_YEAR * 3 + TICKS_PER_MONTH), 2);
  assert.equal(grassAt(undefined), GRASS); assert.equal(grassAt(7), GRASS); assert.equal(greenAt(BANK, undefined), BANK); assert.equal(greenAt(BANK, 7), BANK); assert.equal(RAMPS[GROUND.grass], GRASS);
  for (const s of all) for (let i = 0; i < 6; i++) { const a = rgb(grassAt(s)[i]), b = rgb(grassAt((s + 1) % STAGES)[i]); assert.ok(a.every((v, k) => Math.abs(v - b[k]) < 26), `no jump at ${s}`); assert.ok(a[1] > a[0] - 6 && a[1] > a[2], `still grass at ${s}`); }
  for (const s of all) assert.ok(shapeAt(s) >= 0, `the trees have a shape at ${s}`); assert.equal(shapeAt(undefined), -1);
});

test('colours of a season never shine at night, and those of one ground are not those of another', () => {
  const lit = new Set(shining().map(c => (Array.isArray(c) ? c[0] : c) & 0xffffff));
  for (const s of all) for (const c of [...grassAt(s), ...greenAt(BANK, s), ...LITTER_RAMP]) assert.ok(!lit.has(c & 0xffffff));
  for (let id = 0; id < LOOKS.length; id++) for (const s of [3, 8, 14, 19]) for (const c of stateOf(id, s).ramp || []) assert.ok(!lit.has(c & 0xffffff), `look ${id} at ${s}`);
  for (const s of all) { const l = [...grassAt(s), ...greenAt(BANK, s), ...LITTER_RAMP].map(c => c & 0xffffff); assert.equal(new Set(l).size, l.length, `all apart at ${s}`); }
});

test('trees turn, fall bare and bloom; what is evergreen stays; a look has few sprites a year', () => {
  const oak = lookOf('oak', 0.1, 2), pine = lookOf('pine', 0.1, 2), apple = lookOf('apple', 0.1, 2);
  assert.equal(stateOf(oak, 8).leaves, 1); assert.equal(stateOf(oak, 20).leaves, 0); assert.notEqual(stateOf(oak, 15).ramp, stateOf(oak, 8).ramp); assert.equal(new Set(all.map(s => stepOf(pine, s))).size <= 3, true);
  assert.ok(all.some(s => stateOf(apple, s).bloom) && !stateOf(apple, 8).bloom && !stateOf(apple, 20).fruit);
  const pixels = s => drawPlant(plantAt(oak, s), 2, 0, oak).col.reduce((n, c) => n + (c ? 1 : 0), 0); assert.ok(pixels(20) < pixels(8) * 0.6 && pixels(20) > pixels(8) * 0.08, 'bare, but with its twigs');
  for (let id = 0; id < LOOKS.length; id++) { const n = new Set(all.map(s => stepOf(id, s))); assert.ok(n.size <= 20, `look ${id}: ${n.size}`); for (const s of n) assert.equal(stepOf(id, s), s); }
  assert.ok(sheds(oak) > 1); assert.equal(sheds(pine), 0); assert.ok(new Set(LOOKS.map((_, id) => all.find(s => stateOf(id, s).leaves < 0.95 && s > 9))).size > 4, 'a wood does not turn all at once');
});

test('chunks join in every season, leaves on the ground included', () => {
  const m = new TileMap(64, 64); m.heights.fill(4); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if ((x * 7 + y * 3) % 5 < 2) m.flags[y * 64 + x] |= 1 << FLAG.treeShift;
  const plain = m.chunkData.bind(m), area = m.areaData.bind(m); for (const s of [1, 8, 15, 19]) { m.chunkData = (x, y) => ({ ...plain(x, y), season: s }); m.areaData = (...a) => ({ ...area(...a), season: s }); assert.equal(seamCheck(m, 0, 0).diff, 0, `step ${s}`); }
  const has = (s, bare) => { const o = renderChunk({ ...plain(1, 1), season: s, bare }); return LITTER_RAMP.some(c => o.col.includes(c)); }; assert.ok(has(17) && has(17, true) && !has(8));
  const bare = renderChunk({ ...plain(1, 1), season: 2, bare: true }), green = new Set(GRASS); assert.ok(bare.col.some(c => green.has(c)), 'a bare image has the colours of summer: render/fineland.js knows them');
});

test('the calendar begins with March, and the year changes with January', () => {
  assert.equal(T.months[0], 'Mar'); assert.equal(T.months.length, 12);
  const at = m => { const d = dateOf(m * TICKS_PER_MONTH); return `${T.months[d.month]} ${d.year} ${d.season}`; };
  assert.equal(at(0), `Mar ${START_YEAR} spring`); assert.equal(at(9), `Dec ${START_YEAR} winter`); assert.equal(at(10), `Jan ${START_YEAR + 1} winter`); assert.equal(at(12), `Mar ${START_YEAR + 1} spring`);
});

const works = () => { const w = new World('grow', { size: 128 }), out = []; for (let y = 20; y < 108 && out.length < 60; y++) for (let x = 20; x < 108 && out.length < 60; x++) { const [lo, hi] = w.map.tileRange(x, y); if (w.map.groundAt(x, y) === GROUND.grass && hi - lo < 2 && !w.stations.stationAt(x, y)) { w.map.setGround(x, y, GROUND.earth); out.push([x, y]); } } return [w, out]; };
const bare = (w, l) => l.filter(([x, y]) => w.map.groundAt(x, y) === GROUND.earth).length;
test('grass grows back over moved earth in a season or two, not in winter, the same after loading', () => {
  const [w, l] = works(); w.tick = 9 * TICKS_PER_MONTH; for (let d = 0; d < 30; d++, w.tick += TICKS_PER_DAY) assert.equal(regrow(w), 0); assert.equal(bare(w, l), l.length, 'nothing in winter');
  w.tick = TICKS_PER_YEAR; for (let d = 0; d < 20; d++, w.tick += TICKS_PER_DAY) regrow(w); const half = bare(w, l); assert.ok(half < l.length && half > 0, `${half} of ${l.length} left after 20 days`);
  const w2 = World.fromSave(JSON.parse(JSON.stringify(w.toSave()))); assert.equal(bare(w2, l), half);
  for (let d = 0; d < 65; d++) { for (const q of [w, w2]) { regrow(q); q.tick += TICKS_PER_DAY; } assert.deepEqual(w.map.ground, w2.map.ground, `day ${d}`); }
  assert.ok(bare(w, l) <= l.length * 0.1, `${bare(w, l)} left`); assert.ok(w.map.exportEdits().ground.length <= bare(w, l) * 2 + 2, 'and the save forgets them');
});
