// Buildings in the detailed style (PLAN §75): recipes at every size, streets without two alike side by side, land without its
// buildings and the sprites put over it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, LEVEL_Z } from '../../sim/map.js';
import { VILLAGES } from '../../sim/data.js';
import { BUILDINGS, DRESSES } from '../../models/sites/index.js';
import { KINDS, objectLook, dressOf } from '../../render/objects.js';
import { renderChunk, BARE, ABOVE } from '../../render/terrain.js';
import { makeSprite, siteName } from '../../render/finemake.js';
import { FineSprites } from '../../render/finesprites.js';
import { Buildings } from '../../render/buildings.js';
import { shining, shines, shaded, inShade } from '../../render/light.js';

const LOOKS = { farmhouse: 3, barn: 2, fence: 1, ...Object.fromEntries(Object.entries(VILLAGES.kinds).map(([k, q]) => [k, q.looks])) };
const filled = s => s.col.reduce((n, c) => n + (c ? 1 : 0), 0);
/** What a sprite covers: left, top, right, bottom from its origin. */
const box = s => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < s.col.length; k++) if (s.dep[k] > -Infinity) { const x = k % s.w, y = Math.floor(k / s.w); a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); d = Math.max(d, y + 1); } return [a + s.ox, b + s.oy, c + s.ox, d + s.oy]; };
const level = (objs, z = 3) => { const m = new TileMap(64, 64); m.heights.fill(z); m.setSites(objs, { villages: [], industries: [], farms: [], pastures: [], ponds: [] }); return m; };
const house = (id, x, y, more = {}) => ({ id, kind: 'house', x, y, w: 1, h: 1, rot: 0, z: 3, v: 0, ...more });

test('every kind has a recipe that fills the same place at 1x and 2x, in every dress', () => {
  assert.deepEqual(Object.keys(LOOKS).sort(), Object.keys(BUILDINGS).sort());
  for (const [kind, n] of Object.entries(LOOKS)) for (let v = 0; v < n; v++) for (let d = 0; d < (kind === 'fence' ? 1 : DRESSES); d++) {
    const one = objectLook(kind, v, 0, d).spr, two = makeSprite(siteName(kind, v, d), 0, 2).spr, name = `${kind} ${v} ${d}`;
    const [l, t, r1, b] = box(one), [L, T, R, B] = box(two).map(q => q / 2); assert.ok([l - L, t - T, r1 - R, b - B].every(q => Math.abs(q) <= 2) && -T < ABOVE + 20, `${name}: ${[l, t, r1, b, L, T, R, B]}`);
    const r = filled(two) / filled(one); assert.ok(r > (kind === 'fence' ? 2 : 3) && r < 4.6, `${name}: ${r} times the pixels`);
  }
});

test('4x: the four turns of a house, more pixels again; no two neighbours dressed the same', () => {
  const s = [0, 1, 2, 3].map(k => makeSprite(siteName('house', 0, 0), k, 4)); assert.equal(s[1].th, Math.PI / 2);
  assert.ok(s.every(q => filled(q.spr) > 15 * 700 && q.ground.on.some(Boolean)));
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) assert.ok(dressOf(x, y) !== dressOf(x + 1, y) && dressOf(x, y) !== dressOf(x, y + 1) && dressOf(x, y) < DRESSES);
  const a = objectLook('block', 2, 0, 0).spr.col, b = objectLook('block', 2, 0, 1).spr.col; assert.ok(a.some((c, i) => c !== b[i]));
});

test('windows carry their hours, in the shadow of a hill too', () => {
  const kinds = new Map(shining().map(s => [s[0], s[1]])), spr = makeSprite(siteName('terrace', 0, 0), 0, 2).spr;
  const lit = (h, f = c => c) => spr.col.reduce((n, c) => { const k = kinds.get(c ? f(c) : 0); return n + (k >= 2 && k <= 4 && shines(k, h) ? 1 : 0); }, 0);
  assert.ok(lit(21) > lit(3) && lit(21) > 20 && lit(12) === 0, `${lit(21)} ${lit(3)}`); assert.equal(lit(21, shaded), lit(21)); assert.equal(shaded(0xff336699), inShade(0xff336699));
});

test('a bare image is the land without buildings, works or their shadows, and says who stands in the shade', () => {
  const works = { id: 9, kind: 'sawmill', x: 2, y: 9, w: 8, h: 4, rot: 0, z: 3, v: 0 }, m = level([house(1, 5, 5), works]), none = level([]);
  const bare = renderChunk({ ...m.chunkData(0, 0), bare: true }), want = renderChunk({ ...none.chunkData(0, 0), bare: true });      // (trees and bushes are left out too: trees.test.js)
  assert.deepEqual([bare.w, bare.h], [want.w, want.h]); assert.ok(bare.col.every((c, i) => c === want.col[i])); assert.deepEqual(bare.shade, []); assert.equal(renderChunk(m.chunkData(0, 0)).shade, undefined);
  const hill = level([house(1, 8, 8)]); for (let y = 0; y <= 64; y++) for (let x = 0; x <= 64; x++) if (x < 8 || y < 8) hill.heights[y * hill.vw + x] = 20;
  assert.deepEqual(renderChunk({ ...hill.chunkData(0, 0), bare: true }).shade, [`house,${8.5 * 16},${8.5 * 16}`]);
  assert.ok(BARE > 2);
});

test('a chunk waits for all its sprites: those for 2x first, then those for 4x; an edit is noticed', () => {
  const asked = [], worker = { postMessage: q => asked.push(q) }, sprites = new FineSprites({ worker, budgetMB: 40 });
  const answer = () => { const q = asked.at(-1); worker.onmessage({ data: { ...q, made: makeSprite(q.name, q.k, q.S), ms: 1 } }); };
  const m = level([house(1, 5, 5), house(2, 7, 5, { kind: 'cottage', v: 2 }), { id: 3, kind: 'fence', x: 9, y: 9, w: 2, h: 2, rot: 0, z: 0, v: 0 }]), B = new Buildings(m, sprites);
  assert.equal(B.thingsIn(0, 0).length, 10); assert.equal(B.thingsIn(0, 0).at(-1).Z, 3 * LEVEL_Z); assert.equal(B.ready(1, 1), false);
  worker.onmessage({ data: { ready: true } }); B.ask([[0, 0]], 4, 88, 88); assert.equal(asked.length, 1); assert.ok(asked[0].S === 2 && asked[0].name.startsWith('@house'), 'the nearest first');
  for (let i = 0; i < 4; i++) { assert.equal(B.ready(0, 0), false); answer(); } assert.equal(B.ready(0, 0), true); assert.equal(B.best(B.thingsIn(0, 0)[0], 4).S, 2);
  B.ask([[0, 0]], 4, 88, 88); assert.ok(B.waiting && asked.at(-1).S === 4); answer(); assert.ok(sprites.made.size >= 5);
  m.setSites([house(1, 5, 5)], m.sites); m.setCorner(30, 30, 4); m.setCorner(5, 5, 4); assert.equal(B.thingsIn(0, 0).length, 1);
});
