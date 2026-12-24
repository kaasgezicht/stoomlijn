// How the land's tiles run into each other (PLAN §88): light that bends over the hills instead of a flat face a triangle, and grounds
// whose edges wander: grass, rock, sand, snow, earth and water share the space between the middles of their tiles, so a slanting river
// has banks and no teeth. What people laid (lanes, streets, yards, fields) keeps its tile; only grass nibbles at a lane or a yard.
// Everything follows from global places, so chunks agree. Pure JS (chunk workers, Node tests).
import { LG } from './voxel.js';
import { TILE, LEVEL_Z, GROUND } from '../sim/map.js';
import { smoothAt } from './terrainfx.js';

const WILD = new Uint8Array(16); for (const g of ['grass', 'rock', 'sand', 'snow', 'earth', 'water']) WILD[GROUND[g]] = 1;
const SOFT = new Uint8Array(16); for (const g of ['lane', 'yard']) SOFT[GROUND[g]] = 1;
const RELIEF = 1.3;                                   // slopes stand out a little more than they are
const WARP = 0.44, FRAY = 0.2;                        // tiles a border wanders: in wide bends, and frayed

/** For chunk data d: { corner: light per corner (null without a margin), mixed(i, j): is there another ground about tile (i, j)?, pick(X, Y, i, j, flat) }. */
export function landBlend(d) {
  const { n, x0, y0, mg, mh } = d, M = d.M || 0, an = n + 2 * M, hw = an + 1;
  if (!mg || !mh || M < 2) return { corner: null, mixed: () => 0, pick: null };
  const G = (i, j) => mg[(j + M) * an + i + M], H = (i, j) => mh[(j + M) * hw + i + M], corner = new Float32Array((n + 1) * (n + 1)), k = LEVEL_Z / TILE / 2;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const gx = (H(i + 1, j) - H(i - 1, j)) * k, gy = (H(i, j + 1) - H(i, j - 1)) * k;
    corner[j * (n + 1) + i] = 0.3 + 0.8 * Math.max(0, LG[2] + RELIEF * ((-gx * LG[0] - gy * LG[1] + LG[2]) / Math.hypot(gx, gy, 1) - LG[2]));
  }
  /** On which sides of tile (i, j) another ground lies (west 1, east 2, north 4, south 8); 0: none about. */
  const mixed = (i, j) => {
    const g = G(i, j); if (!WILD[g] && !SOFT[g]) return 0; let m = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = G(i + a, j + b); if (q !== g && WILD[q]) m |= (a < 0 ? 1 : a > 0 ? 2 : 0) | (b < 0 ? 4 : b > 0 ? 8 : 0); }
    return m;
  };
  const wx = smoothAt(11, 11), wy = smoothAt(13, 9), fx = smoothAt(2.6, 2.6), fy = smoothAt(2.3, 2.9), out = { g: 0, i: 0, j: 0, rim: 1 }, FAR = (WARP + FRAY) / 2;
  /** The ground at a point of tile (i, j); flat: may water lie there? sides: what mixed() said. { g, i, j: a tile of that ground, rim: 0 at its border .. 1 }. */
  const pick = (X, Y, i, j, flat, sides = 15) => {
    const own = G(i, j), px = X / TILE - x0 - i, py = Y / TILE - y0 - j, wild = WILD[own]; out.g = own; out.i = i; out.j = j; out.rim = 1;
    // so far from the others that no bend of the border comes here (and no surf)
    const m = wild ? 0.5 + FAR : 0.05 + FAR * 0.55, ea = Math.max(0, sides & 1 ? m - px : 0, sides & 2 ? px - 1 + m : 0), eb = Math.max(0, sides & 4 ? m - py : 0, sides & 8 ? py - 1 + m : 0);
    if (wild ? ea < 1 && eb < 1 && (1 - ea) * (1 - eb) >= 0.59 : !ea && !eb) return out;
    const dx = (wx(X, Y) - 0.5) * WARP + (fx(X, Y) - 0.5) * FRAY, dy = (wy(X + 91, Y) - 0.5) * WARP + (fy(X, Y + 57) - 0.5) * FRAY;
    if (!wild) {                                       // a lane or yard: only its very edge, where grass and the like lie beside it
      const e = 0.05 + Math.abs(dx) * 0.55, a = px < e ? -1 : px > 1 - e ? 1 : 0, b = py < e ? -1 : py > 1 - e ? 1 : 0; let g;
      if (a && WILD[g = G(i + a, j)] && g !== GROUND.water) out.g = g; else if (b && WILD[g = G(i, j + b)] && g !== GROUND.water) out.g = g;
      return out;
    }
    const u = px + i - 0.5 + dx, v = py + j - 0.5 + dy, iu = Math.floor(u), iv = Math.floor(v), a = u - iu, b = v - iv, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
    let g0 = G(iu, iv), g1 = G(iu + 1, iv), g2 = G(iu, iv + 1), g3 = G(iu + 1, iv + 1); const no = !flat && own !== GROUND.water;
    if (!WILD[g0] || (no && g0 === GROUND.water)) g0 = own; if (!WILD[g1] || (no && g1 === GROUND.water)) g1 = own; if (!WILD[g2] || (no && g2 === GROUND.water)) g2 = own; if (!WILD[g3] || (no && g3 === GROUND.water)) g3 = own;
    if (g0 === g1 && g0 === g2 && g0 === g3) { if (g0 === own) return out; out.g = g0; out.i = iu; out.j = iv; return out; }
    let top = -1, second = 0, best = own;
    for (let i = 0; i < 4; i++) {
      const q = i === 0 ? g0 : i === 1 ? g1 : i === 2 ? g2 : g3; if (q === best && top >= 0) continue; const w = (g0 === q ? w0 : 0) + (g1 === q ? w1 : 0) + (g2 === q ? w2 : 0) + (g3 === q ? w3 : 0);
      if (w > top) { second = top; top = w; best = q; } else if (w > second) second = w;
    }
    out.rim = second > 0 ? top - second : 1; out.g = best;
    if (best !== own) { let m = -1; if (g0 === best && w0 > m) { m = w0; out.i = iu; out.j = iv; } if (g1 === best && w1 > m) { m = w1; out.i = iu + 1; out.j = iv; } if (g2 === best && w2 > m) { m = w2; out.i = iu; out.j = iv + 1; } if (g3 === best && w3 > m) { out.i = iu + 1; out.j = iv + 1; } }
    return out;
  };
  return { corner, mixed, pick, wild: (i, j) => WILD[G(i, j)] === 1 };
}
