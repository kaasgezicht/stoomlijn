// Terrain chunks: seamless joins, full coverage, determinism, map API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, CHUNK } from '../../sim/map.js';
import { testMap } from '../../sim/gen/testmap.js';
import { renderChunk, downsample } from '../../render/terrain.js';
import { generate } from '../../sim/gen/index.js';
import { PRESETS, GEN_VERSION } from '../../sim/gen/params.js';

/** Composite images into one big buffer with depth test. */
function compose(imgs) {
  const x0 = Math.min(...imgs.map(i => i.x)), y0 = Math.min(...imgs.map(i => i.y));
  const x1 = Math.max(...imgs.map(i => i.x + i.w)), y1 = Math.max(...imgs.map(i => i.y + i.h));
  const W = x1 - x0, H = y1 - y0, col = new Uint32Array(W * H), dep = new Float32Array(W * H).fill(-Infinity), wat = new Uint8Array(W * H);
  for (const im of imgs) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const k = y * im.w + x, q = (im.y + y - y0) * W + im.x + x - x0;
    if (im.dep[k] > dep[q]) { dep[q] = im.dep[k]; col[q] = im.col[k]; wat[q] = im.wat[k]; }
  }
  return { x: x0, y: y0, w: W, h: H, col, dep, wat };
}

/** Seams: chunks drawn separately equal one big area drawn at once, colours and water codes. */
function seamCheck(m, cx0, cy0) {
  const parts = compose([0, 1].flatMap(j => [0, 1].map(i => renderChunk(m.chunkData(cx0 + i, cy0 + j)))));
  const whole = renderChunk(m.areaData(cx0 * CHUNK, cy0 * CHUNK, CHUNK * 2));
  let diff = 0, cmp = 0, water = 0;
  for (let y = 0; y < whole.h; y++) for (let x = 0; x < whole.w; x++) {
    const k = y * whole.w + x, X = whole.x + x - parts.x, Y = whole.y + y - parts.y;
    if (X < 0 || Y < 0 || X >= parts.w || Y >= parts.h) { if (whole.dep[k] !== -Infinity) diff++; continue; }
    const q = Y * parts.w + X;
    if (whole.dep[k] === -Infinity && parts.dep[q] === -Infinity) continue;
    cmp++; if (whole.col[k] !== parts.col[q] || whole.wat[k] !== parts.wat[q]) diff++;
    if (whole.wat[k]) water++;
  }
  return { diff, cmp, water };
}

test('four chunks drawn separately equal one big chunk, pixel for pixel (test map)', () => {
  const r = seamCheck(testMap(32, 'seams'), 0, 0);
  assert.equal(r.diff, 0, `${r.diff} of ${r.cmp} pixels differ`);
});

test('seams hold with shadows, rock layers and water (generated mountains and rivers)', () => {
  const m = generate(128, 'seams', { v: GEN_VERSION, ...PRESETS.alpine });
  let water = 0;
  for (const [cx, cy] of [[1, 1], [3, 2], [5, 5], [2, 5]]) {
    const r = seamCheck(m, cx, cy);
    assert.equal(r.diff, 0, `chunks ${cx},${cy}: ${r.diff} of ${r.cmp} pixels differ`);
    water += r.water;
  }
  assert.ok(water > 0, 'the areas include water');
});

test('no holes: every pixel inside the map diamond is covered on flat land', () => {
  const m = new TileMap(32, 32);
  for (let i = 0; i < m.heights.length; i++) m.heights[i] = 3;
  const img = compose([0, 1].flatMap(cy => [0, 1].map(cx => renderChunk(m.chunkData(cx, cy)))));
  // walk a horizontal line through the middle of the diamond
  const sy = 32 * 16 / 2 - 3 * 8 + 0.5, y = Math.floor(sy) - img.y;
  let holes = 0;
  for (let sx = -32 * 16 + 4; sx < 32 * 16 - 4; sx++) if (img.dep[y * img.w + sx - img.x] === -Infinity) holes++;
  assert.equal(holes, 0);
});

test('rendering is deterministic', () => {
  const m = testMap(32, 'det');
  const a = renderChunk(m.chunkData(1, 0)), b = renderChunk(m.chunkData(1, 0));
  assert.deepEqual(a.col, b.col);
});

test('downsampled images keep the nearest pixel and align', () => {
  const img = renderChunk(testMap(16, 'ds').chunkData(0, 0));
  for (const L of [1, 2]) {
    const d = downsample(img, L);
    assert.equal(d.w * (1 << L), img.w);
    assert.equal(d.x * (1 << L), img.x);
    assert.ok(d.col.some(c => c !== 0));
  }
});

test('test map: same seed same terrain, with lowland and mountains', () => {
  const a = testMap(128, 'tm'), b = testMap(128, 'tm');
  assert.equal(a.hash(), b.hash());
  assert.notEqual(a.hash(), testMap(128, 'other').hash());
  const levels = new Set(a.heights);
  assert.ok(Math.min(...levels) <= 2 && Math.max(...levels) >= 12, `levels ${Math.min(...levels)}..${Math.max(...levels)}`);
});

test('map changes report the chunks to redraw', () => {
  const m = new TileMap(64, 64), got = [];
  m.onChange((...r) => got.push(r));
  m.setCorner(16, 16, 5);          // a corner on a chunk border touches 4 chunks
  assert.deepEqual(got, [[0, 0, 1, 1]]);
  assert.equal(m.corner(16, 16), 5);
  assert.deepEqual(m.tileCorners(15, 15), [0, 0, 5, 0]);
});

test('row spans cover every drawn pixel, at every image size', () => {
  const m = generate(128, 'rows', { v: GEN_VERSION, ...PRESETS.alpine });
  for (const [cx, cy] of [[0, 0], [3, 2], [7, 7], [5, 1]]) {
    const full = renderChunk(m.chunkData(cx, cy));
    for (const img of [full, downsample(full, 1), downsample(full, 2)]) {
      let inside = 0;
      for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
        if (img.dep[y * img.w + x] === -Infinity) continue;
        assert.ok(x >= img.rows[2 * y] && x < img.rows[2 * y + 1], `pixel ${x},${y} of chunk ${cx},${cy} outside its row span`);
        inside++;
      }
      assert.ok(inside > 0);
    }
  }
});
