// What each train should sound like right now, worked out from its state and the view: pure (no
// Web Audio), so it is tested in Node. core/audio.js plays the result with the recorded sounds.
//   hearing(cam, X, Y, Z)       how loud and where (stereo) a point is: by distance from the middle
//                               of the screen and by zoom; on the map almost nothing
//   trainMix(tr, prev, tick)    loudness of the loops (idle, rolling, brakes), how hard the engine
//                               works (chuff loudness), the chuff beat, and one-off events
import { STOCK } from '../sim/data.js';
import { PACE } from '../sim/clock.js';

export const CHUFFS_PER_TURN = 4;                  // two cylinders, double acting: four beats a turn
const TILE = 16, NEAR = 260;                       // world units: about 16 tiles from the middle at full loudness

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** How much of a sound is left at a zoom. */
export const zoomOf = cam => (cam.isMap ? 0.03 : clamp(cam.vis, 0.05, 1) ** 0.6);

/** How much of people talking is left (PLAN §103): nothing from 1/2 and further out, faint at 1x, all of it from 2x. */
export function talkAt(cam) { if (cam.isMap || cam.vis <= 0.5) return 0; const step = Math.log2(cam.vis); return step < 0 ? 0.3 * (step + 1) : Math.min(1, 0.3 + 0.7 * step); }

/** Loudness 0..1 and stereo pan -1..1 of world point (X, Y, Z) for the camera. */
export function hearing(cam, X, Y, Z) {
  const sx = (X - Y - cam.x) * cam.vis, sy = ((X + Y) / 2 - Z - cam.y) * cam.vis;    // from the screen's middle
  const d = Math.hypot(sx, sy * 1.3) / cam.vis;                                       // world units
  const near = 1 / (1 + (d / NEAR) ** 2);
  return { gain: near * zoomOf(cam), pan: clamp(sx / (cam.W * 0.6), -1, 1) * 0.8 };
}

/** Driving-wheel turns rolled so far (+ = chimney first). */
export const turnsOf = tr => tr.odo * TILE / (2 * Math.PI * (STOCK.locos[tr.loco].wheel || 4));

/**
 * The mix for a train. prev: what trainMix returned for it last frame (null the first time); tick:
 * the world's step count; paused: the game is paused (the train stands as far as the ear goes).
 * Returns { roll, idle, brake, work (0..1), beat (chuff count so far), chuffs (new beats, signed),
 * rate (beats a second), events: ['whistle' | 'pip' | 'hiss'], v, wait, turn, tick } — the last
 * four are kept for the next frame.
 */
export function trainMix(tr, prev, tick, paused = false) {
  const v = paused ? 0 : tr.v, spec = STOCK.locos[tr.loco], cars = tr.wagons.length + 1;
  const steps = prev ? Math.max(1, tick - prev.tick) : 1, dv = prev ? (tr.v - prev.v) / steps : 0;
  const braking = !paused && tr.v > 0.3 && dv < -0.04 * PACE;
  const turns = turnsOf(tr), beat = Math.floor(turns * CHUFFS_PER_TURN);
  let chuffs = prev ? beat - prev.beat : 0;
  if (Math.abs(chuffs) > 12) chuffs = 0;                                              // a jump (load, far skip): no burst
  const rate = v * PACE * CHUFFS_PER_TURN / (2 * Math.PI * (spec.wheel || 4));               // 1 world unit = 1 m: beats a second
  const events = [];
  if (prev && !paused) {
    if (prev.turn && !tr.turn) events.push('pip');                                   // turned round: two short toots
    else if (prev.wait > 0 && tr.wait === 0) events.push('whistle');                 // leaving a station
    if (prev.v < 0.05 && tr.v >= 0.05) events.push('hiss');                          // cylinder cocks open as it starts
  }
  return {
    roll: clamp(v / 12, 0, 1) ** 0.9 * (0.65 + 0.05 * Math.min(cars, 7)),
    idle: v < 0.5 ? 1 : Math.max(0.25, 1 - v / 8),
    brake: braking && tr.v < 11 ? clamp(1.2 - tr.v / 11, 0.3, 1) : 0,
    work: dv > 0.004 * PACE ? 1 : braking ? 0.15 : 0.5,
    beat, chuffs: paused ? 0 : chuffs, rate, events,
    v: tr.v, wait: tr.wait, turn: tr.turn, tick,
  };
}
