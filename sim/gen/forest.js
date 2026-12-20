// Forests: where trees stand. Each land tile gets a tree count (0-3) and a kind in its
// flags (FLAG.treeMask / FLAG.kindMask); the chunk renderer places and draws them.
// Forest patches follow low-frequency noise (more with the Forests slider); outside them
// single trees and bushes are scattered. Pines grow high up, broadleaf trees low down.
import { GROUND, FLAG } from '../map.js';
import { fbm, valueNoise, hash2 } from '../noise.js';

export const TREE = { broad: 0, pine: 1, bush: 2, autumn: 3 };

/** The forest cover threshold for a Forests slider value (0..10): lower = more forest. */
export const forestCut = forests => 0.72 - forests * 0.025;

/** Set tree flags on every tile of m (after ground types are known). */
export function placeForests(m, s, g) {
  const size = m.w, cut = forestCut(g.forests), scatter = g.forests * 0.007;
  let tiles = 0, trees = 0;
  if (g.forests === 0) return { tiles, trees };
  for (let ty = 0; ty < size; ty++) for (let tx = 0; tx < size; tx++) {
    const t = ty * size + tx, gr = m.ground[t];
    if (gr !== GROUND.grass && gr !== GROUND.rock) continue;
    const [lo, hi] = m.tileRange(tx, ty);
    if (hi - lo >= 2 || lo === 0) continue;                       // cliffs and beaches stay bare
    const high = lo + valueNoise(s + 83, tx / 9, ty / 9) * 4;      // ragged tree line
    if (gr === GROUND.rock && high > 21) continue;
    const f = fbm(s + 71, tx / 40, ty / 40, 4) + (valueNoise(s + 79, tx / 6, ty / 6) - 0.5) * 0.08;
    const r = hash2(s + 97, tx, ty);
    let count = 0, kind;
    if (f > cut) {
      count = f > cut + 0.08 ? 3 : f > cut + 0.035 ? 2 : 1;
      if (gr === GROUND.rock) count = Math.min(count, 1 + (r < 0.4));
      kind = high > 13 || gr === GROUND.rock ? TREE.pine : high > 9 && r < 0.45 ? TREE.pine : r < 0.12 ? TREE.autumn : TREE.broad;
    } else if (r < scatter && gr === GROUND.grass) {
      count = 1;
      kind = r < scatter * 0.4 ? TREE.bush : high > 12 ? TREE.pine : r < scatter * 0.55 ? TREE.autumn : TREE.broad;
    }
    if (!count) continue;
    m.flags[t] |= (count << FLAG.treeShift) | (kind << FLAG.kindShift);
    tiles++; trees += count;
  }
  return { tiles, trees };
}

/** Trees on a tile from its flags: { count, kind }. */
export const treesOf = f => ({ count: (f & FLAG.treeMask) >> FLAG.treeShift, kind: (f & FLAG.kindMask) >> FLAG.kindShift });
