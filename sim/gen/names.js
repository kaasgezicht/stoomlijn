// Village names (D1, PLAN §19): every village gets a name from the seed. First the whole names of
// data/names.json (shuffled), then made ones: a head and a tail ("Kel" + "thorpe"), now and then
// with a word before ("Upper Kelthorpe"). Names never repeat on one map.
import { NAMES } from '../data.js';

/** A name for each village in sites.villages (in place), from rng. */
export function nameVillages(villages, rng) {
  const used = new Set(), pool = [...NAMES.pool];
  for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const made = () => {
    for (let k = 0; k < 50; k++) {
      let n = rng.pick(NAMES.heads) + rng.pick(NAMES.tails);
      if (rng.chance(0.15)) n = `${rng.pick(NAMES.before)} ${n}`;
      if (!used.has(n)) return n;
    }
    return `${rng.pick(NAMES.heads)}${rng.pick(NAMES.tails)} ${used.size}`;
  };
  for (const v of villages) {
    let n = pool.length ? pool.pop() : made();
    while (used.has(n)) n = made();
    used.add(n); v.name = n;
  }
}
