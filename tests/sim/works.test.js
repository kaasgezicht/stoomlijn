// The five works in the detailed style (PLAN §77): parts with their own tiles, that fill the same place at every size, stay on their
// site and clear of the track, and are drawn once wherever chunks meet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, TILE, CHUNK } from '../../sim/map.js';
import { SITES, PARTS } from '../../models/sites/works/index.js';
import { STACKS, MINE, WHEEL_Z } from '../../models/bulk/layout.js';
import { KINDS, thingsOf } from '../../render/objects.js';
import { makeSprite, siteName, bytesOf } from '../../render/finemake.js';
import { Buildings, idOf } from '../../render/buildings.js';

const box = ({ w, h, ox, oy, col }, S) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < col.length; i++) if (col[i]) { const x = i % w, y = Math.floor(i / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } return [(x0 + ox) / S, (y0 + oy) / S, (x1 + ox) / S, (y1 + oy) / S]; };
const at = (kind, rot, x = 4, y = 4) => { const { len, depth } = SITES[kind]; return { id: 1, kind, x, y, w: rot & 1 ? depth : len, h: rot & 1 ? len : depth, rot, z: 0, v: 0 }; };

test('every part fills the same place at 1x and 2x, in both turns, and weighs little', () => {
  let mb = 0;
  for (const name of Object.keys(PARTS)) for (const k of [0, 3]) {
    const one = makeSprite(siteName(name, 0, 0), k, 1).spr, two = makeSprite(siteName(name, 0, 0), k, 2), a = box(one, 1), b = box(two.spr, 2);
    assert.ok(a.every((v, i) => Math.abs(v - b[i]) <= 2), `${name} ${k}: ${a} and ${b}`); mb += bytesOf(two) / 1e6;
  }
  assert.ok(mb < 8, `${mb.toFixed(1)} MB for all of them at 2x`);
});

test('everything stands on its site, and the track in front of it stays free', () => {
  for (const [kind, { len, depth, parts }] of Object.entries(SITES)) for (const [part, [recipe, i, j, l, d]] of Object.entries(parts)) {
    assert.ok(i >= 0 && j >= 0 && i + l <= len && j + d <= depth, `${kind}.${part}: its tiles`);
    for (const S of [1, 2]) for (const { b } of recipe(S)) assert.ok(b[0] >= -len * 8 - 2 && b[3] <= len * 8 + 2 && b[1] >= -depth * 8 - 2 && b[4] <= depth * 8 - TILE - 5, `${kind}.${part}: ${b.map(Math.round)}`);
  }
});

test('the parts of a works lie where its site has them, in every turn', () => {
  for (const kind of Object.keys(SITES)) for (const rot of [0, 1, 2, 3]) {
    const o = at(kind, rot), list = thingsOf(o, () => 0); assert.equal(list.length, KINDS[kind].parts.length); assert.equal(new Set(list.map(idOf)).size, list.length, 'told apart');
    for (const t of list) { const K = KINDS[t.kind], w = rot & 1 ? K.depth : K.len, h = rot & 1 ? K.len : K.depth; assert.ok(t.fx >= o.x && t.fy >= o.y && t.fx + w <= o.x + o.w && t.fy + h <= o.y + o.h, `${t.kind} ${rot}`); assert.deepEqual([t.X, t.Y], [(t.fx + w / 2) * TILE, (t.fy + h / 2) * TILE]); }
  }
  const [a, b] = [0, 3].map(r => thingsOf(at('factory', r), () => 0).find(t => t.kind === 'factory.stoves')); assert.ok(a.fx === 4 && a.fy === 4 && b.fx === 4 && b.fy === 11, 'turned as the sites are: (x, y) to (y, -x)');
});

test('chimneys end where the smoke comes out, the wheels turn on top of the headframe', () => {
  const top = (kind, part, x, y) => Math.max(...SITES[kind].parts[part][0](2).filter(({ b }) => x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4]).map(({ b }) => b[5]));
  const [cx, cy, cz] = STACKS.coalmine[0]; assert.ok(Math.abs(top('coalmine', 'boilers', cx, cy) - cz) < 1.5);
  STACKS.factory.forEach(([x, y, z], i) => assert.ok(Math.abs(top('factory', i ? 'stackB' : 'stackA', x, y) - z) < 1.5));
  const { x, y } = MINE.coalmine.shaft; assert.ok(Math.abs(top('coalmine', 'headframe', x, y) - WHEEL_Z) < 1);
});

test('a chunk that only gets the shadow of a works goes over with it, so the shadow falls once', () => {
  const map = new TileMap(4 * CHUNK, 4 * CHUNK); map.setSites([at('coalmine', 0, CHUNK - 8, 8)], { villages: [], industries: [], farms: [], pastures: [], ponds: [] });
  const B = new Buildings(map, { exact: () => null, dispose() {} }), names = (x, y) => B.thingsIn(x, y).map(t => t.kind);
  assert.equal(names(0, 0).length, 6); assert.ok(names(1, 0).includes('coalmine.hopper') && !names(1, 0).includes('coalmine.winder')); assert.deepEqual(names(2, 0), []);
});
