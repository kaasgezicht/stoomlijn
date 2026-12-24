// C3b: bridge and tunnel structures drawn into chunks: each type shows, piers reach the ground,
// chunk borders join without seams, and tunnel track itself is not drawn (only its portals).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { renderChunk } from '../../render/terrain.js';
import { seamCheck } from './chunkcheck.js';
import { layPath } from '../../sim/track/lay.js';
import { structures } from '../../render/structures.js';
import { ChunkCache } from '../../render/chunks.js';
import { tunnelEarth } from '../../render/bridges.js';
import { TOP, WIDE, sidesOf } from '../../render/mouth.js';
import { landOf } from '../../render/terrainfx.js';
import { lit } from '../../render/pen.js';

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

/** A hill from y 12 to 22, `up` levels high, with tunnels through it at the given x. */
function hill(up, xs, line = null) {
  const m = new TileMap(64, 64); for (let y = 0; y <= 64; y++) for (let x = 0; x <= 64; x++) m.heights[y * m.vw + x] = y > 12 && y < 22 ? 2 + up : 2;
  const t = new Track(m); m.track = t; for (const x of xs) t.addSpan({ kind: 'tunnel', type: 'tunnel', x, y: 12, side: 3, h: 2, z: 8, g: 0, n: 10 });
  if (line !== null) layPath(t, { x: 4, y: line, side: 2, h: 0, z: (2 + up) * 4 }, '20S');
  return m;
}

test('the walls and the earth of a tunnel mouth join over chunk borders, at every zoom', () => {
  for (const x of [4, 15, 16, 17]) { const r = seamCheck(hill(2, [x]), 0, 0); assert.equal(r.diff, 0, `at x ${x}: ${r.diff} pixels differ`); }
  // a mouth at x 15 has a wall in the next chunk too: that one gives finer pieces as well
  const m = hill(5, [15]), at = cx => structures(m.chunkData(cx, 1), 2, () => false).reduce((n, t) => n + t.dep.reduce((a, d) => a + (d > -Infinity ? 1 : 0), 0), 0);
  assert.ok(at(0) > 1500 && at(1) > 150, `${at(0)} and ${at(1)} pixels`);
  const asks = (cx, cy) => ChunkCache.prototype.carriesTrack.call({ map: m, carries: new Map() }, cx, cy); assert.ok(asks(1, 1)); assert.ok(!asks(3, 1));
});

test('the earth over a tunnel mouth hides its back, rises from the land, and keeps off other track', () => {
  const earth = (m, taken = () => false) => { const out = [], g = m.track.spans.values().next().value, land = (X, Y) => landOf(m.chunkData(0, 0))(X, Y); tunnelEarth([g], land, taken, () => false, [0, 0, 512, 512], 1, lit, (X, Y, z, li) => out.push([X, Y, z - land(X, Y), z, li])); return out; };
  const e = earth(hill(1, [8])); assert.ok(e.length > 500);
  assert.ok(e.some(q => Math.abs(q[0] - 136) < 4 && q[3] > 16 + TOP - 3), 'as high as the front'); assert.ok(e.every(q => q[3] <= 16 + TOP), 'and never over it');
  assert.ok(e.every(q => q[4] > 0.3 && q[4] < 1.2)); const rim = Math.min(...e.map(q => q[2])); assert.ok(rim < 1, `it runs out on the land (${rim})`);
  const road = (x, y) => y === 14, near = earth(hill(1, [8]), road); assert.ok(near.length && near.every(q => !(q[1] >= 224 && q[1] < 240)), 'nothing on the line that crosses');
  assert.ok(near.every(q => q[2] <= Math.max(0, 224 - q[1], q[1] - 240) + 0.01 || Math.abs(q[1] - 232) > 24), 'and no steeper than a bank beside it');
});

test('two lines side by side share a pier; alone, a front is wider than that', () => {
  const frame = { L: 160, u: [0, 1], nv: [-1, 0], deck: () => 16, at: (s, d) => [136 - d, 192 + s] };
  assert.deepEqual(sidesOf(frame, 0, -1, () => false), [WIDE, WIDE]);
  assert.deepEqual(sidesOf(frame, 0, -1, (x, y) => x === 9 && y === 11), [8, WIDE]); assert.deepEqual(sidesOf(frame, 0, -1, (x, y) => x === 8 && y === 11), [WIDE, WIDE], 'its own line does not count');
});
