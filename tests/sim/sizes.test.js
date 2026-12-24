// Buildings, stations, machines and trees are as large at every zoom (PLAN §87; engines, wagons and farm machines: fine.test.js), and
// between two zooms nothing is drawn at another size than the frame it lies in.
import test from 'node:test';
import assert from 'node:assert/strict';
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

test('between two zooms the frame has the lower step, and sprites are chosen for that', () => {
  const c = new Camera(new TileMap(128, 128), 400, 700); c.lookAtTile(60, 60, 1); assert.equal(c.res, 1);
  for (const [vis, res] of [[4, 4], [3.9, 2], [2.01, 2], [2, 2], [1.99, 1], [1, 1], [0.99, 0.5], [0.3, 0.25]]) { c.vis = vis; c.zoom = c.renderStep(); assert.equal(c.res, res, `${vis}`); assert.equal(c.frameRect().scale, res); }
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
