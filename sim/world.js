// The simulation state and its fixed step. No canvas, no real time, no
// Math.random(): the same seed and the same commands give the same world.
import { Rng } from './rng.js';
import { DT } from './clock.js';
import { testMap } from './gen/testmap.js';

export const SAVE_VERSION = 1;
export const TILE_M = 16;                     // one tile is 16 m
export const kmhToTilesPerStep = kmh => (kmh / 3.6) * DT / TILE_M;

export class World {
  /** @param {string} seed  @param {{ size?: number }} [o] map size in tiles (multiple of 16) */
  constructor(seed = 'stoomlijn', { size = 256 } = {}) {
    this.seed = String(seed);
    this.tick = 0;
    this.rng = new Rng(this.seed);
    this.map = testMap(size, this.seed);      // B1 replaces this with the real generator
    // Systems run in this order every step: { name, step(world) }.
    this.systems = [];
  }

  step() {
    this.tick++;
    for (const s of this.systems) s.step(this);
  }

  /** Plain data for saves and determinism checks (the map is rebuilt from the seed). */
  snapshot() {
    return { v: SAVE_VERSION, seed: this.seed, tick: this.tick, rng: this.rng.save(), size: this.map.w };
  }

  /** Short hash of the snapshot, for tests and the debug overlay. */
  hash() {
    const s = JSON.stringify(this.snapshot()) + this.map.hash();
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
