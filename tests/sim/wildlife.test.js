// Wildlife and village life (PLAN §95): who lives where, ducks on the ice, cows and hens in, birds, people in the lanes, chimney smoke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { World } = await import('../../sim/world.js');
const { FLAG, GROUND, TILE } = await import('../../sim/map.js');
const { LIFE } = await import('../../models/life/index.js');
const { ANIMAL_ART } = await import('../../models/scenery/animals.js');
const { makeSprite } = await import('../../render/finemake.js');
const { Animals, animalAt, herds, isOut, toSprite } = await import('../../render/animals.js');
const { flockOf, birdAt, airy } = await import('../../render/birds.js');
const { generate } = await import('../../sim/gen/index.js');
const { lanesOf, wayOf, along, busy, villagerSprites } = await import('../../render/villagers.js');
const { potOf, lit } = await import('../../render/hearths.js');
const { smaller } = await import('../../render/lod.js');
const { BUILDINGS, DRESSES } = await import('../../models/sites/index.js');

const world = new World('wild', { size: 256 }), map = world.map, list = herds(map), DRY = { rain: 0, snow: 0, fog: 0 };

test('a whole map has every kind, deer on open grass away from villages, hens beside a barn', () => {
  assert.deepEqual([...new Set(list.map(a => a.kind))].sort(), ['cow', 'deer', 'duck', 'hen', 'rabbit', 'sheep']);
  for (const a of list) {
    const [x0, y0, x1, y1] = a.zone.map(v => Math.floor(v / TILE));
    if (a.kind === 'deer') { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) assert.ok(!(map.flagsAt(x, y) & (FLAG.water | FLAG.built | FLAG.treeMask))); assert.ok(map.sites.villages.every(v => Math.hypot(v.cx - x0, v.cy - y0) >= 22)); }
    if (a.kind === 'hen') assert.ok(!(map.flagsAt(x0, y0) & (FLAG.water | FLAG.built)) && map.objectsIn(x0 - 1, y0 - 1, x0 + 1, y0 + 1).some(o => o.kind === 'barn'), `hens at ${x0},${y0}`);
  }
  assert.equal(list.filter(a => a.kind === 'deer' && a.first).length, new Set(list.filter(a => a.kind === 'deer').map(a => a.zone)).size, 'one stag a herd');
});

test('every pose an animal takes has a sprite at each size, in its zone, with ice or without', () => {
  const seen = new Set();
  for (const a of [...list.filter((a, i) => i % 2 === 0 || ['deer', 'duck', 'hen'].includes(a.kind)), ...herds(generate(256, '7')).filter(a => a.kind === 'cow')]) for (const ice of [0, 0.45, 1]) for (let t = 0; t < 90; t += 0.37) {
    const p = animalAt(a, t, ice), [x0, y0, x1, y1] = a.zone; assert.ok(LIFE[p.name] && p.spr, `${p.name}`); assert.ok(p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1); seen.add(p.name);
  }
  for (const n of ['cow0.lie', 'cow1.graze', 'stag.stand', 'doe.graze', 'hen0.peck', 'hen1.walk0', 'duck.walk1', 'duck.dip', 'duck.stand']) assert.ok(seen.has(n), n);
});

test('ducks swim in water, keep to the open middle as it freezes, and walk on the ice', () => {
  for (const a of list.filter(a => a.kind === 'duck')) for (let t = 0; t < 60; t += 0.7) {
    assert.match(animalAt(a, t, 0).name, /swim|dip/); assert.match(animalAt(a, t, 1).name, /stand|walk/);
    const p = animalAt(a, t, 0.45), [x0, y0, x1, y1] = a.zone; assert.ok(Math.abs(p.X - (x0 + x1) / 2) <= (x1 - x0) * 0.2 + 1e-6 && Math.abs(p.Y - (y0 + y1) / 2) <= (y1 - y0) * 0.2 + 1e-6);
  }
});

test('cows are in while snow lies, hens by night, and deer leave ground with a railway on it', () => {
  assert.ok(isOut('cow', 8, 12) && !isOut('cow', 21, 12) && isOut('sheep', 21, 12)); assert.ok(isOut('hen', 8, null) && !isOut('hen', 8, 23));
  const w = new World('wild', { size: 256 }), an = new Animals(w.map), deer = herds(w.map).find(a => a.kind === 'deer'); assert.ok(an.there(deer));
  const x = Math.floor(deer.zone[0] / TILE) + 2, y = Math.floor(deer.zone[1] / TILE) + 2, bits = w.track.bitsAt.bind(w.track); w.track.bitsAt = (a, b) => (a === x && b === y ? 1 : bits(a, b));
  an.gone.clear(); assert.ok(!an.there(deer));
});

test('the deer of the land in view are found there, and only there', () => {
  const an = new Animals(map), all = list.filter(a => a.kind === 'deer'); assert.ok(!an.list.some(a => a.kind === 'deer'));
  for (const d of all) { const X = (d.zone[0] + d.zone[2]) / 2, Y = (d.zone[1] + d.zone[3]) / 2, Z = map.corner(Math.floor(X / TILE), Math.floor(Y / TILE)) * 8; for (const [a, b] of [[10, 10], [390, 290], [200, 150]]) assert.ok([...an.around(X - Y - a, (X + Y) / 2 - Z - b, 400, 300)].some(q => q.id === d.id), `herd ${d.id}`); }
  assert.ok(an.wild.size < 49); an.wild.clear(); assert.ok([...an.around(0, 0, 400, 300)].length < list.length); assert.ok(an.wild.size <= 9);
});

test('the detailed animals are as large as their pixel art', () => {
  const size = s => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < s.dep.length; k++) if (s.dep[k] > -Infinity) { const x = k % s.w, y = Math.floor(k / s.w); a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); d = Math.max(d, y + 1); } return [c - a, d - b]; };
  for (const [kind, pose] of [['cow0', 'stand'], ['cow1', 'graze'], ['stag', 'stand'], ['doe', 'stand'], ['hen0', 'stand'], ['duck', 'stand']]) {
    const [w, h] = size(toSprite(ANIMAL_ART[kind][pose], ANIMAL_ART[kind].pal, false)), four = size(makeSprite(`${kind}.${pose}`, 7, 4).spr).map(v => v / 4); assert.ok(Math.abs(four[0] - w) <= 3 && Math.abs(four[1] - h) <= 4, `${kind}.${pose}: ${four} and ${[w, h]}`);
    if (kind !== 'hen0') { const s = size(smaller(toSprite(ANIMAL_ART[kind][pose], ANIMAL_ART[kind].pal, false), 2)); assert.ok(Math.abs(s[0] - w / 2) <= 1.5, `${kind} at 1/2`); }
  }
});

test('birds: some of each through the year, near their cell, none by night or in fog', () => {
  const cells = Array.from({ length: 49 }, (_, i) => [i % 7, Math.floor(i / 7)]), kinds = stage => new Set(cells.map(([x, y]) => flockOf(map, x, y, stage)?.kind)); assert.ok(kinds(8).has('rook') && !kinds(8).has('goose') && kinds(15).has('goose'));
  for (const [x, y] of cells) { const f = flockOf(map, x, y); if (f) for (let i = 0; i < f.n; i++) for (let t = 0; t < 200; t += 9) { const b = birdAt(f, i, t), n = birdAt(f, i, t + 0.05); assert.ok(Math.hypot(b.X - f.X, b.Y - f.Y) < 36 * TILE); assert.ok(Math.hypot(n.X - b.X, n.Y - b.Y) < 4, 'no jumps'); } }
  assert.equal(airy(null, DRY), 1); assert.equal(airy(23, DRY), 0); assert.equal(airy(12, { ...DRY, fog: 0.6 }), 0); assert.equal(airy(12, { ...DRY, rain: 1 }), 0);
});

test('people walk only in the lanes, without jumps, there and back, and none walks on track', () => {
  let ways = 0;
  for (const v of map.sites.villages) {
    const l = lanesOf(world, v); for (const t of l.tiles) assert.ok([GROUND.lane, GROUND.street].includes(map.ground[t]) && !world.track.bitsAt(t % map.w, Math.floor(t / map.w)));
    for (let i = 0; i < 6; i++) {
      const way = wayOf(l, map.w, i, 3); assert.deepEqual(wayOf(l, map.w, i, 3), way); if (way.length < 2) continue; ways++; let last = null;
      for (let s = 0; s < 2 * (way.length - 1) * TILE; s += 0.5) { const p = along(way, map.w, s); assert.ok(l.tiles.has(Math.floor(p.Y / TILE) * map.w + Math.floor(p.X / TILE)), 'in the lane'); if (last && Math.abs(s - (way.length - 1) * TILE) > 1) assert.ok(Math.hypot(p.X - last.X, p.Y - last.Y) < 2.5, `a jump of ${Math.hypot(p.X - last.X, p.Y - last.Y)} at ${s}`); last = p; }
      assert.equal(along(way, map.w, 2 * (way.length - 1) * TILE), null);
    }
  }
  assert.ok(ways > 10);
});

test('many are about by day, none by night; the same moment gives the same people; the world does not change', () => {
  const day = n => { for (let t = 0; t < 40000; t += 50) if (busy(world.seed, t) >= n) return t; return -1; }, noon = day(0.99); let night = 0; while (busy(world.seed, night) > 0) night += 50;
  const at = t => { const out = []; villagerSprites(world, () => true, t, (p, X, Y, Z) => out.push([p.k, X, Y, Z])); return out; }, before = world.hash();
  assert.ok(noon >= 0 && at(noon + 700).length > map.sites.villages.length, 'some in each village'); assert.deepEqual(at(noon + 700), at(noon + 700)); assert.equal(at(night + 700).length <= at(noon + 700).length, true); assert.equal(world.hash(), before);
});

test('smoke leaves houses at a chimney pot; more fires in winter and at meals', () => {
  for (const kind of ['cottage', 'house', 'inn', 'terrace', 'farmhouse']) for (let d = 0; d < DRESSES; d++) { const p = potOf(kind, 0, d); assert.ok(p && p[2] > 12, `${kind}: ${p}`); const top = Math.max(...BUILDINGS[kind](0, 1, d).map(q => q.b[5])); assert.ok(p[2] <= top + 1e-6 && p[2] > top - 12, `${kind}: ${p[2]} under ${top}`); }
  assert.ok(lit(12, 21) > lit(12, 8) && lit(18, 8) > lit(12, 8) && lit(2, 8) < lit(12, 8));
});
