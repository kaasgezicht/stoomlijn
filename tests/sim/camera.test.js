// Camera: smooth zoom ends on crisp steps, pinch settles on the nearest step,
// the point under the cursor stays put, and a released drag glides to a stop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { Camera, ZOOMS } from '../../render/camera.js';

const keys = { left: 0, right: 0, up: 0, down: 0 };
const cam = () => { const c = new Camera(new TileMap(256, 256), 640, 360); c.lookAtTile(128, 128, 1); return c; };
const run = (c, ms) => { for (let t = 0; t < ms; t += 16) c.update(0.016, keys); };

test('a zoom step animates and ends exactly on the step scale', () => {
  const c = cam();
  c.step(1);
  assert.ok(c.zooming);
  run(c, 100);
  assert.ok(c.vis < 1 && c.vis > 0.5, `mid-animation scale ${c.vis}`);
  run(c, 300);
  assert.equal(c.zooming, false);
  assert.equal(c.vis, 0.5);
  assert.equal(ZOOMS[c.zoom].name, '1/2');
});

test('the world point under the cursor stays under it while zooming', () => {
  const c = cam();
  const before = c.toWorld(500, 100);
  c.step(-1, 500, 100);
  for (let i = 0; i < 20; i++) {
    c.update(0.016, keys);
    const now = c.toWorld(500, 100);
    assert.ok(Math.abs(now[0] - before[0]) < 1e-6 && Math.abs(now[1] - before[1]) < 1e-6);
  }
});

test('the drawn step is never more zoomed in than the shown scale (no gaps at the edges)', () => {
  const c = cam();
  for (const v of [2, 1.7, 1, 0.8, 0.5, 0.3, 0.25]) {
    c.vis = v; c.pinch = { start: 1, anchor: [0, 0, 0, 0] };
    assert.ok(ZOOMS[c.renderStep()].scale <= v + 1e-9, `vis ${v}`);
  }
});

test('pinch follows the fingers, then settles on the nearest step', () => {
  const c = cam();
  c.pinchStart(320, 180);
  c.pinchMove(1.3, 320, 180);
  assert.equal(c.vis, 1.3);
  c.pinchEnd(1.3);                       // 1.3 is nearer 1x than 2x (in log scale)
  run(c, 400);
  assert.equal(c.vis, 1);
  c.pinchStart(320, 180); c.pinchMove(1.7, 320, 180); c.pinchEnd(1.7);
  run(c, 400);
  assert.equal(c.vis, 2);
});

test('pinching far past 1/4 opens the map view', () => {
  const c = cam();
  c.lookAtTile(128, 128, 3);
  c.pinchStart(320, 180); c.pinchMove(0.5, 320, 180); c.pinchEnd(0.5);
  assert.equal(c.isMap, true);
});

test('a released drag glides and slows to a stop', () => {
  const c = cam();
  const x0 = c.x;
  c.fling(900, 0);
  run(c, 200);
  const x1 = c.x;
  run(c, 200);
  const x2 = c.x;
  assert.ok(x1 - x0 > x2 - x1 && x2 > x1, 'moves, slower and slower');
  run(c, 3000);
  assert.equal(c.fx, 0);
  const x3 = c.x; run(c, 200);
  assert.equal(c.x, x3, 'stopped');
});

test('at rest the frame is shown pixel for pixel', () => {
  const c = cam();
  const r = c.frameRect();
  assert.deepEqual(r.src, [0, 0, r.fw, r.fh]);
});
