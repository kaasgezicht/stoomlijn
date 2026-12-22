// The half and quarter size chunk pictures (E3): drawn with only the pixels they keep shaded, they
// are the same, pixel for pixel, as the full picture shrunk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { planPieces, headOnGround } from '../../sim/build/pieces.js';
import { renderChunk, downsample } from '../../render/terrain.js';

test('chunks at 1/2 and 1/4 equal the full picture shrunk: hills, water, trees, fields, buildings, track', () => {
  const w = new World('sizes', { mapSize: 256 }), m = w.map; w.money.cash = 1e9; Object.assign(w.stores.have, { wood: 1e7, iron: 1e7, coal: 1e7 }); let laid = 0, water = 0, objs = 0;
  for (let y = 24; y < 230; y += 9) for (let x = 20; x < 200; x += 30) {
    const p = planPieces(w.track, headOnGround(m, x, y, 0), [['20S']]);
    if (!p.error && w.builder.build(p.pieces, p.spans)?.status !== 'red') laid++;
  }
  for (let cy = 0; cy < m.ch; cy++) for (let cx = (cy * 5) % 3; cx < m.cw; cx += 3) {
    const d = m.chunkData(cx, cy), full = renderChunk(d); if (full.water) water++; if (d.objs?.length) objs++;
    for (const levels of [[1], [2], [1, 2]]) {
      const im = renderChunk(d, levels);
      for (const l of levels) { const a = downsample(full, l), b = downsample(im, l); for (const k of ['x', 'y', 'w', 'h']) assert.equal(a[k], b[k]); for (const k of ['col', 'dep', 'wat', 'rows']) assert.ok(Buffer.from(a[k].buffer).equals(Buffer.from(b[k].buffer)), `${k} of chunk ${cx},${cy} at ${levels}`); }
    }
  }
  assert.ok(laid > 5 && w.track.count > 100 && water > 3 && objs > 2, `${laid} ${water} ${objs}`);
});
