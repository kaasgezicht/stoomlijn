// Buildings in the terrain chunks (B3): every pixel belongs to a footprint tile, buildings
// across chunk edges join without seams, and nothing pokes out of a chunk image.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, TILE } from '../../sim/map.js';
import { renderChunk, ABOVE, SIDE } from '../../render/terrain.js';
import { KINDS, objectLook, kindHeight } from '../../render/objects.js';
import { VILLAGES } from '../../sim/data.js';
import { herds, animalAt } from '../../render/animals.js';
import { seamCheck } from './chunkcheck.js';

const VARIANTS = { farmhouse: 3, barn: 2, ...Object.fromEntries(Object.entries(VILLAGES.kinds).map(([k, q]) => [k, q.looks])) };

test('every building fits the chunk images: height under ABOVE, pixels near their own tile', () => {
  for (const kind of Object.keys(KINDS).filter(k => !KINDS[k].parts)) for (let v = 0; v < (VARIANTS[kind] || 1); v++) for (const rot of [0, 1, 2, 3]) {
    const L = objectLook(kind, v, rot), s = L.spr;
    assert.ok(kindHeight(kind, v) < ABOVE - 2, `${kind} is ${kindHeight(kind, v)} high`);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const k = y * s.w + x;
      if (s.dep[k] === -Infinity) continue;
      const t = L.own[k];
      assert.ok(t >= 0 && t < L.w * L.h, `${kind} pixel without a tile`);
      // the owner tile's diamond (relative to the footprint middle) spans screen x from X - Y - 16 to X - Y + 16
      const i = t % L.w, j = Math.floor(t / L.w), X = (i + 0.5 - L.w / 2) * TILE, Y = (j + 0.5 - L.h / 2) * TILE;
      assert.ok(Math.abs(x + s.ox - (X - Y)) <= TILE + SIDE, `${kind} rot ${rot}: pixel ${x},${y} is far from its tile`);
    }
  }
});

test('buildings across chunk edges: four chunks drawn separately equal one big chunk', () => {
  const m = new TileMap(64, 64);
  for (let i = 0; i < m.heights.length; i++) m.heights[i] = 2 + ((i % 65) > 30 ? 1 : 0);
  for (let y = 10; y <= 22; y++) for (let x = 8; x <= 24; x++) m.heights[y * m.vw + x] = 3;     // a level yard over the edges
  const objs = [
    { id: 0, kind: 'factory', x: 10, y: 13, w: 10, h: 4, rot: 0, z: 3, v: 0 },
    { id: 1, kind: 'coalmine', x: 13, y: 4, w: 4, h: 8, rot: 3, z: 3, v: 0 },
    { id: 2, kind: 'cottage', x: 15, y: 18, w: 1, h: 1, rot: 1, z: 3, v: 2 },
    { id: 3, kind: 'fence', x: 20, y: 14, w: 4, h: 4, rot: 0, z: 0, v: 0 },
  ];
  m.setSites(objs, { villages: [], industries: [], farms: [], pastures: [], ponds: [] });
  const r = seamCheck(m, 0, 0);
  assert.equal(r.diff, 0, `${r.diff} of ${r.cmp} pixels differ`);
  // and the buildings are really there: the factory's chimney top shows above the land
  const img = renderChunk(m.chunkData(1, 0)), base = renderChunk({ ...m.chunkData(1, 0), objs: [] });
  let more = 0; for (const d of img.dep) if (d !== -Infinity) more++;
  let less = 0; for (const d of base.dep) if (d !== -Infinity) less++;
  assert.ok(more > less + 200, `buildings add pixels (${more} vs ${less})`);
});

test('animals stay in their zones and move with time only', () => {
  const m = new TileMap(64, 64);
  for (let i = 0; i < m.heights.length; i++) m.heights[i] = 2;
  m.setSites([], { villages: [{ x: 20, y: 20, w: 14, h: 14, cx: 27, cy: 27 }], industries: [], farms: [], pastures: [[4, 4, 4, 4], [16, 4, 4, 4]], ponds: [[40, 40, 2, 2]] });
  const list = herds(m), kinds = new Set(list.map(a => a.kind));
  assert.deepEqual([...kinds].sort(), ['cow', 'duck', 'rabbit', 'sheep']);
  for (const a of list) for (let t = 0; t < 120; t += 0.7) {
    const p = animalAt(a, t), [x0, y0, x1, y1] = a.zone;
    assert.ok(p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1, `${a.kind} ${a.id} left its zone at t=${t}`);
    assert.deepEqual(animalAt(a, t), p, 'same time, same place');
  }
  const a = list[0], moved = [0, 3, 6, 9, 12, 15].map(t => animalAt(a, t)).filter((p, i, all) => i && (p.X !== all[i - 1].X || p.Y !== all[i - 1].Y));
  assert.ok(moved.length >= 2, 'a sheep wanders');
});
