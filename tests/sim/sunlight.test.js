// Improved lighting (V11, PLAN §80): the sun's way, lamps found in a frame, land without cast shadows. The picture: scene sunlight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skyAt } from '../../render/sunlight/sky.js';
import { Around, needed, reach } from '../../render/sunlight/around.js';
import { lampsOf, LAMP_SIZE, MAX_LAMPS, AS_IS, WATER } from '../../render/sunlight/lamps.js';
import { LAND, LAMPS, SHOW } from '../../render/sunlight/shaders.js';
import { Light, STEPS } from '../../render/light.js';
import { PALETTE } from '../../models/palette.js';
import { renderChunk } from '../../render/terrain.js';
import { WATER_LUTS, MARKED_LUTS } from '../../render/water.js';
import { World } from '../../sim/world.js';

const right = d => d[0] - d[1];                     // to the right in the picture
const frameOf = (W, H) => ({ W, H, FB: new Uint32Array(W * H).fill(0xff305020), FD: new Float32Array(W * H) });

test('the sun comes from the right in the morning and goes to the left; it never stands behind the picture for long', () => {
  assert.ok(right(skyAt(7).dir) > 0.8 && right(skyAt(18.6).dir) < -0.8);
  assert.ok(skyAt(12).dir[2] > skyAt(7).dir[2] * 1.5 && skyAt(12).dir[2] > skyAt(19).dir[2] * 1.5, 'highest at noon');
  for (let h = 0; h < 24; h += 0.05) { const { dir, sun, sky, day } = skyAt(h); assert.ok(Math.abs(Math.hypot(...dir) - 1) < 1e-6 && dir[2] > 0.12, `above the land at ${h}`); assert.ok([...sun, ...sky, day].every(v => v >= 0 && v <= 1), `${h}`); }
});

test('the light changes without jumps: where the sun and moon change places there is none', () => {
  let a = skyAt(0);
  for (let h = 0.02; h <= 24; h += 0.02) {
    const b = skyAt(h), jump = Math.hypot(...a.dir.map((v, i) => v - b.dir[i]));
    assert.ok([...a.sun, ...a.sky].every((v, i) => Math.abs(v - [...b.sun, ...b.sky][i]) < 0.03), `colours at ${h.toFixed(2)}`);
    assert.ok(jump < 0.05 || Math.max(...a.sun, ...b.sun) < 0.03, `direction at ${h.toFixed(2)}: ${jump.toFixed(2)}`); a = b;
  }
});

test('lit windows become lamps where they are; by day they are none, and their pixels are marked', () => {
  const light = new Light(), glass = PALETTE.MAT[PALETTE.MI.glass].r[2], at = (h, u) => {
    const f = frameOf(64, 48); for (const [x, y] of [[20, 20], [21, 20], [20, 21], [21, 21]]) { f.FB[y * 64 + x] = glass; f.FD[y * 64 + x] = 2 * (y + 0.5) * u + 3 * 5; }      // at height 5
    return [lampsOf(light, f, Math.floor(h * STEPS), 0, 0, u), f];
  };
  const [day] = at(12, 1); assert.equal(day.count, 0);
  const [{ data, count }, f] = at(22, 1); assert.equal(count, 1); assert.equal(f.FB[20 * 64 + 20] >>> 24, AS_IS); assert.equal(f.FB[0] >>> 24, 255);
  const [X, Y, Z] = data; assert.ok(Math.abs(X - 3 - (Y - 3) - 21) < 1e-3 && Math.abs(Z - 6) < 1e-3, `at ${X}, ${Y}, ${Z}`);
  assert.ok(data[4] > data[6], 'warm'); const one = data[4]; at(22, 0.25); assert.ok(lampsOf.out[4] < one, 'as strong as it is large in the world, whatever the zoom');
});

test('no more lamps than there is room for', () => {
  const light = new Light(), f = frameOf(400, 300), lamp = PALETTE.MAT[PALETTE.MI.lamp].r[2];
  for (let y = 0; y < 300; y += 5) for (let x = 0; x < 400; x += 5) f.FB[y * 400 + x] = lamp;
  const { data, count } = lampsOf(light, f, 22 * STEPS, 0, 0, 1); assert.equal(count, MAX_LAMPS); assert.equal(data.length, MAX_LAMPS * LAMP_SIZE);
});

test('land asked for without its shadows is nowhere darker, and has the same shape', () => {
  const w = new World('sunlight', { size: 128 }); let lit = 0;
  for (const [cx, cy] of [[1, 1], [2, 1], [1, 2]]) {
    const a = renderChunk(w.map.chunkData(cx, cy)), b = renderChunk({ ...w.map.chunkData(cx, cy), sunless: true }); assert.deepEqual(b.dep, a.dep);
    const sum = c => (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255);
    for (let k = 0; k < a.col.length; k++) { assert.ok(sum(b.col[k]) >= sum(a.col[k])); if (b.col[k] !== a.col[k]) lit++; }
  }
  assert.ok(lit > 500, `${lit} pixels came out of a shadow`);
});

test('water is marked in its alpha and otherwise the same', () => {
  WATER_LUTS.forEach((l, t) => l.forEach((c, i) => assert.equal(MARKED_LUTS[t][i], c ? (c & 0xffffff | WATER << 24) >>> 0 : 0)));
});

test('the shaders: no comment eats the code after it, every bracket closes', () => {
  for (const src of [LAND, LAMPS, SHOW].flat()) {
    const code = src.replace(/\/\/.*$/gm, ''); assert.match(code, /^#version 300 es/); assert.match(code, /void main\(\)/); if (/\bo = /.test(code)) assert.match(code, /out vec4 o;/);
    for (const [a, b] of ['()', '{}', '[]']) assert.equal(code.split(a).length, code.split(b).length, a);
  }
});

test('beside the picture: the strips lie on the side of the sun, reach as far as a shadow can, and hold what stands there', () => {
  globalThis.ImageData ||= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
  for (const unit of [0.25, 0.5, 1, 2, 4]) for (const steps of [[34, 1], [20, 2]]) for (let h = 0; h < 24; h += 0.5) {
    const { dir } = skyAt(h), t = reach(dir[2], unit, steps), n = needed(dir, unit, steps); assert.ok(t > 15 && t <= Math.min(46 / dir[2], 110) * 1.03 + 1e-6, `${unit} ${h}: ${t}`);
    assert.ok(Math.sign(n.x) === Math.sign(dir[0] - dir[1]) && n.y >= 0 && Math.abs(n.x) < 160 && n.y < 110);
  }
  const asked = [], land = { depths: (f, x, y, level) => { asked.push([x, y, f.W, f.H, level]); f.FD.fill(1); return 0; } };
  const spr = { w: 4, h: 6, ox: -2, oy: -6, col: new Uint32Array(24).fill(1), dep: new Float32Array(24).fill(0) }, thing = (sx, sy) => ({ spr, X: sy + sx / 2, Y: sy - sx / 2, Z: 0 });      // at a place of the picture
  for (const [h, left] of [[17.5, true], [7, false]]) {
    asked.length = 0; const a = new Around(), r = { ox: 100, oy: 200, fw: 90, fh: 180, level: 0 }, { dir } = skyAt(h), n = needed(dir, 0.25, [34, 1]), at = left ? 95 : 195;
    const o = a.look(land, [thing(at, 300), thing(150, 300)], r, dir, 0.25, [34, 1]), [side, top] = o.strips;
    assert.ok(side.frame.W >= Math.abs(n.x) && top.frame.H >= n.y && o.W === 90 + side.frame.W && o.H === 180 + top.frame.H);
    assert.deepEqual([o.x + side.x, o.x + top.x, o.y], [left ? 100 - side.frame.W : 190, 100, 200 - top.frame.H]); assert.deepEqual(asked.map(q => q[2]), [side.frame.W, 90]);
    const { FD, W } = side.frame, k = (300 - 3 - o.y) * W + at - o.x - side.x; assert.ok(FD[k] > 500, 'the thing beside it'); assert.equal(FD.filter(v => v > 500).length, 24, 'and not the one in the picture');
    assert.equal(a.look(land, [], r, dir, 0.25, [34, 1]).strips[0].frame, side.frame, 'kept from frame to frame');
  }
});
