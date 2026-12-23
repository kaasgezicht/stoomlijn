// A flick is timed by when the finger moved, not by when a slow frame got round to it (ui/controls.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as controls from '../../ui/controls.js';

const make = Object.values(controls).find(f => typeof f === 'function');
/** Moves at these times (ms), each handled only after a frame of `slow` ms; what the camera is thrown with. */
function flick(times, lift, slow) {
  const on = {}, cam = { W: 400, H: 800, isMap: false, stopGlide() {}, pan() {}, fling(x) { this.thrown = x; } }, el = f => ({ addEventListener: (k, g) => { f[k] = g; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 }), setPointerCapture() {} });
  const real = performance.now; let now = 0; performance.now = () => now; globalThis.addEventListener ??= () => {};
  try {
    make(el(on), () => cam, {}); const send = (type, x, t) => { now = Math.max(now + slow, t); on[type]({ type, pointerId: 1, pointerType: 'touch', button: 0, clientX: x, clientY: 400, timeStamp: t }); };
    send('pointerdown', 300, 0); times.forEach((t, i) => send('pointermove', 300 - 30 * (i + 1), t)); send('pointerup', 300 - 30 * times.length, lift);
  } finally { performance.now = real; }
  return cam.thrown;
}

test('a flick throws the view as far on a slow device as on a fast one; a finger that rests first does not', () => {
  const quick = flick([16, 32, 48, 64], 72, 0); assert.ok(quick > 1000, `${quick}`);
  assert.equal(flick([16, 32, 48, 64], 72, 90), quick); assert.equal(flick([16, 32, 48, 64], 300, 0), undefined);
});
