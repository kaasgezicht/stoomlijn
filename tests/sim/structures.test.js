// What carries the track, drawn finer (PLAN §90): walls, bridges, portals, buffer stops at 2 and 4 pixels a unit, left out of a bare chunk image.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { TileMap, GROUND } = await import('../../sim/map.js');
const { Track } = await import('../../sim/track/track.js');
const { layPath } = await import('../../sim/track/lay.js');
const { renderChunk, renderStructures } = await import('../../render/terrain.js');
const { layPieces, SIDE } = await import('../../render/pen.js');
const { BANK } = await import('../../render/track.js');
const { Frame } = await import('../../render/frame.js');

/** Land at level 6 with a valley 4 deep, cinders where nothing grows, and a line over it with this kind of bridge. */
function world(type = null, z = 24) {
  const m = new TileMap(64, 64); for (let y = 0; y <= 64; y++) for (let x = 0; x <= 64; x++) m.setCorner(x, y, type && x >= 5 && x <= 11 ? 2 : 6); for (let k = 0; k < 4096; k++) m.setGround(k & 63, k >> 6, GROUND.yard); m.track = new Track(m);
  if (!type) { layPath(m.track, { x: 2, y: 8, side: 2, h: 0, z }, '8S'); return m; }
  layPath(m.track, { x: 1, y: 8, side: 2, h: 0, z: 24 }, '3S'); m.track.addSpan({ kind: type === 'tunnel' ? type : 'bridge', type, x: 4, y: 8, side: 2, h: 0, n: 8, z: 24, g: 0 }); layPath(m.track, { x: 12, y: 8, side: 2, h: 0, z: 24 }, '3S'); return m;
}
const count = (s, dep = 'dep') => s.pieces.reduce((n, t) => n + t[dep].reduce((k, d) => k + (d > -Infinity), 0), 0);

test('every kind of bridge has finer pieces that cover what the chunk image shows of it', () => {
  for (const type of ['trestle', 'girder', 'viaduct', 'steel', 'tunnel']) {
    const m = world(type), usual = renderChunk(m.chunkData(0, 0)), bare = renderChunk({ ...m.chunkData(0, 0), bare: true });
    for (const S of [2, 4]) {
      const s = renderStructures(m.chunkData(0, 0), S), n = count(s); assert.ok(n > 300 * S * S && s.S === S, `${type} at ${S}: ${n} pixels`);
      for (const t of s.pieces) for (let k = 0; k < t.dep.length; k++) assert.equal(t.dep[k] > -Infinity, t.col[k] !== 0, 'colour and depth go together');
      // put back over the bare image: where the two chunk images differ, the finer pieces lie (but for the rims of thin beams)
      const f = new Frame(usual.w * S, usual.h * S); f.clear(0); for (let y = 0; y < usual.h; y++) for (let x = 0; x < usual.w; x++) { const X = usual.x + x - bare.x, Y = usual.y + y - bare.y, d = X >= 0 && Y >= 0 && X < bare.w && Y < bare.h ? bare.dep[Y * bare.w + X] : -Infinity; for (let j = 0; j < S; j++) f.FD.fill(d, ((y * S + j) * usual.w + x) * S, ((y * S + j) * usual.w + x + 1) * S); }
      layPieces(f, s.pieces, S, S, usual.x * S, usual.y * S);
      let gone = 0, back = 0; for (let y = 0; y < usual.h; y++) for (let x = 0; x < usual.w; x++) { const X = usual.x + x - bare.x, Y = usual.y + y - bare.y, d = X >= 0 && Y >= 0 && X < bare.w && Y < bare.h ? bare.dep[Y * bare.w + X] : -Infinity; if (usual.dep[y * usual.w + x] > d + 0.01) { gone++; let on = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (f.FB[(y * S + j) * f.W + x * S + i]) on++; if (on) back++; } }
      assert.ok(gone > 200 && back > gone * 0.95, `${type} at ${S}: ${back} of ${gone} back`);
    }
  }
});

test('a wall, a faced slope and buffer stops too; flat track needs none but its buffers', () => {
  const low = count(renderStructures(world(null, 24).chunkData(0, 0), 4)), high = count(renderStructures(world(null, 40).chunkData(0, 0), 4)); assert.ok(low > 1000 && low < 16000, `two buffer stops: ${low}`); assert.ok(high > low * 5, `on walls: ${high}`);
  const m = new TileMap(32, 32); for (let y = 0; y <= 32; y++) for (let x = 0; x <= 32; x++) m.setCorner(x, y, y <= 8 ? 8 : 2); for (let x = 0; x < 32; x++) m.setGround(x, 8, GROUND.earth);
  assert.ok(count(renderStructures(m.chunkData(0, 0), 4)) > 60000, 'faced with stone'); for (let x = 0; x < 32; x++) m.setGround(x, 8, GROUND.grass); assert.equal(renderStructures(m.chunkData(0, 0), 4).pieces.length, 0);
});

test('pieces of neighbouring chunks join, and are drawn at the other size when only that is there', () => {
  const m = world(null, 40); m.track = new Track(m); layPath(m.track, { x: 10, y: 8, side: 2, h: 0, z: 40 }, '12S');
  const a = renderStructures(m.chunkData(0, 0), 2), b = renderStructures(m.chunkData(1, 0), 2), x0 = (13 - 9) * 16 * 2, W = 600, H = 400, pic = S => { const f = new Frame(W * S / 2, H * S / 2); f.clear(0); for (const q of [a, b]) layPieces(f, q.pieces, 2, S, x0 * S / 2, 0); return f; }, f = pic(2), g = pic(4), h = pic(1), on = q => q.FB.reduce((n, c) => n + (c !== 0), 0);
  // the face of the wall across the border of the chunks has no gap in any column
  for (let x = 40; x < 150; x++) { let n = 0; for (let y = 0; y < H; y++) if (f.FB[y * W + x]) n++; assert.ok(n > 40, `column ${x}: ${n}`); }
  assert.equal(on(g), on(f) * 4); assert.ok(Math.abs(on(h) - on(f) / 4) < on(f) * 0.03); assert.equal(SIDE, 64);
});

test('a bank is ground of its own with its light in the codes', () => {
  const im = renderChunk(world(null, 28).chunkData(0, 0)), set = new Set(BANK); let n = 0; for (let k = 0; k < im.col.length; k++) if (set.has(im.col[k])) { n++; assert.ok(im.wat[k] > 0 && im.wat[k] < 64); } assert.ok(n > 300, `${n} pixels of bank`);
});

test('a chunk draws its part of a bridge with the same samples as its neighbour: no seams, for every kind and heading', async () => {
  const { seamCheck } = await import('./chunkcheck.js');
  for (const type of ['trestle', 'girder', 'viaduct', 'steel']) for (const [x, y, side, h] of [[11, 15, 2, 0], [11, 16, 2, 0], [15, 11, 3, 2], [16, 11, 3, 2]]) {
    const m = new TileMap(64, 64); for (let j = 0; j <= 64; j++) for (let i = 0; i <= 64; i++) { const v = h ? j : i; m.setCorner(i, j, v >= 12 && v <= 20 ? 2 : 10); } m.track = new Track(m);
    m.track.addSpan({ kind: 'bridge', type, x, y, side, h, z: 40, g: 0, n: 10 }); assert.equal(seamCheck(m, 0, 0).diff, 0, `${type} from ${x},${y} heading ${h}`);
  }
});
