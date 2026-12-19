// The simulation state and its fixed step. No canvas, no real time, no
// Math.random(): the same seed and the same commands give the same world.
import { Rng } from './rng.js';
import { DT } from './clock.js';

export const SAVE_VERSION = 1;
export const TILE_M = 16;                     // one tile is 16 m
export const kmhToTilesPerStep = kmh => (kmh / 3.6) * DT / TILE_M;

export class World {
  constructor(seed = 'stoomlijn') {
    this.seed = String(seed);
    this.tick = 0;
    this.rng = new Rng(this.seed);
    // Systems run in this order every step: { name, step(world) }.
    this.systems = [];
    // Placeholder until trains exist (step D2): a marker running a loop of
    // LOOP tiles at 60 km/h, so the loop and its interpolation can be seen.
    this.marker = { d: 0, prevD: 0, speedKmh: 60, loop: 40 };
    this.systems.push({ name: 'marker', step: stepMarker });
  }

  step() {
    this.tick++;
    for (const s of this.systems) s.step(this);
  }

  /** Plain data for saves and determinism checks. */
  snapshot() {
    return { v: SAVE_VERSION, seed: this.seed, tick: this.tick, rng: this.rng.save(), marker: { ...this.marker } };
  }

  /** Short hash of the snapshot, for tests and the debug overlay. */
  hash() {
    const s = JSON.stringify(this.snapshot());
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}

function stepMarker(w) {
  const m = w.marker;
  m.prevD = m.d;
  m.d += kmhToTilesPerStep(m.speedKmh);
  if (m.d >= m.loop) { m.d -= m.loop; m.prevD -= m.loop; }
}
