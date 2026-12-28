// The train shed's spans and see-through glass (F2c, PLAN §35).
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { labelSpot, labelAlpha, drawLabels, labelAt } = await import('../../render/stationlabels.js');
const { shedSpans } = await import('../../render/stations.js');
const { newLanes } = await import('../../sim/rail/stationtracks.js');
const { Frame } = await import('../../render/frame.js');

test('a station has one sign over its middle, from 1/2 up; a tap on it finds the station', () => {
  const s = { id: 1, name: 'Yarleigh', cls: 'station', axis: 0, x: 10, y: 10, len: 5, tracks: [0, 2] };
  const world = { stations: { list: new Map([[1, s]]), tiles: (q, o) => Array.from({ length: q.len }, (_, i) => [q.x + i, q.y + o]), railZ: () => 16 }, track: { pieceZ: () => [16, 16] } };
  const cam = { vis: 1, W: 400, H: 300, isMap: false, x: 0, y: 200, toScreen(X, Y) { return [200 + (X - this.x) * this.vis, 150 + (Y - this.y) * this.vis]; } };
  const words = [], ctx = { save() {}, restore() {}, fillRect() {}, measureText: t => ({ width: t.length * 8 }), fillText: (t, x, y) => words.push([t, x, y]) };
  assert.deepEqual([labelAlpha(2), labelAlpha(1), labelAlpha(0.5), labelAlpha(0.25), labelAlpha(0.1)], [1, 1, 1, 0, 0]);
  const at = labelSpot(world, cam, s); drawLabels(ctx, world, cam); assert.equal(words.length, 1); assert.equal(words[0][0], 'Yarleigh'); assert.ok(Math.abs(words[0][1] - at[0]) <= 1 && words[0][2] < at[1]);
  assert.equal(labelAt(words[0][1], words[0][2]), s); assert.equal(labelAt(words[0][1], words[0][2] + 60), null);
  cam.vis = 0.25; drawLabels(ctx, world, cam); assert.equal(words.length, 1, 'gone further out'); assert.equal(labelAt(words[0][1], words[0][2]), null);
});

test('the train shed spans every way tracks can lie with the arches there are, without gaps', () => {
  for (const side of [-1, 1]) for (const dir of [-1, 1]) for (const steps of [[], [1], [2], [1, 2], [2, 1], [1, 2, 2, 2], [2, 2, 2, 1], [1, 1, 1, 1, 1, 1, 1]]) {
    let s = { cls: 'grand', name: 'Ash', axis: 0, x: 0, y: 0, len: 10, side, tracks: [0], conc: 0 }; for (const n of steps) s = { ...s, tracks: [...s.tracks, ...newLanes(s, dir, n)] };
    const { lines, spans } = shedSpans(s); for (const { w } of spans) assert.ok([1, 1.5, 2, 2.5, 3].includes(w), `${s.tracks}: ${w}`);
    assert.equal(spans.reduce((a, q) => a + q.w, 0), Math.max(...s.tracks) - Math.min(...s.tracks) + 1); assert.equal(lines.length, spans.length + 1);
  }
});

test('glass tints only what is behind it, and leaves its depth', () => {
  const f = new Frame(4, 1), one = (c, d) => ({ w: 1, h: 1, ox: 0, oy: 0, col: Uint32Array.of(c), dep: Float32Array.of(d) });
  f.clear(0xff000000, 0); f.FD[1] = 10; f.tint(one(0xffffffff, 5), 0, 0, 0, 128); f.tint(one(0xffffffff, 5), 1, 0, 0, 128);
  assert.equal(f.FB[0], 0xff7f7f7f); assert.equal(f.FD[0], 0); assert.equal(f.FB[1], 0xff000000);
});
