// Snow and ice (PLAN §93): when they lie, where, that chunks join, and that nothing of them is left in summer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SNOW, ICE, coverAt, iceAt, snowStep, drift, snowy, depthAt, byteOf, white, onCell } from '../../render/snow.js';
import { STAGES, GRASS, monthOf, shapeAt, grassAt } from '../../render/season.js';
import { renderChunk, RAMPS, renderStructures } from '../../render/terrain.js';
import { treeLook } from '../../render/trees.js';
import { objectLook } from '../../render/objects.js';
import { makeSprite, siteName } from '../../render/finemake.js';
import { shining } from '../../render/light.js';
import { flatImage } from '../../render/mapview.js';
import { TileMap, GROUND, FLAG } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { seamCheck } from './chunkcheck.js';

globalThis.ImageData ||= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const stages = Array.from({ length: STAGES }, (_, s) => s), white32 = new Set(SNOW), ice32 = new Set(ICE), count = (l, set) => l.reduce((n, c) => n + set.has(c), 0);

test('snow lies in winter only, comes and goes in a few steps, and thick ice comes after it', () => {
  for (const s of stages) { const winter = monthOf(s) > 9; assert.equal(coverAt(s) > 0, winter, `step ${s}`); if (!winter) assert.equal(iceAt(s), 0); }
  assert.equal(coverAt(undefined), 0); assert.equal(snowStep(undefined), 0); assert.ok(new Set(stages.map(shapeAt)).size <= 10, 'how often the land is drawn anew in a year');
  assert.ok(iceAt(18) === 0 && coverAt(18) > 0);
});

test('the share of the land under snow is what is asked for; trodden ground has less, high land more', () => {
  const share = f => { let n = 0; for (let k = 0; k < 20000; k++) n += f((k * 7919) % 5003, (k * 104729) % 7001); return n / 20000; };
  for (const c of [0.2, 0.5, 0.8]) assert.ok(Math.abs(share((x, y) => snowy(c, x, y)) - c) < 0.03, `${c}`);
  assert.equal(share((x, y) => snowy(1, x, y)), 1); assert.equal(share((x, y) => snowy(0, x, y, 200)), 0); assert.ok(share((x, y) => snowy(0.8, x, y, 0, 0.5)) < 0.35); assert.ok(share((x, y) => snowy(0.4, x, y, 160)) > 0.55);
  let most = 0; for (let x = 0; x < 600; x += 0.5) most = Math.max(most, Math.abs(drift(x, 41) - drift(x + 0.5, 41))); assert.ok(most < 0.2, `soft (${most})`); assert.ok(depthAt(0.5, 3, 4) === 0.5 - drift(3, 4));
});

const land = () => {
  const m = new TileMap(64, 64); m.heights.fill(4); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { if ((x * 7 + y * 3) % 5 < 1) m.flags[y * 64 + x] |= 1 << FLAG.treeShift; if (x > 34 && x < 46 && y > 34 && y < 46) { m.setGround(x, y, GROUND.water); m.flags[y * 64 + x] = 5; } if (y === 20) { m.setGround(x, y, GROUND.water); m.flags[y * 64 + x] = 3; } }
  const t = m.track = new Track(m); t.addSpan({ kind: 'bridge', type: 'viaduct', x: 36, y: 40, side: 2, h: 0, n: 10, z: 28, g: 0 }); return m;
};
test('chunks join under snow and ice, lakes freeze and rivers do not', () => {
  const m = land(), plain = m.chunkData.bind(m), area = m.areaData.bind(m), wet = (cx, cy, s) => { let n = 0; for (const c of renderChunk({ ...plain(cx, cy), season: s }).wat) if (c > 63) n++; return n; };
  for (const s of [18, 19, 21, 23]) { m.chunkData = (x, y) => ({ ...plain(x, y), season: s }); m.areaData = (...a) => ({ ...area(...a), season: s }); assert.equal(seamCheck(m, 1, 1).diff, 0, `step ${s}`); }
  const col = (s, bare) => renderChunk({ ...plain(2, 2), season: s, bare }).col; for (const bare of [false, true]) { assert.ok(count(col(21, bare), white32) > 5000); assert.ok(count(col(21, bare), ice32) > 500); assert.equal(count(col(12, bare), ice32), 0); }
  assert.ok(wet(2, 2, 21) < wet(2, 2, 12) * 0.05, 'the lake is shut'); assert.ok(wet(1, 1, 21) >= wet(1, 1, 12), 'the river runs on (bare trees hide less of it)');
});

test('bridges and walls have snow on top, at 2x as in the chunk', () => {
  const m = land(), at = s => renderStructures({ ...m.chunkData(2, 2), season: s }, 2).pieces.reduce((n, t) => n + count(t.col, white32), 0); assert.equal(at(12), 0); assert.ok(at(21) > 50, `${at(21)}`);
});

test('what stands there is white on top under snow, at every size, and itself without', () => {
  for (const [name, spr] of [['tree', treeLook(0, 20)], ['house', objectLook('cottage', 0, 0).spr], ['house at 2x', makeSprite(siteName('cottage', 0, 0), 0, 2).spr]]) {
    assert.equal(white(spr, 0), spr); const some = count(white(spr, 0.4).col, white32), all = count(white(spr, 1).col, white32), n = spr.col.filter(c => c).length; assert.ok(all > n * 0.08 && all < n * 0.75 && some < all, `${name}: ${some}, ${all} of ${n}`);
    assert.equal(white(spr, 1), white(spr, 1), 'made once'); assert.equal(white(spr, 1).dep, spr.dep);
  }
  assert.equal(byteOf(1.2, 3), 0); assert.ok(byteOf(1, 9) >> 3 <= 31 && (byteOf(0, 9) & 7) === 5);
});

test('snow never shines at night, and no other ground has its colours', () => {
  const on = new Set(shining().map(s => s[0])); for (const c of [...SNOW, ...ICE]) assert.ok(!on.has(c));
  for (const [g, r] of Object.entries(RAMPS)) if (+g !== GROUND.snow) for (const c of r) assert.ok(!white32.has(c)); for (const s of stages) for (const c of grassAt(s)) assert.ok(!white32.has(c) && !ice32.has(c));
});

test('fields: furrows fill, tall corn looks out', () => {
  const share = h => { let n = 0; for (let k = 0; k < 4000; k++) n += onCell([h, 2, 3], (k * 37) % 911, (k * 61) % 877, 0.8)[1] === 14; return n / 4000; }; assert.ok(share(0) > 0.7 && share(4) < 0.5); const c = [1, 2, 3]; assert.equal(onCell(c, 5, 5, 0), c);
});

test('the map view goes with the year, and without one it is as it was', () => {
  const m = new TileMap(32, 32); m.heights.fill(3); m.setGround(4, 4, GROUND.water); m.setFlags(4, 4, 5); const px = (s, x, y) => [...flatImage(m, s).data.slice((y * 32 + x) * 4, (y * 32 + x) * 4 + 3)], plain = px(undefined, 9, 9);
  assert.deepEqual(px(8, 9, 9), plain); assert.ok(Math.min(...px(21, 9, 9)) > 150); assert.ok(px(21, 4, 4)[0] > px(8, 4, 4)[0] + 40); assert.equal(GRASS.length, 6);
});
