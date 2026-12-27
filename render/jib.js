// The crane of the repair engine (S2, PLAN §118.5): drawn where it stands, whatever way it is turned, over the engine's own sprite. At 2x and 4x straight
// into the picture; at 1x and further out as a sprite made here from twice the size, as all that rolls is (lodmake.js), and kept.
import { drawLive } from './live.js';
import { crop } from './finemake.js';
import { shrink } from './lod.js';
import { PALETTE } from '../models/palette.js';
import { DETAILED } from '../models/detailed.js';
import { REST } from '../models/locos/cranetank.js';

/** How a train's crane stands now. Until step S3b gives it work it is at rest. */
export const cranes = { pose: () => REST };                              // (world, train) -> pose
export const hasJib = name => !!DETAILED[name]?.jib;

/** Draw it into a frame of S pixels a unit, its engine at heading th with its origin at (x, y). */
export const drawJib = (frame, name, pose, th, x, y, d, S) => drawLive(frame, DETAILED[name].jib(pose, S), th + pose.turn, x, y, d, S, PALETTE);

const kept = new Map(), TURNS = 128, MOST = 400, A = 100, B = 110;
/** The same as a sprite of one pixel a unit: 128 ways round, its reach and hook in steps of about a pixel. */
export function jibSprite(name, pose, th) {
  const k = ((Math.round((th + pose.turn) / (2 * Math.PI) * TURNS) % TURNS) + TURNS) % TURNS, out = Math.round(pose.out * 16), down = Math.round(pose.down * 16), key = `${name} ${k} ${out} ${down}`; let s = kept.get(key); if (s) return s;
  const W = 2 * A, H = 2 * B, f = { W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H).fill(-Infinity) };
  drawJib(f, name, { turn: 0, out: out / 16, down: down / 16, wound: 0 }, k * 2 * Math.PI / TURNS, A, H - 70, 0, 2);
  s = crop(shrink({ w: W, h: H, ox: -A, oy: 70 - H, col: f.FB, dep: f.FD }, 2, true)); if (kept.size >= MOST) kept.delete(kept.keys().next().value); kept.set(key, s); return s;
}
