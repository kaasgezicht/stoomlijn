// Grass grows back over earth the player has moved (PLAN §91): from its edges inwards, from March to November, over in a season or two. Not under
// track or a station, nor on slopes steep enough to be faced with stone. A tile returns to what the generator made it where that was wild
// (then its edit is gone from the save as well), else to grass. Which tiles, and when, follows from the place and the day alone, so nothing more is saved.
import { GROUND } from './map.js';
import { dateOf, dayIndex } from './clock.js';

const BESIDE = 1 / 14, ALONE = 1 / 70;                    // chance a day: next to something green, and not
const LAST = 9;                                           // months of the year in which it grows
const WILD = new Set([GROUND.grass, GROUND.rock, GROUND.sand, GROUND.snow]);

/** A number 0..1 for tile i on a day. */
function chance(i, day) { let h = Math.imul(i ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(day + 77, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }

/** Once a day. Returns how many tiles turned green. */
export function regrow(world) {
  const m = world.map, t = world.track, st = world.stations, day = dayIndex(world.tick); if (dateOf(world.tick).month >= LAST || !m.editedGround.size) return 0;
  const was = m.generated.get(m.editedGround), green = (x, y) => m.inside(x, y) && m.groundAt(x, y) === GROUND.grass, out = [];
  for (const i of m.editedGround) {
    if (m.ground[i] !== GROUND.earth) continue; const luck = chance(i, day); if (luck >= BESIDE) continue;
    const x = i % m.w, y = (i - x) / m.w; if (luck >= ALONE && !green(x - 1, y) && !green(x + 1, y) && !green(x, y - 1) && !green(x, y + 1)) continue;
    const [lo, hi] = m.tileRange(x, y); if (hi - lo > 1 || t.bitsAt(x, y) || st.stationAt(x, y) || st.depotAt(x, y) || world.lineside.at(x, y)) continue;
    const g = was?.get(i); out.push([x, y, WILD.has(g) ? g : GROUND.grass]);
  }
  for (const [x, y, g] of out) m.setGround(x, y, g);      // all at once at the end: the order of the edits may differ after loading
  return out.length;
}
