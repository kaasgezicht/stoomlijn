// Nameboards, the train shed's spans and see-through glass (F2c, PLAN §35).
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { plain, boardText, boardSprite } = await import('../../render/nameboard.js');
const { shedSpans, boardsOf } = await import('../../render/stations.js');
const { newLanes } = await import('../../sim/rail/stationtracks.js');
const { Frame } = await import('../../render/frame.js');

test('names are lettered in capitals without accents, and shortened by words, then letters, to the platform', () => {
  assert.equal(plain('Château  d\'Orée'), 'CHATEAU D\'OREE'); assert.equal(boardText('Saltcote Summit', 100).text, 'SALTCOTE SUMMIT');
  assert.equal(boardText('Saltcote Summit', 50).text, 'SALTCOTE S.'); assert.equal(boardText('Saltcote Summit', 40).text, 'SALTCOTE');
  for (const max of [12, 26, 58, 122]) for (const n of ['Mere Vale Junction', 'Wwwwwwwwwwwwwwwwwwwwwwwwwwww', '東京', '']) { const b = boardText(n, max); assert.ok(b.w <= max, `${n} ${max}: ${b.w}`); boardSprite(b.text, 0); boardSprite(b.text, 1); }
});

test('the train shed spans every way tracks can lie with the arches there are, without gaps, and every platform has a board', () => {
  for (const side of [-1, 1]) for (const dir of [-1, 1]) for (const steps of [[], [1], [2], [1, 2], [2, 1], [1, 2, 2, 2], [2, 2, 2, 1], [1, 1, 1, 1, 1, 1, 1]]) {
    let s = { cls: 'grand', name: 'Ash', axis: 0, x: 0, y: 0, len: 10, side, tracks: [0], conc: 0 }; for (const n of steps) s = { ...s, tracks: [...s.tracks, ...newLanes(s, dir, n)] };
    const { lines, spans } = shedSpans(s); for (const { w } of spans) assert.ok([1, 1.5, 2, 2.5, 3].includes(w), `${s.tracks}: ${w}`);
    assert.equal(spans.reduce((a, q) => a + q.w, 0), Math.max(...s.tracks) - Math.min(...s.tracks) + 1); assert.equal(lines.length, spans.length + 1); assert.ok(boardsOf(s).length);
  }
});

test('glass tints only what is behind it, and leaves its depth', () => {
  const f = new Frame(4, 1), one = (c, d) => ({ w: 1, h: 1, ox: 0, oy: 0, col: Uint32Array.of(c), dep: Float32Array.of(d) });
  f.clear(0xff000000, 0); f.FD[1] = 10; f.tint(one(0xffffffff, 5), 0, 0, 0, 128); f.tint(one(0xffffffff, 5), 1, 0, 0, 128);
  assert.equal(f.FB[0], 0xff7f7f7f); assert.equal(f.FD[0], 0); assert.equal(f.FB[1], 0xff000000);
});
