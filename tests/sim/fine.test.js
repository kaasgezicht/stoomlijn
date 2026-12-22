// Double-density sprites (PLAN §59): the same outline at two pixels a world unit, and frames of that density.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { build, render } = await import('../../render/voxel.js');
const { PALETTE } = await import('../../models/palette.js');
const { MODELS } = await import('../../models/index.js');
const { DETAILED } = await import('../../models/detailed.js');
const { makeSprite, darkOf } = await import('../../render/finemake.js');
const { drawLive } = await import('../../render/live.js');
const { unpack } = await import('../../render/atlas.js');
const { letters, textWidth } = await import('../../models/locos/plates.js');
const { Frame, doubled } = await import('../../render/frame.js');

/** Body and gear of a detailed model together, S pixels a unit: its bounds round the origin and its number of pixels. */
function whole(name, th, S) {
  const m = makeSprite(name, Math.round(th / 2 / Math.PI * 64), S, 64), W = 90 * S, H = 80 * S, f = new Frame(W, H), x = W / 2, y = H * 0.7; f.clear(0);
  f.comp(m.spr, x, y, 0); drawLive(f, DETAILED[name].gear(3), m.th, x, y, 0, S, PALETTE, darkOf(m.shade));
  let x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0; for (let k = 0; k < W * H; k++) if (f.FB[k] >>> 24) { const i = k % W, j = (k / W) | 0; n++; x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j); y1 = Math.max(y1, j + 1); }
  return { at: [x0 - x, y0 - y, x1 - x, y1 - y].map(v => v / S), n, m };
}

test('a detailed model stands where the plain one does, at 2x and 4x, with far more pixels', () => {
  for (const name of Object.keys(DETAILED)) for (const th of [0, 3 * Math.PI / 4]) {
    const a = render(build(MODELS[name].recipe(0.25), PALETTE), th, PALETTE), b0 = [1e9, 1e9, -1e9, -1e9]; let n = 0;
    a.dep.forEach((d, k) => { if (d === -Infinity) return; const x = a.ox + k % a.w, y = a.oy + Math.floor(k / a.w); n++; b0[0] = Math.min(b0[0], x); b0[1] = Math.min(b0[1], y); b0[2] = Math.max(b0[2], x + 1); b0[3] = Math.max(b0[3], y + 1); }); const plain = b0;
    for (const S of [2, 4]) { const b = whole(name, th, S); plain.forEach((v, i) => assert.ok(Math.abs(v - b.at[i]) <= 2.5, `${name} ${th} at ${S}: ${plain} ${b.at}`)); assert.ok(b.n > 0.75 * S * S * n, `${name}: ${n} ${b.n}`); }
  }
});

test('the baked 2x sprites carry how the body darkens the gear', () => {
  const meta = JSON.parse(readFileSync(new URL('../../atlas/fine.json', import.meta.url)));
  assert.deepEqual(meta.fine.sort(), Object.keys(DETAILED).sort());
  for (const name of meta.fine) { const md = meta.models[name], m = makeSprite(name, 5, 2, 64); assert.equal(md.frames.length, 64); assert.deepEqual([...unpack(md.on[5], md.shade.nx * md.shade.nz * 2)], [...m.shade.on]); assert.equal(md.shade.x0, m.shade.x0); }
});

test('the 01: its number can be read, its lamps, windows and fire shine at night, two men in the cab', () => {
  const ink = letters('01 118'), rows = [4, 3, 2, 1, 0].map(r => Array.from({ length: textWidth('01 118') / 0.25 }, (_, i) => (ink(i / 4 + 0.1, r / 4 + 0.1) ? '#' : '.')).join(''));
  assert.deepEqual(rows, ['###..#....#..#.###', '#.#.##...##.##.#.#', '#.#..#....#..#.###', '#.#..#....#..#.#.#', '###..#....#..#.###']);
  const uses = (th, m) => { const s = makeSprite('loco.express', Math.round(th * 128), 4).spr, set = new Set(PALETTE.MAT[PALETTE.MI[m]].r); return s.col.reduce((n, c) => n + set.has(c), 0); };
  assert.ok(uses(0, 'lamp') > 30, 'lamps'); assert.ok(uses(0, 'glass') > 20, 'windows'); assert.ok(uses(5 / 8, 'fire') > 20, 'the fire, from behind'); assert.ok(uses(3 / 8, 'skin') > 8 && uses(7 / 8, 'skin') > 8, 'someone at either window'); assert.ok(uses(0, 'sigyellow') > 60, 'its number');
});

test('a frame doubled shows every pixel four times, and hides fine sprites behind what is nearer', () => {
  const s = { w: 1, h: 1, ox: -1, oy: 2, col: Uint32Array.of(0xff112233), dep: Float32Array.of(3) }, d = doubled(s);
  assert.deepEqual([d.w, d.h, d.ox, d.oy, [...d.dep]], [2, 2, -2, 4, [3, 3, 3, 3]]); assert.equal(doubled(s), d);
  const f = new Frame(2, 2), g = new Frame(4, 4); f.clear(0xff000000, 0); f.FB[3] = 0xffffffff; f.FD[3] = 10; g.enlarge(f, 2);
  assert.deepEqual([...g.FB].map(c => +(c === 0xffffffff)), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1]);
  g.comp({ w: 1, h: 1, ox: 0, oy: 0, col: Uint32Array.of(0xff0000ff), dep: Float32Array.of(5) }, 2, 2); assert.equal(g.FB[10], 0xffffffff);
  g.comp({ w: 1, h: 1, ox: 0, oy: 0, col: Uint32Array.of(0xff0000ff), dep: Float32Array.of(5) }, 1, 1); assert.equal(g.FB[5], 0xff0000ff);
});
