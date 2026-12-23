// Which tree or bush grows where (PLAN §81). The map says how many trees a tile has and whether they are broadleaved, pines or
// bushes (sim/gen/forest.js; the sawmill counts them); what kind they are, how old, and the undergrowth between them follow
// from the land around: water, height, sand, fields, houses and the wood itself. Only from the map and the place, so every chunk,
// every visit and every old save agrees. Undergrowth, hedges and orchards are not timber: they count for nothing.
import { FLAG, GROUND } from '../sim/map.js';
import { hash } from './voxel.js';
import { lookOf } from '../models/scenery/looks.js';

const BROAD = 0, PINE = 1, BUSH = 2, YELLOW = 3;
const FAR = 8;                                  // tiles round a chunk that are looked at: 2 for its shadows, up to 5 around those
const HIGH = 10, BLOCK = 7;                     // the level from which birches and pines take over; the size of an orchard's plot (tiles)
const NOT_FREE = FLAG.water | FLAG.treeMask | FLAG.rockMask | FLAG.site | FLAG.built;

/** Smooth noise 0..1 over tiles, `size` tiles from one hill to the next. */
function drift(seed, size, x, y) {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), at = (p, q) => hash(p * 7 + seed, q * 13 - seed);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
const pick = (u, list) => { for (const [name, share] of list) if ((u -= share) < 0) return name; return list[0][0]; };

/** What lies around each tile of chunk data d: { water, wood, sand, field, home }(i, j, r) = how many such tiles within r. */
export function landAround(d) {
  const { n, mg, mf } = d, M = Math.min(d.M, FAR), an = n + 2 * M, W = an + 1, all = n + 2 * d.M, off = (d.M - M) * (all + 1), sum = test => {
    const s = new Uint16Array(W * W); for (let j = 0; j < an; j++) for (let i = 0, row = 0; i < an; i++) { const k = off + j * all + i; if (test(mg[k], mf[k])) row++; s[(j + 1) * W + i + 1] = s[j * W + i + 1] + row; }
    return (i, j, r) => { const a = Math.max(0, i + M - r), b = Math.min(an, i + M + r + 1), c = Math.max(0, j + M - r), e = Math.min(an, j + M + r + 1); return s[e * W + b] - s[c * W + b] - s[e * W + a] + s[c * W + a]; };
  };
  return { water: sum(g => g === GROUND.water), wood: sum((g, f) => (f & FLAG.treeMask) && (f & FLAG.kindMask) >> FLAG.kindShift !== BUSH), sand: sum(g => g === GROUND.sand),
    field: sum(g => g === GROUND.wheat || g === GROUND.plough), home: sum((g, f) => f & (FLAG.site | FLAG.built)) };
}

/** The look of tree q of `count` on tile (i, j); kind as the map has it, lvl: the tile's height. */
export function treeKind(A, tx, ty, i, j, q, count, kind, lvl) {
  const u = hash(tx * 5 + q * 11 + 3, ty * 9 - q * 5), v = hash(tx * 13 - q * 3, ty * 3 + q * 17 + 8), a = hash(tx * 7 + q, ty * 11 + q * 29), stand = drift(41, 17, tx, ty), around = A.wood(i, j, 1), edge = around < 7;
  if (kind === BUSH) return lookOf(A.sand(i, j, 3) || lvl > HIGH ? 'gorse' : A.field(i, j, 3) ? 'may' : pick(u, [['bramble', 0.35], ['gorse', 0.25], ['may', 0.25], ['thorn', 0.15]]), v, 1);
  const alone = around < 3 && count === 1, age = alone ? (a < 0.6 ? 2 : 1) : edge ? (a < 0.45 ? 0 : a < 0.88 ? 1 : 2) : count === 3 ? (a < 0.18 ? 0 : a < 0.8 ? 1 : 2) : a < 0.12 ? 0 : a < 0.6 ? 1 : 2;
  if (!alone && u > 0.982) return lookOf('dead', v, age);
  let name;
  if (kind === PINE) name = pick(u, stand < 0.42 ? [['spruce', 0.86], ['larch', 0.06], ['pine', 0.08]] : stand < 0.66 ? [['pine', 0.82], ['birch', 0.1], ['spruce', 0.08]] : [['larch', 0.7], ['spruce', 0.16], ['pine', 0.14]]);
  else if (A.water(i, j, 2)) name = pick(u, stand < 0.5 ? [['willow', 0.72], ['poplar', 0.14], ['birch', 0.14]] : [['poplar', 0.62], ['willow', 0.26], ['oak', 0.12]]);
  else if (alone) name = A.home(i, j, 4) ? pick(u, [['chestnut', 0.5], ['apple', 0.3], ['oak', 0.2]]) : pick(u, [['oak', 0.6], ['chestnut', 0.14], ['beech', 0.12], ['may', 0.14]]);
  else if (kind === YELLOW) name = pick(u, [['golden', 0.4], ['birch', 0.6]]);
  else if (lvl > HIGH || A.sand(i, j, 3)) name = pick(u, [['birch', 0.66], ['oak', 0.2], ['pine', 0.14]]);
  else name = pick(u, stand < 0.45 ? [['beech', 0.84], ['oak', 0.1], ['birch', 0.06]] : stand < 0.72 ? [['oak', 0.76], ['birch', 0.12], ['beech', 0.12]] : [['oak', 0.34], ['beech', 0.28], ['birch', 0.26], ['chestnut', 0.12]]);
  return lookOf(name, v, age);
}

/** The undergrowth of tile (i, j): calls put(fx, fy, look). flags, ground: the tile's; free: no track there; steep: its height difference. */
export function undergrowth(A, tx, ty, i, j, ground, flags, free, steep, lvl, field, put) {
  if (ground !== GROUND.grass || !free || steep > 1) return;
  const u = hash(tx * 17 + 5, ty * 23 + 1), v = hash(tx * 29 - 7, ty * 5 + 3), x = 0.22 + 0.56 * hash(tx * 3 + 1, ty * 19), y = 0.22 + 0.56 * hash(tx * 11, ty * 3 + 7);
  if (flags & NOT_FREE) {                                   // between the trees of a thin wood
    if ((flags & NOT_FREE) >> FLAG.treeShift < 3 && !(flags & (FLAG.site | FLAG.built | FLAG.rockMask)) && u < 0.34) put(x, y, lookOf(pick(v, [['fern', 0.6], ['bramble', 0.2], ['log', 0.1], ['stump', 0.1]]), hash(tx, ty * 7)));
    return;
  }
  const w = hash(tx * 7 + 2, ty * 13 + 4), wood = A.wood(i, j, 1), home = A.home(i, j, 5);
  if (A.water(i, j, 1)) { const bed = drift(53, 5, tx, ty); if (bed > 0.56) { put(x, y, lookOf('reed', w)); if (u < 0.6) put(1 - x, y * 0.7 + 0.1, lookOf('reed', v)); } else if (u < 0.16) put(x, y, lookOf(v < 0.6 ? 'fern' : 'bramble', w)); return; }
  // an orchard in rows on a plot by a farm or village
  if (home && !wood && lvl < HIGH) { const px = Math.floor(tx / BLOCK), py = Math.floor(ty / BLOCK), ix = tx - px * BLOCK, iy = ty - py * BLOCK; if (hash(px * 3 + 9, py * 5 + 2) < 0.3 && ix > 0 && iy > 0 && ix < BLOCK - 1 && iy < BLOCK - 1) { put(0.5, 0.5, lookOf(hash(px, py) < 0.5 ? 'apple' : 'bloom', w, 1 + (v > 0.6))); return; } }
  // a hedge between a field and the meadow, not where a farm's people and machines come and go
  if (!home && A.field(i, j, 1)) for (const [dx, dy, name, fx, fy] of [[0, -1, 'hedgeX', 0.5, 0.2], [0, 1, 'hedgeX', 0.5, 0.8], [-1, 0, 'hedgeY', 0.2, 0.5], [1, 0, 'hedgeY', 0.8, 0.5]]) if (field(i + dx, j + dy)) { if (u < 0.88) put(fx, fy, lookOf(name, v)); return; }
  if (wood) {
    if (u < 0.62) put(x, y, lookOf(home && v < 0.4 ? 'stump' : pick(v, lvl > HIGH ? [['youngBirch', 0.3], ['fern', 0.35], ['gorse', 0.2], ['stump', 0.08], ['log', 0.07]] : [['sapling', 0.24], ['bramble', 0.26], ['fern', 0.24], ['may', 0.08], ['thorn', 0.08], ['stump', 0.05], ['log', 0.05]]), w, v * 40 & 1));
  } else if (drift(77, 9, tx, ty) > 0.7 && u < 0.2) put(x, y, lookOf(pick(v, A.sand(i, j, 4) || lvl > HIGH ? [['gorse', 0.7], ['fern', 0.3]] : [['bramble', 0.4], ['gorse', 0.3], ['fern', 0.2], ['thorn', 0.1]]), w));
}
