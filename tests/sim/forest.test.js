// Forests: the slider, where trees may stand, older settings, and how trees are drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { GEN_VERSION, PRESETS, normGen, defaultGen } from '../../sim/gen/params.js';
import { treesOf, TREE } from '../../sim/gen/forest.js';
import { FLAG, GROUND, TILE, LEVEL_Z, CHUNK } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { renderChunk } from '../../render/terrain.js';
import { treesIn, surface } from '../../render/trees.js';

const gen = forests => ({ ...defaultGen(), forests });
const share = m => {
  let land = 0, wooded = 0;
  for (let t = 0; t < m.flags.length; t++) if (m.ground[t] !== GROUND.water) { land++; if (treesOf(m.flags[t]).count) wooded++; }
  return wooded / land;
};

test('the Forests slider: none at 0, more with every step up', () => {
  const at = f => [0, 1, 2].reduce((s, i) => s + share(generate(256, 'fo' + i, gen(f))), 0) / 3;
  assert.equal(at(0), 0);
  const a = at(2), b = at(5), c = at(10);
  assert.ok(a > 0.03 && a < b && b < c, `wooded share ${a.toFixed(2)} < ${b.toFixed(2)} < ${c.toFixed(2)}`);
  assert.ok(b > 0.15 && b < 0.4, 'the default leaves most land open');
  assert.ok(c > 0.45, 'many forests at 10');
});

test('trees stand only on dry, gentle land; pines on rock', () => {
  for (const p of ['continent', 'alpine']) {
    const m = generate(256, 'rules', { v: GEN_VERSION, ...PRESETS[p] });
    let pines = 0, broad = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const t = y * m.w + x, { count, kind } = treesOf(m.flags[t]);
      if (!count) continue;
      const [lo, hi] = m.tileRange(x, y), g = m.ground[t];
      assert.ok(g === GROUND.grass || g === GROUND.rock, `tree on ground ${g} at ${x},${y}`);
      assert.ok(!(m.flags[t] & FLAG.water) && hi - lo < 2 && lo > 0, `tree on water, cliff or beach at ${x},${y}`);
      if (g === GROUND.rock) assert.equal(kind, TREE.pine);
      if (kind === TREE.pine) pines++; else broad++;
    }
    assert.ok(pines > 0 && broad > 0, `${p} has pines (${pines}) and broadleaf trees (${broad})`);
  }
});

test('settings from before the Forests slider get the middle value', () => {
  const { forests, ...old } = defaultGen();
  assert.equal(normGen(old).forests, 5);
  assert.throws(() => normGen({ ...defaultGen(), forests: 11 }), /forests/);
  const w = new World('trees', { size: 64, gen: { ...old, v: GEN_VERSION } });
  const save = JSON.parse(JSON.stringify(w.toSave()));
  delete save.game.gen.forests;
  const back = World.fromSave(save);
  assert.equal(back.gen.forests, 5);
  assert.equal(back.oldGenerator, false, 'the land is the same, so no warning');
});

test('trees stand on the drawn surface inside their tile, and are drawn with their shadows', () => {
  const m = generate(128, 'draw', { v: GEN_VERSION, ...PRESETS.alpine });
  let tested = 0;
  for (let cy = 0; cy < 8 && tested < 3; cy++) for (let cx = 0; cx < 8 && tested < 3; cx++) {
    const d = m.chunkData(cx, cy), own = treesIn(d, 0);
    if (own.length < 20) continue;
    tested++;
    for (const t of own) {
      const tx = cx * CHUNK + t.i, ty = cy * CHUNK + t.j, fx = t.X / TILE - tx, fy = t.Y / TILE - ty;
      assert.ok(fx > 0.1 && fx < 0.9 && fy > 0.1 && fy < 0.9, 'inside the tile, away from its edges');
      const [n, e, s, w] = m.tileCorners(tx, ty);
      assert.ok(Math.abs(t.Z - surface(n, e, s, w, fx, fy) * LEVEL_Z) < 1e-6, "on the surface");
      assert.ok(t.Z / LEVEL_Z >= Math.min(n, e, s, w) - 1e-9 && t.Z / LEVEL_Z <= Math.max(n, e, s, w) + 1e-9);
    }
    // the same chunk without trees: trees cover land pixels and darken the ground beside them
    const bare = { ...d, mf: d.mf.map(f => f & ~(FLAG.treeMask | FLAG.kindMask)) };
    const a = renderChunk(d), b = renderChunk(bare);
    let raised = 0, darker = 0;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const ka = y * a.w + x, gx = a.x + x - b.x, gy = a.y + y - b.y;   // same global pixel in b
      const db = gx >= 0 && gy >= 0 && gx < b.w && gy < b.h ? b.dep[gy * b.w + gx] : -Infinity;
      if (a.dep[ka] > db + 0.5) raised++;
      else if (a.dep[ka] === db && a.col[ka] !== b.col[gy * b.w + gx]) darker++;
    }
    assert.ok(raised > own.length * 30, `tree pixels drawn (${raised} for ${own.length} trees)`);
    assert.ok(darker > own.length * 5, `ground shaded by trees (${darker} px)`);
  }
  assert.equal(tested, 3, 'found wooded chunks to test');
});
