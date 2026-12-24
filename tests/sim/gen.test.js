// The world generator: determinism, settings, what each slider does, water rules, saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { PRESETS, OLDEST, GEN_VERSION, SLIDERS, normGen, presetOf, defaultGen } from '../../sim/gen/params.js';
import { FLAG, GROUND, MAX_LEVEL } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { readSave } from '../../sim/save.js';
import { stats } from './genstats.js';

const with_ = (k, v) => ({ ...defaultGen(), [k]: v });
const sum = (k, gen, n = 4) => { let t = 0; for (let i = 0; i < n; i++) t += stats(generate(256, 'sl' + i, gen))[k]; return t; };

test('same seed and settings give the same map; others differ', () => {
  const a = generate(128, 'same'), b = generate(128, 'same');
  assert.equal(a.hash(), b.hash());
  assert.notEqual(a.hash(), generate(128, 'other').hash());
  assert.notEqual(a.hash(), generate(128, 'same', with_('hills', 9)).hash());
});

test('settings are checked; presets are recognised', () => {
  assert.deepEqual(normGen(defaultGen()), defaultGen());
  assert.throws(() => normGen({ ...defaultGen(), shape: 'moon' }), /shape/);
  assert.throws(() => normGen({ ...defaultGen(), water: 11 }), /water/);
  assert.throws(() => normGen({ ...defaultGen(), rivers: 2.5 }), /rivers/);
  assert.throws(() => normGen(null), /missing/);
  for (const [name, p] of Object.entries(PRESETS)) assert.equal(presetOf({ v: GEN_VERSION, ...p }), name);
  assert.equal(presetOf(with_('hills', 0)), null);
  assert.ok(SLIDERS.every(k => k in defaultGen()));
});

test('sliders: rivers, lakes, water, mountains, hills, canyons', () => {
  assert.equal(sum('rivers', with_('rivers', 0), 2), 0, 'no rivers at 0');
  assert.ok(sum('rivers', with_('rivers', 10)) > sum('rivers', with_('rivers', 2)) * 1.5, 'more rivers');
  assert.equal(sum('lakes', with_('lakes', 0), 2), 0, 'no lakes at 0');
  assert.ok(sum('lakes', with_('lakes', 10)) > sum('lakes', with_('lakes', 2)), 'more lakes');
  assert.ok(sum('land', with_('water', 0)) > sum('land', with_('water', 10)) + 0.4, 'more water, less land');
  assert.ok(sum('maxH', with_('mountains', 10)) > sum('maxH', with_('mountains', 0)) + 12, 'higher mountains');
  assert.ok(sum('rough', with_('hills', 10)) > sum('rough', with_('hills', 0)) * 1.12, 'rougher hills');
  assert.ok(sum('steepNearRiver', with_('canyons', 10)) > sum('steepNearRiver', with_('canyons', 0)) * 1.5, 'steeper river banks');
});

test('water rules: sea at level 0, flat lakes, flags match ground, levels in range', () => {
  for (const p of ['continent', 'lakes', 'alpine']) {
    const m = generate(256, 'rules', { v: GEN_VERSION, ...PRESETS[p] });
    let lakes = 0, rivers = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const t = y * m.w + x, f = m.flags[t], [lo, hi] = m.tileRange(x, y);
      assert.equal(!!(f & FLAG.water), m.ground[t] === GROUND.water, `water flag matches ground at ${x},${y}`);
      assert.ok(hi <= MAX_LEVEL);
      if (f & FLAG.lake) { lakes++; assert.equal(lo, hi, `lake tile ${x},${y} is flat`); assert.ok(lo > 0); }
      if (f & FLAG.river) rivers++;
      if ((f & FLAG.water) && !(f & (FLAG.lake | FLAG.river))) assert.equal(hi, 0, `sea tile ${x},${y} at level 0`);
    }
    assert.ok(rivers > 0, `${p} has rivers`);
    if (p !== 'continent') assert.ok(lakes > 0, `${p} has lakes`);
  }
});

test('2048² is made well within the limit', () => {
  const t0 = performance.now();
  generate(2048, 'big');
  const s = (performance.now() - t0) / 1000;
  assert.ok(s < 10, `took ${s.toFixed(1)} s`);
});

test('saves carry the settings; old saves load on today\'s land with a warning', () => {
  const gen = { v: GEN_VERSION, ...PRESETS.alpine };
  const w = new World('saved', { size: 64, gen });
  w.map.setCorner(5, 5, 20);
  const back = World.fromSave(JSON.parse(JSON.stringify(w.toSave())));
  assert.equal(back.hash(), w.hash());
  assert.deepEqual(back.gen, gen);
  assert.equal(back.oldGenerator, false);
  assert.deepEqual(World.mapNeeds(w.toSave()), { seed: 'saved', size: 64, gen });

  // an A4 save (v2) had no settings: generator v1
  const v2 = { format: 'stoomlijn-save', v: 2, game: { seed: 'old', size: 64, tick: 5, rng: w.rng.save(), edits: { corners: [], ground: [] } }, meta: {} };
  assert.equal(readSave(JSON.parse(JSON.stringify(v2))).game.gen.v, 1);
  const old = World.fromSave(v2);
  assert.equal(old.oldGenerator, true);
  assert.equal(old.toSave().game.gen.v, OLDEST, 'saved again, it records the generator whose land it lies on');
  assert.throws(() => World.fromSave({ ...w.toSave(), game: { ...w.toSave().game, gen: { v: 2, shape: 'x' } } }), /shape/);
});

test('shallow lake basins hold water; a world begun before that keeps its land, saved and loaded', () => {
  let now = 0, then = 0;
  for (const [seed, size] of [['1', 512], ['7', 256]]) {
    const a = generate(size, seed), b = generate(size, seed, { ...defaultGen(), v: 3 }); now += a.genInfo.lakes; then += b.genInfo.lakes;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (a.flagsAt(x, y) & FLAG.lake) {
      const [lo, hi] = a.tileRange(x, y); assert.equal(lo, hi, `the lake at ${x},${y} is level`); assert.ok(lo > 0);
      for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (a.inside(x + i, y + j)) assert.ok(a.tileRange(x + i, y + j)[1] <= lo + 4, `no cliff at ${x},${y}`);
    }
  }
  assert.ok(now > then, `${now} lakes, was ${then}`);
  const w = new World('7', { size: 256, gen: { ...defaultGen(), v: 3 } }), back = World.fromSave(JSON.parse(JSON.stringify(w.toSave())));
  assert.equal(back.gen.v, 3); assert.equal(back.oldGenerator, false); assert.equal(back.hash(), w.hash()); assert.deepEqual(back.map.heights, w.map.heights); assert.notDeepEqual(back.map.heights, new World('7', { size: 256 }).map.heights);
});
