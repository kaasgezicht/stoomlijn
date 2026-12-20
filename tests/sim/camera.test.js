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

test('pinch follows the fingers, then settles on the step it was heading for once past a third', () => {
  const c = cam();
  c.pinchStart(320, 180);
  c.pinchMove(1.2, 320, 180);
  assert.equal(c.vis, 1.2);
  c.pinchEnd();                          // 1.2 is not yet a third of the way to 2x (in log scale)
  run(c, 400);
  assert.equal(c.vis, 1);
  c.pinchStart(320, 180); c.pinchMove(1.3, 320, 180); c.pinchEnd();
  run(c, 400);
  assert.equal(c.vis, 2);
  c.pinchStart(320, 180); c.pinchMove(0.3, 320, 180); c.pinchEnd();    // from 2x out to 0.6: past 1x, heading for 1/2
  run(c, 400);
  assert.equal(c.vis, 0.5);
});

test('pinching far past 1/4 opens the map view', () => {
  const c = cam();
  c.lookAtTile(128, 128, 3);
  c.pinchStart(320, 180); c.pinchMove(0.5, 320, 180); c.pinchEnd();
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

test('zooming out from 1/4 glides into the map view: scale and centre move smoothly', () => {
  const c = cam();
  c.lookAtTile(60, 200, 3);
  const s0 = c.vis, x0 = c.x;
  c.step(1);
  assert.equal(c.isMap, true);
  run(c, 96);
  assert.ok(c.vis < s0 && c.vis > c.mapScale, `mid-glide scale ${c.vis}`);
  assert.ok(c.frameAlpha > 0 && c.frameAlpha < 1 || c.vis < 0.125, 'the frame fades over the map');
  assert.ok(Math.abs(c.x) < Math.abs(x0), 'the centre moves toward the map centre');
  run(c, 1000);
  assert.equal(c.zooming, false);
  assert.equal(c.vis, c.mapScale);
  assert.deepEqual([c.x, c.y], c.mapCentre);
  assert.equal(c.frameAlpha, 0);
});

test('zooming in from the map view glides back to where the camera was', () => {
  const c = cam();
  c.lookAtTile(60, 200, 3);
  const at = [c.x, c.y];
  c.step(1); run(c, 1000);
  c.step(-1);
  assert.equal(c.zoom, 3);
  run(c, 96);
  assert.ok(c.vis > c.mapScale && c.vis < 0.25);
  run(c, 1000);
  assert.equal(c.vis, 0.25);
  assert.ok(Math.hypot(c.x - at[0], c.y - at[1]) < 1e-6, 'back where it was');
});

test('a pinch from 1/4 goes smoothly below it; released far out it settles on the map view', () => {
  const c = cam();
  c.lookAtTile(128, 128, 3);
  c.pinchStart(320, 180); c.pinchMove(0.55, 320, 180);
  assert.ok(Math.abs(c.vis - 0.1375) < 1e-9, `follows the fingers below 1/4 (${c.vis})`);
  c.pinchEnd();
  run(c, 1000);
  assert.equal(c.isMap, true);
  assert.equal(c.vis, c.mapScale);
  c.pinchStart(320, 180); c.pinchMove(4, 320, 180); c.pinchEnd();   // pinch the map open again
  run(c, 1000);
  assert.equal(c.isMap, false);
  assert.ok([0.25, 0.5].includes(c.vis), `settles on a crisp step (${c.vis})`);
});

test('a small pinch below 1/4 goes back to 1/4, not into the map view', () => {
  const c = cam();
  c.lookAtTile(128, 128, 3);
  c.pinchStart(320, 180); c.pinchMove(0.8, 320, 180); c.pinchEnd();
  run(c, 1000);
  assert.equal(c.isMap, false);
  assert.equal(c.vis, 0.25);
});

test('the map view opens with a small pinch: a third of the way to 1/4 is enough', () => {
  const c = cam();
  c.lookAtTile(128, 128, 3);
  c.step(1); run(c, 1000);
  const m = c.mapScale;
  c.pinchStart(320, 180); c.pinchMove(1.2, 320, 180); c.pinchEnd();
  run(c, 1000);
  assert.equal(c.isMap, true, 'a little pinch settles back on the map');
  const r = (0.25 / m) ** 0.4;            // 40% of the way (in log scale)
  c.pinchStart(320, 180); c.pinchMove(r, 320, 180); c.pinchEnd();
  run(c, 1000);
  assert.equal(c.isMap, false);
  assert.equal(c.vis, 0.25);
});

test('a pinch takes over from the glide into the map view, and can zoom back in', () => {
  const c = cam();
  c.lookAtTile(128, 128, 3);
  c.step(1); run(c, 64);
  assert.ok(c.zooming && c.isMap);
  c.pinchStart(320, 180);
  assert.equal(c.anim, null, 'the glide stops under the fingers');
  const v = c.vis;
  c.pinchMove(3, 320, 180);
  assert.ok(Math.abs(c.vis - Math.min(2, v * 3)) < 1e-9, 'follows the fingers');
  c.pinchEnd(); run(c, 1000);
  assert.equal(c.isMap, false);
});
