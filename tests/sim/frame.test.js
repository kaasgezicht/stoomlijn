// The depth compositor: nearest pixel wins, and hidden parts can be drawn as an outline.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const { Frame } = await import('../../render/frame.js');

// a 6x6 solid square sprite, depth 0 at its pixels, origin at its top-left
const sq = { w: 6, h: 6, ox: 0, oy: 0, col: new Uint32Array(36).fill(0xff0000ff), dep: new Float32Array(36).fill(0) };
const WALL = 0xff00ff00, OUT = 0xffffffff;

test('a sprite behind a wall shows only its outline there, and itself where nothing hides it', () => {
  const f = new Frame(20, 10);
  f.clear(0xff000000);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { f.FD[y * 20 + x] = 100; f.FB[y * 20 + x] = WALL; }  // wall on the left half
  f.comp(sq, 7, 2, 0, OUT);                       // straddles the wall's edge at x = 10
  const at = (x, y) => f.FB[y * 20 + x];
  assert.equal(at(7, 2), OUT, 'hidden corner: outline');
  assert.equal(at(7, 4), OUT, 'hidden left edge: outline');
  assert.equal(at(8, 4), WALL, 'hidden inside: the wall stays');
  assert.equal(at(11, 4), 0xff0000ff, 'visible part: the sprite');
  assert.equal(at(12, 2), 0xff0000ff, 'visible edge: the sprite, not an outline');
});

test('without xray hidden parts are not drawn; just-behind parts are not outlined', () => {
  const f = new Frame(10, 10);
  f.clear(0xff000000, 3);                          // ground only 3 units in front
  f.comp(sq, 2, 2, 0, null);
  assert.equal(f.FB[2 * 10 + 2], 0xff000000);
  f.comp(sq, 2, 2, 0, OUT);
  assert.equal(f.FB[2 * 10 + 2], 0xff000000, 'a part only 3 units behind is not outlined');
});
