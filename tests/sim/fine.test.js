// Double-density sprites (PLAN §59): the same outline at two pixels a world unit, and frames of that density.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { PALETTE } = await import('../../models/palette.js');
const { MODELS } = await import('../../models/index.js');
const { DETAILED } = await import('../../models/detailed.js');
const { phasesOf } = await import('../../render/lodmake.js');
const { smaller } = await import('../../render/lod.js');
const { makeSprite, darkOf } = await import('../../render/finemake.js');
const { drawLive } = await import('../../render/live.js');
const { letters, textWidth } = await import('../../models/locos/plates.js');
const { Frame, doubled } = await import('../../render/frame.js');

/** Body and gear of a detailed model together, S pixels a unit: its bounds round the origin and its number of pixels. */
function whole(name, th, S) {
  const m = makeSprite(name, Math.round(th / 2 / Math.PI * 64), S, 64), W = 90 * S, H = 80 * S, f = new Frame(W, H), x = W / 2, y = H * 0.7; f.clear(0);
  f.comp(m.spr, x, y, 0); drawLive(f, DETAILED[name].gear(3), m.th, x, y, 0, S, PALETTE, darkOf(m.shade));
  let x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0; for (let k = 0; k < W * H; k++) if (f.FB[k] >>> 24) { const i = k % W, j = (k / W) | 0; n++; x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j); y1 = Math.max(y1, j + 1); }
  return { at: [x0 - x, y0 - y, x1 - x, y1 - y].map(v => v / S), n, m };
}

test('what rolls has one outline: from each size to the next, 4x, 2x and 1x, it is as large and stands where it stood, to within a unit (PLAN §87)', () => {
  const edges = (s, S) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; s.dep.forEach((d, k) => { if (d === -Infinity) return; const x = s.ox + k % s.w, y = s.oy + Math.floor(k / s.w); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }); return [x0, y0, x1, y1].map(v => v * S); };
  for (const name of Object.keys(DETAILED)) for (const th of [0, 3 * Math.PI / 4, 5 * Math.PI / 16]) {
    const [base, no] = name.split('#'), one = phasesOf(base, MODELS[base], th)[no || 0], four = whole(name, th, 4), two = whole(name, th, 2);
    const near = (b, max, t, of = four.at) => b.forEach((v, i) => assert.ok(Math.abs(v - of[i]) <= max, `${name} at ${th}, ${t}: ${b} for ${of}`));
    near(two.at, 1, '2x'); const e = edges(one, 1); if (name.startsWith('load') && e[1] > two.at[1] && e[1] <= two.at[1] + 1.5) e[1] = two.at[1];      // the topmost lump of a heap is less than a pixel
    near(e, 1, '1x', two.at);
    for (const q of [2, 4]) { const b = edges(smaller(one, q), q); if (b[1] > four.at[1]) b[1] = four.at[1]; near(b, 0.5 + q * 0.75, `1/${q}`); }      // here a pixel is 2 or 4 units, and a thin post on top is left out
    const n = one.dep.filter(d => d > -Infinity).length; assert.ok(Math.abs(four.n / 16 / n - 1) < 0.25, `${name}: as much of it to see: ${n} for ${four.n / 16}`);
  }
});

test('every detailed model says how its body darkens its gear, at 2x as at 4x', () => {
  for (const name of Object.keys(DETAILED)) { const m = makeSprite(name, 5, 2), n = m.shade.on.reduce((a, v) => a + v, 0); assert.equal(m.shade.on.length, m.shade.nx * m.shade.nz * 2); assert.ok(n < m.shade.on.length && (n > 20 || !DETAILED[name].gear(0).length), `${name}: ${n}`); }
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
