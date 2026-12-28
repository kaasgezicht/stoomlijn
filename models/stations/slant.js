// The parts of a platform on track that slants over the grid (PLAN §129): a piece of such track is 11.3 units long, not 16, so the parts that go on in the
// next one are cut to that. They are the grid's own (platform.js), but for the roof: three ridges a piece and one column in its middle, and the fence, thicker at 1x or it is lost seen from its end.
import { box } from '../../render/voxel.js';
import { FLOOR, both, bracket, column } from './base.js';
import { platform, fence, glazing, valance } from './platform.js';

const N = 8 * Math.SQRT1_2, clip = [-N, N], K = N / 6, Z0 = 12.9;
/** Parts made for 4 units a ridge, narrower along x, so that three ridges fill a piece. */
const narrow = parts => parts.flat().map(({ b, f, m, n }) => ({ b: [b[0] * K, b[1], b[2], b[3] * K, b[4], b[5]], f: f && ((X, Y, Z) => f(X / K, Y, Z)), m: typeof m === 'function' ? (X, Y, Z) => m(X / K, Y, Z) : m, n: n && ((X, Y, Z, e) => n(X / K, Y, Z, e)) }));
export const slantRoof = S => [
  ...narrow([glazing(S, -10, 10, 5.3, 8.3), valance(S, -10, 10, 5.3, -1), valance(S, -10, 10, 8.3, 1)]), box(-8, 8, 5.3, 5.7, Z0 - 0.3, Z0 + 0.2, 'paintG'), box(-8, 8, 7.2, 7.6, Z0 - 0.3, Z0 + 0.1, 'paintG'),
  ...column(S, 0, 7.4, FLOOR, Z0), ...(S >= 2 ? [...both(d => [bracket(S, 'x', 0, 7.4, Z0, 2.4, d)]), bracket(S, 'y', 7.4, 0, Z0, 2, -1)] : [])];

export const SLANT = { platform: { body: platform, clip, soft: { y: [-8, 8] } }, fence: { body: S => (S < 2 ? [...fence(S), box(-8, 8, 7.2, 7.9, 0.8, 1.6, 'paintW'), box(-8, 8, 7.2, 7.9, 2, 2.8, 'paintW')] : fence(S)), clip }, roof: { body: slantRoof, clip, floor: FLOOR } };
