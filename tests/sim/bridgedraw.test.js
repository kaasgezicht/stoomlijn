// C3b: bridge and tunnel structures drawn into chunks: each type shows, piers reach the ground,
// chunk borders join without seams, and tunnel track itself is not drawn (only its portals).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { renderChunk } from '../../render/terrain.js';
import { seamCheck } from './chunkcheck.js';

/** A 64² map: level 10, with a canyon (corners x 12-20 at level 2) and a span over it from x 11. */
function canyon(span) {
  const m = new TileMap(64, 64);
  for (let y = 0; y <= 64; y++) for (let x = 0; x <= 64; x++) m.heights[y * m.vw + x] = x >= 12 && x <= 20 ? 2 : 10;
  const t = new Track(m); m.track = t;
  if (span) t.addSpan({ x: 11, y: 8, side: 2, h: 0, z: 40, g: 0, n: 10, ...span });
  return m;
}
const pixels = m => { const c = renderChunk(m.chunkData(0, 0)); let n = 0; for (const d of c.dep) if (d !== -Infinity) n++; return { n, c }; };

test('each bridge type draws its structure; a viaduct fills more of the canyon than a girder', () => {
  const bare = pixels(canyon(null)).n, got = {};
  for (const type of ['trestle', 'girder', 'viaduct', 'steel']) {
    const { c } = pixels(canyon({ kind: 'bridge', type }));
    // pixels that changed against the canyon with no bridge
    const b = renderChunk(canyon(null).chunkData(0, 0));
    let changed = 0;
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const X = x + c.x - b.x, Y = y + c.y - b.y, k = y * c.w + x;
      if (c.dep[k] === -Infinity) continue;
      if (X < 0 || Y < 0 || X >= b.w || Y >= b.h || b.dep[Y * b.w + X] !== c.dep[k] || b.col[Y * b.w + X] !== c.col[k]) changed++;
    }
    got[type] = changed;
  }
  assert.ok(bare > 1000);
  for (const [k, v] of Object.entries(got)) assert.ok(v > 800, `${k}: ${v} pixels`);
  assert.ok(got.viaduct > got.girder, `piers to the ground on every tile fill more than piers every third: ${JSON.stringify(got)}`);
});

test('a viaduct across chunk borders draws without seams', () => {
  const m = canyon(null);
  m.track.addSpan({ kind: 'bridge', type: 'viaduct', x: 11, y: 15, side: 2, h: 0, z: 40, g: 0, n: 10 });
  m.track.addSpan({ kind: 'bridge', type: 'steel', x: 10, y: 4, side: 2, h: 0, z: 40, g: 0, n: 12 });
  const r = seamCheck(m, 0, 0);
  assert.equal(r.diff, 0, `${r.diff} pixels differ between chunks and one big area`);
});

test('a tunnel shows its portals, not its track', () => {
  const m = new TileMap(64, 64);
  for (let y = 0; y <= 64; y++) for (let x = 0; x <= 64; x++) m.heights[y * m.vw + x] = x >= 5 && x <= 12 ? 12 : 2;
  const t = new Track(m); m.track = t;
  const before = renderChunk(m.chunkData(0, 0));
  t.addSpan({ kind: 'tunnel', type: 'tunnel', x: 4, y: 8, side: 2, h: 0, z: 8, g: 0, n: 9 });
  const after = renderChunk(m.chunkData(0, 0));
  let changed = 0, inside = 0;
  const same = (k, X, Y) => X >= 0 && Y >= 0 && X < before.w && Y < before.h && before.dep[Y * before.w + X] === after.dep[k];
  for (let y = 0; y < after.h; y++) for (let x = 0; x < after.w; x++) {
    const k = y * after.w + x, X = x + after.x - before.x, Y = y + after.y - before.y;
    if (after.dep[k] === -Infinity || same(k, X, Y)) continue;
    changed++;
    // where the changed pixel is in the world: on the hill top (over the middle of the tunnel) nothing may change
    const sx = x + after.x, sy = y + after.y, Z = 12 * 8, Xw = (sx + 2 * (sy + Z)) / 2, Yw = Xw - sx;
    if (Xw > 7 * 16 && Xw < 10 * 16 && Math.abs(Yw - 8.5 * 16) < 8) inside++;
  }
  assert.ok(changed > 300, `the portals show (${changed} pixels)`);
  assert.equal(inside, 0, 'nothing shows through the hill over the tunnel');
});
