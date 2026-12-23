// C1: drawing track into chunks: seams, what shows, raised banks, the wear hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, CHUNK } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { layPath } from '../../sim/track/lay.js';
import { renderChunk } from '../../render/terrain.js';
import { trackLook, trackTop } from '../../render/track.js';
import { seamCheck } from './chunkcheck.js';

function world() {
  const m = new TileMap(64, 64); m.heights.fill(2);
  const t = new Track(m); m.track = t;
  return { m, t };
}

test('track across chunk corners draws without seams', () => {
  const { m, t } = world();
  // lines, bends, a switch, a diagonal and a climb, all crossing the chunk borders at 16
  layPath(t, { x: 10, y: 15, side: 2, h: 0, z: 8 }, '4S R S L 4S');
  layPath(t, { x: 12, y: 15, side: 2, h: 0, z: 8 }, 'R 4S');
  layPath(t, { x: 20, y: 8, side: 3, h: 2, z: 8 }, '3S 4S+ 4S');
  layPath(t, { x: 10, y: 24, side: 2, h: 7, z: 8 }, '16S');
  const r = seamCheck(m, 0, 0);
  assert.ok(r.cmp > 10000);
  assert.equal(r.diff, 0, `${r.diff} pixels differ between chunks and one big area`);
});

test('a switch and a crossing on a slope draw without seams', () => {
  for (const [x, y] of [[13, 15], [14, 16], [12, 13], [15, 18]]) {
    const { m, t } = world();
    layPath(t, { x: x - 6, y, side: 2, h: 0, z: 8 }, '3S 6S+ 3S'); const z = t.sideZ(x, y, 2);
    layPath(t, { x, y, side: 2, h: 0, z }, 'R S L 2S');
    const c = t.pieceZ(x - 1, y, 0), at = Math.round((c[0] + c[1]) / 2);
    layPath(t, { x: x - 1, y: y - 4, side: 3, h: 2, z: at }, '8S');
    const r = seamCheck(m, 0, 0);
    assert.equal(r.diff, 0, `${r.diff} pixels differ at ${x},${y}`);
  }
});

test('track shows: rails, sleepers, ballast and a buffer stop; nothing without track', () => {
  const { m, t } = world();
  const before = renderChunk(m.chunkData(0, 0));
  layPath(t, { x: 4, y: 8, side: 2, h: 0, z: 8 }, '6S');
  const after = renderChunk(m.chunkData(0, 0)), L = trackLook(0);
  const count = (im, ramp) => { let c = 0; for (let k = 0; k < im.col.length; k++) if (im.dep[k] > -Infinity && ramp.includes((im.col[k] | 0xff000000) >>> 0)) c++; return c; };
  assert.equal(count(before, L.rail), 0);
  assert.ok(count(after, L.rail) > 100, 'rails');
  assert.ok(count(after, L.sleeper) > 100, 'sleepers (and buffer posts)');
  assert.ok(count(after, L.ballast) > 400, 'ballast');
  assert.ok(count(after, L.buffer) > 10, 'buffer beams at the two dead ends');
});

test('raised track gets a bank down to the land; track on the land does not', () => {
  const { m, t } = world();
  layPath(t, { x: 4, y: 8, side: 2, h: 0, z: 8 }, '4S');
  const flat = renderChunk(m.chunkData(0, 0));
  layPath(t, { x: 4, y: 12, side: 2, h: 0, z: 16 }, '4S');       // a level above the land
  const raised = renderChunk(m.chunkData(0, 0));
  assert.equal(trackTop(m.chunkData(0, 0).track), 5, 'the chunk image makes room up to the highest track (level 4) + 1');
  const bank = new Set(['#3b3a26', '#4d4a2e', '#615c37', '#767040', '#8a834c'].map(h => { const n = parseInt(h.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; }));
  const n = im => { let c = 0; for (const v of im.col) if (bank.has(v)) c++; return c; };
  assert.equal(n(flat), 0);
  assert.ok(n(raised) > 100, `bank pixels ${n(raised)}`);
});

test('wear hook: worn rails are rustier, level is clamped', () => {
  assert.notDeepEqual(trackLook(3).rail, trackLook(0).rail);
  assert.equal(trackLook(9), trackLook(3));
  assert.equal(trackLook(-1), trackLook(0));
  assert.equal(CHUNK, 16);
});
