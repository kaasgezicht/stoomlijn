// Double-density sprites (PLAN §59): the same outline at two pixels a world unit, and frames of that density.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { build, render, FINE, VOXEL } = await import('../../render/voxel.js');
const { PALETTE } = await import('../../models/palette.js');
const { MODELS } = await import('../../models/index.js');
const { Frame, doubled } = await import('../../render/frame.js');

test('a fine sprite stands where the plain one does, with far more pixels', () => {
  const fine = Object.entries(MODELS).filter(([, m]) => m.fine); assert.ok(fine.some(([k]) => k === 'loco.express'));
  for (const [name, m] of fine) for (const th of [0, 3 * Math.PI / 4]) {
    const a = render(build(m.recipe(0.25), PALETTE), th, PALETTE), b = render(build(m.fine(0.25), PALETTE, VOXEL / FINE.S), th, PALETTE, FINE), n = s => s.dep.reduce((q, d) => q + (d > -Infinity), 0);
    for (const [p, q] of [[a.ox, b.ox], [a.oy, b.oy], [a.ox + a.w, b.ox + b.w], [a.oy + a.h, b.oy + b.h]]) assert.ok(Math.abs(p - q / 2) <= 2, `${name} ${th}: ${p} ${q / 2}`);
    assert.ok(n(b) > 3 * n(a), `${name}: ${n(a)} ${n(b)}`);
  }
});

test('a frame doubled shows every pixel four times, and hides fine sprites behind what is nearer', () => {
  const s = { w: 1, h: 1, ox: -1, oy: 2, col: Uint32Array.of(0xff112233), dep: Float32Array.of(3) }, d = doubled(s);
  assert.deepEqual([d.w, d.h, d.ox, d.oy, [...d.dep]], [2, 2, -2, 4, [3, 3, 3, 3]]); assert.equal(doubled(s), d);
  const f = new Frame(2, 2), g = new Frame(4, 4); f.clear(0xff000000, 0); f.FB[3] = 0xffffffff; f.FD[3] = 10; g.enlarge(f, 2);
  assert.deepEqual([...g.FB].map(c => +(c === 0xffffffff)), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1]);
  g.comp({ w: 1, h: 1, ox: 0, oy: 0, col: Uint32Array.of(0xff0000ff), dep: Float32Array.of(5) }, 2, 2); assert.equal(g.FB[10], 0xffffffff);
  g.comp({ w: 1, h: 1, ox: 0, oy: 0, col: Uint32Array.of(0xff0000ff), dep: Float32Array.of(5) }, 1, 1); assert.equal(g.FB[5], 0xff0000ff);
});
