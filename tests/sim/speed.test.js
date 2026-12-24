// The quicker ways of M2a (PLAN §98) give what the plain ways gave: the order of work on a field, a farm worked out in small pieces, the
// buildings a chunk worker makes ahead, the smaller sizes of a chunk one after another; and the shadow of a hill on a farm's tracks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { TILE } from '../../sim/map.js';
import { renderChunk, downsample } from '../../render/terrain.js';
import { objectLook, looksOf, thingsOf } from '../../render/objects.js';
import { sweep, JOBS } from '../../render/farms/plan.js';
import { Farms, orderOf } from '../../render/farms/index.js';
import { Patch } from '../../render/farms/patch.js';

const map = generate(256, '7');

test('fields: every cell has its turn, in the order of the way, and those of one moment by their place', () => {
  for (const [l, w] of [[80, 64], [64, 64], [32, 48]]) for (const j of JOBS) {
    const s = sweep(l, w, j.wide), o = orderOf(s); assert.ok(s.when.every(v => v >= 0), 'no corner is left out');
    assert.deepEqual([...o], [...s.when.keys()].sort((a, b) => s.when[a] - s.when[b] || a - b));
  }
});

test('a farm is worked out in pieces, many of them, and nothing of it shows before it is whole', () => {
  const F = new Farms(map), f = F.start(map.sites.farms[2]); let n = 0; while (f.work) { assert.equal(f.plan, null); F.more(f); n++; }
  assert.ok(n > 60 && f.plan && f.lanes.length && f.fields.every(q => q.patch.hi >= q.patch.lo && q.patch.z.some(Boolean)), `${n} pieces`);
});

test('the workers make the buildings of the map ahead, the most common first, each once', () => {
  const all = looksOf(map), names = new Set(all.map(k => k.join('/'))), n = new Map(); assert.equal(names.size, all.length); assert.ok(looksOf(map, 5).length === 5);
  for (const o of map.objects) for (const t of thingsOf(o, () => 0)) { const k = [t.kind, t.v, t.rot, t.dress].join('/'); n.set(k, (n.get(k) || 0) + 1); assert.ok(all.length === 150 || names.has(k), k); }
  for (let i = 1; i < all.length; i++) assert.ok(n.get(all[i - 1].join('/')) >= n.get(all[i].join('/')));
  assert.ok(objectLook(...all[0]).spr.w > 0);
});

test('a chunk drawn only for its smaller sizes holds until the next one is drawn, and its copies longer', () => {
  const a = map.chunkData(3, 3), b = map.chunkData(8, 5), one = [1, 2].map(l => downsample(renderChunk(a, [1, 2]), l)), full = renderChunk(a), was = one.map(i => i.col.slice());
  renderChunk(b, [1, 2]); one.forEach((im, i) => { assert.deepEqual(im.col, was[i]); assert.deepEqual(im.col, downsample(full, i + 1).col); assert.deepEqual(im.dep, downsample(full, i + 1).dep); });
});

test("a hill's shadow falls on a farm's track, and goes with the hill", () => {
  const m = generate(128, '7'), at = [60, 60]; for (let y = 30; y <= 90; y++) for (let x = 30; x <= 90; x++) m.setCorner(x, y, 4);
  const p = new Patch(m, ...at, 1, 1), dark = () => { p.shadeBy(m); return p.dark ? p.dark.filter(Boolean).length / p.dark.length : 0; }; assert.equal(dark(), 0);
  const ridge = h => { for (let y = 50; y <= 75; y++) for (let x = 52; x <= 57; x++) m.setCorner(x, y, h); }; ridge(14); assert.equal(dark(), 1, 'the sun comes from the west');
  ridge(4); assert.equal(dark(), 0); assert.equal(p.z.length, (TILE * 2) ** 2);
});
