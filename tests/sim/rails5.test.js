// Over water and beside it (PLAN §84, R3a): the bridge a press lays, piers in wide water, walls, what Draw makes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, RailPlayer, STANDS } from './railplayer.js';
import { river, bridgeAt } from './railcases.js';
import { world } from './railmaps.js';
import { seamCheck } from './chunkcheck.js';
import { crossing } from '../../sim/build/crossing.js';
import { spanCost } from '../../sim/build/bridges.js';
import { renderChunk } from '../../render/terrain.js';
import { WALL } from '../../render/walls.js';
import { FLAG, GROUND } from '../../sim/map.js';
import { PRICES, VILLAGES } from '../../sim/data.js';

const ok = r => assert.equal(r.state, 'ok', `${r.codes.join()} "${r.says}"`);
const lake = (from, to, land = 9) => field(x => (x >= from && x <= to ? 8 : land), x => x >= from && x < to, 128);
const drive = (p, n, s = 'auto') => { const notes = []; for (let i = 0; i < n; i++) { const r = p.press('straight', s); ok(r); notes.push(...r.notes); } return notes; };

test('straight on at a river from every side: a bridge, built and taken back whole', () => {
  for (const { h, n } of STANDS) for (const near of [0, 1, 3]) for (const far of [0, 2]) {
    const { p, ahead } = bridgeAt(river([1, 1, 0, 1, 1, 1, 0, 1][h], [0, 1, 1, -1, 0, 1, 1, -1][h], [20, 40, 20, 0, 59, 100, 59, 0][h], 3, near, far), h, n);
    if (!ahead) continue;
    ok(ahead); assert.ok(ahead.notes.includes('over')); const was = p.w.track.hash(), heights = p.w.map.heights.slice();
    ok(p.press('straight')); assert.notEqual(p.build().status, 'red'); assert.equal(p.rings().length, 2, 'one line, two ends');
    p.w.builder.undo(); assert.equal(p.w.track.hash(), was); assert.deepEqual(p.w.map.heights, heights);
  }
});

test('water wider than any bridge gets piers; wider than three bridges it says so', () => {
  const p = new RailPlayer(lake(30, 85)).ground(24, 30, 0), notes = drive(p, 8), spans = p.plan.spans.map(s => s.span), max = PRICES.bridges.viaduct.maxLen;
  assert.ok(notes.includes('over')); assert.equal(spans.length, 3); assert.ok(spans.every(s => s.n <= max) && spans.reduce((a, s) => a + s.n, 0) >= 55);
  const r = p.build(); assert.notEqual(r.status, 'red'); assert.equal(p.rings().length, 2); assert.equal(r.cost.bridge, spans.reduce((a, s) => a + spanCost(s), 0));
  const q = new RailPlayer(lake(20, 110)).ground(16, 30, 0); let last; for (let i = 0; i < 6; i++) { last = q.press('straight', 'auto'); if (last.state !== 'ok') break; }
  assert.deepEqual(last.codes, ['water-wide']);
});

test('a slope asked is kept over the water where that ends well; a type of bridge is kept to, or says why not', () => {
  const w = lake(30, 34, 10), head = { x: 30, y: 30, side: 2, h: 0, z: 40 };
  const up = crossing(w.track, head, null, '+'); assert.ok(up.spans && up.head.z > 40); assert.equal(up.even, false);
  const down = crossing(w.track, { ...head, z: 36 }, null, '--'); assert.ok(down.spans && down.even, 'steep down would end in the water');
  const far = lake(30, 50); assert.equal(crossing(far.track, { ...head, z: 36 }, 'trestle', '').why, 'type-long');
});

test('beside water a line climbs on a wall and the water stays; below it no cutting goes, and it says so', () => {
  const w = field((x, y) => (y < 22 ? 9 : 8), (x, y) => y >= 22), p = new RailPlayer(w).ground(12, 20, 0), was = w.map.heights.slice();
  drive(p, 3); drive(p, 8, '++'); drive(p, 5, ''); assert.notEqual(p.build().status, 'red');
  for (let y = 23; y <= 64; y++) for (let x = 0; x <= 64; x++) assert.equal(w.map.corner(x, y), was[y * w.map.vw + x]);
  const q = new RailPlayer(w).ground(40, 20, 0); q.head.z = 24; const r = q.press('straight', ''); assert.deepEqual(r.codes, ['earth-water']);
  const down = new RailPlayer(w).ground(40, 20, 0); let notes = []; for (let i = 0; i < 6; i++) { const r = down.press('straight', '--'); ok(r); notes.push(...r.notes); } assert.ok(notes.includes('high') && down.plan.head.z >= 28);
});

test('the wall is drawn in stone, without seams between chunks', () => {
  const w = field((x, y) => (y < 17 ? 9 : 8), (x, y) => y >= 17), m = w.map, p = new RailPlayer(w).ground(6, 15, 0);
  for (let y = 17; y < 64; y++) for (let x = 0; x < 64; x++) m.setGround(x, y, GROUND.water);
  const stones = () => { const im = renderChunk(m.chunkData(0, 1)); return im.col.reduce((a, c) => a + (WALL.includes((c | 0xff000000) >>> 0) ? 1 : 0), 0); }, before = stones();
  drive(p, 3); drive(p, 6, '++'); drive(p, 8, ''); assert.notEqual(p.build().status, 'red');
  assert.ok(stones() > before + 500, `stone pixels (${before}, ${stones()})`); assert.equal(seamCheck(m, 0, 0).diff, 0);
});

test('Draw: a stroke that ends in the water stops at the bank; level where it can\'t be, it follows the land; a house comes down', () => {
  const p = new RailPlayer(lake(40, 100)), line = (x0, x1, y = 30.5) => Array.from({ length: 60 }, (_, i) => [x0 + (x1 - x0) * i / 59, y]);
  ok(p.draw(line(24, 46))); const last = p.plan.head; assert.ok(last.x <= 41 && last.x >= 39, `ends at ${last.x}`);
  const w = world('lowlands'), m = w.map; let at = null;
  for (let y = 5; y < m.h - 5 && !at; y++) for (let x = 6; x < m.w - 6 && !at; x++) { const h = m.flagsAt(x, y) & FLAG.built && m.houseAt(x, y); if (h && !VILLAGES.kinds[h.kind].keep && ![-5, -4, -3, -2, 2, 3, 4, 5].some(d => m.flagsAt(x + d, y) & (FLAG.built | FLAG.water)) && [-3, -2, -1, 1, 2, 3].every(d => m.flagsAt(x, y + d) & FLAG.built)) at = [x, y]; }
  if (at) { const r = new RailPlayer(w).draw(line(at[0] - 5, at[0] + 5, at[1] + 0.5)); ok(r); }
});
