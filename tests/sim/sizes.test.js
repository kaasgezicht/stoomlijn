// Buildings, stations, machines and trees are as large at every zoom (PLAN §87; engines, wagons and farm machines: fine.test.js), and
// between two zooms nothing is drawn at another size than the frame it lies in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MapView } from '../../render/mapview.js';
import { standIn, layOther } from '../../render/standin.js';
import { partFor, covers } from '../../render/fade.js';
const { everything, offBy } = await import('../../tools/sizes.js');
const { shrink, smaller } = await import('../../render/lod.js');
const { FineSprites } = await import('../../render/finesprites.js');
const { Camera, CLOSE } = await import('../../render/camera.js');
const { stationPart } = await import('../../render/stationparts.js');
const { TileMap } = await import('../../sim/map.js');

test('what stands has one outline at 1x, 2x and 4x, to within a unit and the line round it', () => {
  // that line is a pixel: a unit at 1x, a half at 2x, a quarter at 4x (which takes long to make: one model in four)
  let n = 0; for (const q of everything([0], false)) {
    const one = offBy(q, [2, 1]); assert.ok(one.off[1] <= 1.5, `${q.name}, 2x and 1x: ${JSON.stringify(one.b)}`);
    if (n++ % 4 === 0) { const { off, b } = offBy(q, [4, 2, 1]); assert.ok(off[1] <= 1 && off[2] <= 1.75, `${q.name}: ${JSON.stringify(b)}`); }
  }
  assert.ok(n > 100, `${n} models`);
});

test('between two zooms the finer picture stays down to 0.62 of its size, covers the screen all the way, and sprites are chosen for it', () => {
  const c = new Camera(new TileMap(128, 128), 400, 700); c.lookAtTile(60, 60, 1); assert.equal(c.res, 1);
  for (const [vis, res] of [[4, 4], [3.9, 4], [2.5, 4], [2.45, 2], [2, 2], [1.99, 2], [1.25, 2], [1.2, 1], [1, 1], [0.99, 1], [0.6, 0.5], [0.5, 0.5], [0.3, 0.25], [0.2, 0.25]]) { c.vis = vis; c.zoom = c.renderStep(); assert.equal(c.res, res, `${vis}`); assert.equal(c.frameRect().scale, res); }
  for (let v = 4; v > 0.126; v *= 0.985) { c.vis = v; c.zoom = c.renderStep(); c.free = true; const r = c.frameRect(), p = partFor(c, r); assert.ok(covers(p, r), `covered at ${v}: ${p} of ${r.fw} x ${r.fh}`); p.forEach((q, i) => assert.ok(Math.abs(q - r.src[i]) < 0.6, `the same part at ${v}`)); }
  c.zoom = 1; c.snap(); c.pinchStart(200, 350); let last = 0; for (let k = 0; k <= 60; k++) { c.pinchMove(1 + k / 20, 200, 350); const r = c.frameRect(), shown = c.W / r.src[2] / (r.scale > 1 ? 1 : r.scale === 1 ? 1 : 1 / r.scale); assert.ok(shown >= last && shown - last < 0.06 + (k ? 0 : 9), `evenly: ${last} to ${shown}`); last = shown; }
  assert.equal(c.zoom, CLOSE);
  c.pinchEnd(); const no = { left: 0, right: 0, up: 0, down: 0 }, mid = () => c.middle(c.x / 2 + c.y, c.y - c.x / 2, 0), pan = (d, n) => { for (let i = 0; i < n; i++) { c.pan(d * c.vis, 0); c.update(1 / 60, no); } };
  pan(0, 40); assert.ok(c.calm && mid() && !c.middle(c.x / 2 + c.y + 200, c.y - c.x / 2, 0), 'at rest: what lies in the middle'); pan(12, 5); assert.ok(!c.calm && !mid(), 'not on a fast move'); pan(2, 40); assert.ok(c.calm, 'following a train');
  const m = S => ({ S, spr: { w: 9 * S, h: 9 * S }, ground: {} }), atlas = { close: { part: (n, th, S) => m(S) }, sprite: () => ({ w: 9, h: 9 }) };
  for (const res of [4, 2, 1]) assert.equal(stationPart(atlas, { name: 'x', th: 0 }, res).S, res);
});

test('sizes either side are made ahead: after what is on the screen, and not when memory runs short', () => {
  const sent = [], w = { postMessage: m => sent.push(m) }, f = new FineSprites({ worker: w }), wants = () => [...f.want.values()].map(q => [q.name, q.S, q.prio]);
  f.ahead('loco.express', 0, 1); assert.deepEqual(wants(), [['loco.express', 2, 5]]); f.get('loco.mixed', 0, 2); w.onmessage({ data: { ready: true } }); assert.equal(sent[0].name, 'loco.mixed', 'first what shows');
  f.want.clear(); f.ahead('loco.express', 0, 2); f.ahead('loco.express', 0, 4); assert.deepEqual(wants().map(q => q[1]), [4, 2]);
  f.ask('loco.mixed', 1, 0, 2); f.hurry(); assert.deepEqual(wants().map(q => q[0]), ['loco.mixed'], 'the view moves on: only what shows');
  f.ask('loco.goods', 2, 5, 2); for (let i = 0; i < 40; i++) f.frame(true); assert.deepEqual(wants().map(q => q[0]), ['loco.mixed'], 'at 1x what the store asked for stays');
  for (let i = 0; i < 40; i++) f.frame(); assert.equal(wants().length, 0);
  f.want.clear(); f.bytes = f.budget * 0.7; f.ahead('loco.express', 0, 1); f.ahead('no.such', 0, 1); assert.equal(f.want.size, 0);
  const g = new FineSprites({ worker: w }); assert.deepEqual(g.shown('loco.express', 0, 1), { made: null, fine: null, two: null }); assert.equal(g.want.size, 0, 'at 1x the baked one');
});

test('a sprite made smaller: half covered counts, its foot stays, no new colours', () => {
  const s = { w: 4, h: 2, ox: -2, oy: -2, col: Uint32Array.of(1, 1, 2, 0, 1, 9, 0, 0), dep: Float32Array.of(5, 6, 7, -Infinity, 5, 5, -Infinity, -Infinity) }, m = shrink(s, 2);
  assert.deepEqual([m.w, m.h, m.ox, m.oy, [...m.col], [...m.dep]], [2, 1, -1, -1, [1, 0], [6, -Infinity]]); assert.equal(smaller(s, 2), smaller(s, 2));
});

test('an image of another size stands in for one that is not there', () => {
  const im = (w, h, x, y) => ({ w, h, x, y, col: Uint32Array.from({ length: w * h }, (_, k) => k + 1), dep: new Float32Array(w * h).fill(5), rows: Int16Array.from({ length: 2 * h }, (_, i) => (i % 2 ? w : 0)) });
  const f = () => ({ W: 4, H: 4, FB: new Uint32Array(16), FD: new Float32Array(16).fill(-Infinity) }), a = f(), b = f(), c = f();
  layOther(a, im(2, 2, 5, 5), 1, 0, 10, 10, null); assert.deepEqual([...a.FB], [1, 1, 2, 2, 1, 1, 2, 2, 3, 3, 4, 4, 3, 3, 4, 4]);
  layOther(b, im(8, 8, 20, 20), 0, 1, 10, 10, null); assert.deepEqual([...b.FB], [1, 3, 5, 7, 17, 19, 21, 23, 33, 35, 37, 39, 49, 51, 53, 55]);
  c.FD.fill(9); layOther(c, im(2, 2, 5, 5), 1, 0, 10, 10, null); assert.ok(c.FB.every(v => !v), 'only where it is nearest');
  const have = { 0: 'fine', 2: 'far' }; assert.deepEqual(standIn(L => have[L], 1), ['far', 2]); assert.deepEqual(standIn(L => ({ 0: 'fine' })[L], 2), ['fine', 0]); assert.equal(standIn(() => null, 1), null);
});

test('where a picture shown smaller takes too long, the coarser one takes over sooner; one slow picture does nothing', () => {
  const c = new Camera(new TileMap(128, 128), 400, 700); c.vis = 1.3; assert.equal(c.res, 2); for (let i = 0; i < 100; i++) c.easier(i % 3 ? 8 : 60); assert.equal(c.res, 2);
  for (let i = 0; i < 41; i++) c.easier(40); assert.equal(c.res, 1); c.vis = 1.9; assert.equal(c.res, 2); for (let i = 0; i < 400; i++) c.easier(40); assert.ok(c.least < 1); c.vis = 2; assert.equal(c.res, 2);
});

test('where land is still being drawn the map shows its colours, at the right place, and only there', () => {
  const map = new TileMap(64, 64), v = new MapView(map), W = 40, H = 30; v.px = { W: 130, H: 100, d: Uint32Array.from({ length: 13000 }, (_, i) => i + 1) }; v.q = 1 / 16; v.ox = 64 * 16; v.oy = 512;
  for (const k of [1, 2, 4]) {
    const f = { W, H, FB: new Uint32Array(W * H).fill(7), FD: new Float32Array(W * H).fill(-Infinity) }; f.FD[5] = 3; v.under(f, -20, 100, k); assert.equal(f.FB[5], 7, 'land that is there stays');
    for (const [x, y] of [[0, 0], [39, 29], [17, 8]]) assert.equal(f.FB[y * W + x], Math.floor(((y + 100) * k + 512) / 16) * 130 + Math.floor(((x - 20) * k + 1024) / 16) + 1, `${k}: ${x}, ${y}`);
  }
  const f = { W, H, FB: new Uint32Array(W * H).fill(7), FD: new Float32Array(W * H).fill(-Infinity) }; v.under(f, -5000, 0, 1); assert.ok(f.FB.every(c => c === 7), 'outside the map nothing');
});
