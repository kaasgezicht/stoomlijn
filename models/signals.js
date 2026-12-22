// Semaphore signals (E2, PLAN §27.4), told apart by shape: a block signal has one arm, a path signal two
// arms, a one-way path signal two arms and a round white plate on the post. The track runs along +x (the way
// the signal is for), the post stands on its left (-y), the arm points away from the track: level =
// stop, raised 45 degrees = go. go 0..1. Origin: over the track's middle at rail height.
import { P, box, cylZ } from '../render/voxel.js';

const Y0 = -6.4, ARM = 9.5;

/** An arm at height h: turned up by a, red with a white band; its lamp and glass beside the post. */
function arm(h, a, face = 'sigred', band = 'white') {
  const c = Math.cos(a), s = Math.sin(a);
  const along = (Y, Z) => (Y0 - Y) * c + (Z - h) * s, up = (Y, Z) => (Z - h) * c - (Y0 - Y) * s;
  return [
    P([-1.3, Y0 - ARM - 1, h - 2, -0.3, Y0 + 0.8, h + ARM + 1.6], (X, Y, Z) => { const u = along(Y, Z); return u > -0.6 && u < ARM && Math.abs(up(Y, Z)) < 1.5; },
      (X, Y, Z) => { const u = along(Y, Z); return u > ARM - 3.6 && u < ARM - 1.8 ? band : face; }),
    box(-1.4, 0.4, Y0 + 0.7, Y0 + 2.4, h - 0.9, h + 0.9, a > 0.4 ? 'siggreen' : 'siglit'),
  ];
}
export function signal(kind, go = 0) {
  const a = go * Math.PI / 4, two = kind !== 'block', top = two ? 31 : 24;
  return [
    box(-2, 2, Y0 - 2, Y0 + 2, -3, 1.4, 'stone'), cylZ(0, Y0, 0.75, 0.8, top, (X, Y, Z) => (Z < 5 ? 'black' : 'white')), cylZ(0, Y0, 1.4, top, top + 2, 'sigred'),
    ...arm(top - 3, a), ...(two ? arm(top - 11, a, 'sigyellow', 'black') : []),
    ...(kind === 'oneway' ? [P([-1.4, Y0 - 3, 7, -0.4, Y0 + 3, 13], (X, Y, Z) => Math.hypot(Y - Y0, Z - 10) < 2.9, (X, Y, Z) => (Math.hypot(Y - Y0, Z - 10) > 2.2 ? 'black' : 'white'))] : []),
  ];
}
