// A quick test map from noise, for step A3 (rendering, chunks, camera, benchmark).
// The real generator (mountain ranges, rivers, canyons, sites) replaces it in B1.
import { TileMap, MAX_LEVEL, GROUND, FLAG } from '../map.js';
import { fbm, ridged, seedInt } from '../noise.js';

export function testMap(size, seed) {
  const m = new TileMap(size, size), s = seedInt(String(seed));
  const sc = 1 / 64;                                       // hills about 64 tiles across
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) {
    const base = fbm(s, x * sc, y * sc, 5);                // rolling land
    const mt = ridged(s + 99, x * sc * 0.5, y * sc * 0.5); // mountain chains
    const mask = Math.min(1, Math.max(0, fbm(s + 7, x * sc * 0.25, y * sc * 0.25, 2) - 0.4) * 3.5);
    const hgt = (base - 0.36) * 30 + mask * mt * mt * 42;
    m.heights[y * m.vw + x] = Math.max(0, Math.min(MAX_LEVEL, Math.floor(hgt)));
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [lo, hi] = m.tileRange(x, y), i = y * size + x;
    let g = GROUND.grass;
    if (hi === 0) { g = GROUND.water; m.flags[i] |= FLAG.water; }
    else if (lo === 0) g = GROUND.sand;
    else if (lo >= 24) g = GROUND.snow;
    else if (hi - lo >= 2 || lo >= 18) g = GROUND.rock;
    m.ground[i] = g;
  }
  return m;
}
