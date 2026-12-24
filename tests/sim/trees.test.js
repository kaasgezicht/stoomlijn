// Trees and undergrowth (V12a, PLAN §81): their kinds follow from the land, their number stays the map's, they fit, and the finer layer shows them right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { GEN_VERSION, PRESETS } from '../../sim/gen/params.js';
import { treesOf } from '../../sim/gen/forest.js';
import { FLAG, GROUND, CHUNK, TILE } from '../../sim/map.js';
import { treesIn, bushesIn, plantsIn, ROCK } from '../../render/trees.js';
import { renderChunk } from '../../render/terrain.js';
import { LOOKS, nameOf } from '../../models/scenery/looks.js';
import { LEAVES, leafRamp } from '../../models/scenery/leaves.js';
import { makeSprite, turnsOf } from '../../render/finemake.js';
import { Greenery, plantName, scroll } from '../../render/greenery.js';

const map = generate(256, 'trees', { v: GEN_VERSION, ...PRESETS.continent }), data = []; for (let cy = 0; cy < map.ch; cy += 2) for (let cx = 0; cx < map.cw; cx++) data.push(map.chunkData(cx, cy));

test('as many trees are drawn as the map has, wherever it has them, and drawing changes nothing in it', () => {
  const before = map.hash();
  for (const d of data) {
    const n = new Map(); for (const t of treesIn(d, 0)) if (t.id < ROCK) n.set(`${t.i},${t.j}`, (n.get(`${t.i},${t.j}`) || 0) + 1);
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) assert.equal(n.get(`${i},${j}`) || 0, treesOf(map.flagsAt(d.x0 + i, d.y0 + j)).count);
  }
  assert.equal(map.hash(), before);
});

test('neighbouring chunks agree about what stands where, and the same map gives the same again', () => {
  const a = plantsIn(map.chunkData(5, 6), 2), b = plantsIn(map.chunkData(6, 6), 2), key = t => [t.X, t.Y, t.Z, t.id].join(), in2 = x0 => t => t.X >= 6 * 256 - 32 && t.X < 6 * 256 + 32 && t.Y >= 6 * 256 && t.Y < 7 * 256;
  assert.deepEqual(a.filter(in2()).map(key).sort(), b.filter(in2()).map(key).sort()); assert.deepEqual(plantsIn(map.chunkData(5, 6), 2), a);
});

test('kinds suit the land: willows and reeds by water, oaks in the open, every kind somewhere; undergrowth keeps to free grass', () => {
  const seen = {}, dry = { willow: 0, reed: 0 }; let wet = 0;
  for (const d of data) for (const t of [...treesIn(d, 0), ...bushesIn(d, 0)]) if (t.id < ROCK) {
    const name = nameOf(t.id), x = d.x0 + t.i, y = d.y0 + t.j; seen[name] = (seen[name] || 0) + 1;
    if (name in dry) { let near = false; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (map.inside(x + p, y + q) && map.groundAt(x + p, y + q) === GROUND.water) near = true; if (near) wet++; else dry[name]++; }
  }
  assert.deepEqual(dry, { willow: 0, reed: 0 }); assert.ok(wet > 20);
  for (const n of ['oak', 'beech', 'birch', 'poplar', 'willow', 'chestnut', 'pine', 'spruce', 'larch', 'dead', 'bramble', 'gorse', 'fern', 'reed', 'sapling', 'stump', 'log', 'may']) assert.ok(seen[n] > 0, `${n} grows somewhere (${JSON.stringify(seen)})`);
  for (const d of data) for (const t of bushesIn(d, 0)) { const f = map.flagsAt(d.x0 + t.i, d.y0 + t.j); assert.equal(map.groundAt(d.x0 + t.i, d.y0 + t.j), GROUND.grass); assert.ok(!(f & (FLAG.water | FLAG.site | FLAG.built))); }
});

test('undergrowth gives way to track', () => {
  const d = data.find(d => bushesIn(d, 0).length > 5), t = bushesIn(d, 0)[0], pad = 3, an = CHUNK + 2 * pad, bits = new Uint16Array(an * an); bits[(t.j + pad) * an + t.i + pad] = 1;
  assert.ok(!bushesIn({ ...d, track: { pad, an, bits } }, 0).some(b => b.i === t.i && b.j === t.j));
});

test('every look fits the images, stands on its foot and is the same shape at 1x and 2x', () => {
  for (let id = 0; id < LOOKS.length; id++) {
    const s = makeSprite(plantName(id), 0, 1).spr, name = nameOf(id); assert.ok(-s.oy <= 41 && s.oy + s.h <= 13, `${name} height ${-s.oy}, below ${s.oy + s.h}`); assert.ok(-s.ox <= 18 && s.ox + s.w <= 18, `${name} ${id} width ${s.ox} ${s.ox + s.w}`);
    if (id % 5) continue; const [one, two] = [1, 2].map(S => makeSprite(plantName(id), 0, S).spr); assert.ok(Math.abs(two.h / 2 - one.h) < 4 && Math.abs(two.w / 2 - one.w) < 4, `${name}: ${two.w / 2} x ${two.h / 2} against ${one.w} x ${one.h}`);
  }
  assert.equal(turnsOf(plantName(3), 4), 1); assert.equal(LEAVES.summer.oak.length, 7); assert.equal(leafRamp('oak', 'winter'), LEAVES.summer.oak, 'a season without colours keeps the summer ones');
});

test('a chunk image says what grows there; the bare one leaves it out but keeps its shadow', () => {
  const d = data.find(d => treesIn(d, 0).filter(t => t.id < ROCK).length > 60), full = renderChunk(d), bare = renderChunk({ ...d, bare: true }), n = plantsIn(d, 0).length;      // rocks too (V12c)
  assert.equal(full.plants.length, 5 * n); assert.deepEqual(full.plants, bare.plants); assert.ok(bare.dep.reduce((a, v) => a + (v > -Infinity ? v : 0), 0) < full.dep.reduce((a, v) => a + (v > -Infinity ? v : 0), 0));
});

test('the layer moved along with the view is the same as one drawn anew', () => {
  const a = Uint32Array.from({ length: 12 }, (_, i) => i + 1); scroll(a, 4, 3, 1, -1, 0); assert.deepEqual([...a], [0, 0, 0, 0, 2, 3, 4, 0, 6, 7, 8, 0]);
  const d = data.find(d => treesIn(d, 0).length > 200), img = renderChunk({ ...d, bare: true }), made = new Map(), sprites = { exact: (n, k, S) => { const key = `${n} ${S}`; if (!made.has(key)) made.set(key, { ...makeSprite(n, 0, S), S }); return made.get(key); } };
  const chunks = { cache: new Map([[`${d.cx},${d.cy},0`, { img }]]), constructor: { chunkRect: () => [-1e9, -1e9, 1e9, 1e9] } }, bare = new Map([[`${d.cx},${d.cy}`, img]]), W = 300, H = 200, frame = () => ({ W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H).fill(-Infinity) });
  const moved = new Greenery(chunks, sprites); assert.ok(moved.ready(d.cx, d.cy)); let x = img.x + 160, y = img.y + 90, edge = 0, whole = 0;
  for (const [dx, dy] of [[0, 0], [7, 0], [-3, 5], [0, -9], [12, 4]]) {
    x += dx; y += dy; const f = frame(), g = frame(), was = moved.drawn; moved.draw(f, 2, x, y, bare); const cost = moved.drawn - was, fresh = new Greenery(chunks, sprites); fresh.draw(g, 2, x, y, bare); assert.deepEqual(f.FB, g.FB); assert.ok(f.FB.some(c => c)); if (!dx !== !dy) { edge += cost; whole += fresh.drawn; }
  }
  assert.ok(edge < whole * 0.8, `only the edge is drawn (${edge} of ${whole})`);
});
