// The world generator: seed + settings -> TileMap. Deterministic (same input, same map,
// in Node, the page or a worker). Stages: height field, drainage, rivers, valleys,
// then levels, lakes, ground types, forests, and the sites (villages, industries, farms) and scenery.
import { TileMap, MAX_LEVEL, GROUND, FLAG } from '../map.js';
import { seedInt, valueNoise } from '../noise.js';
import { normGen, defaultGen, PER_TYPE } from './params.js';
import { heightField } from './shape.js';
import { drainage } from './water.js';
import { drawRivers, carveValleys } from './carve.js';
import { fillLakes } from './lakes.js';
import { placeForests } from './forest.js';
import { Rng } from '../rng.js';
import { survey } from './siteutil.js';
import { placeVillages } from './village.js';
import { placeIndustries } from './industry.js';
import { nameWorks } from './worksnames.js';
import { nameVillages } from './names.js';
import { placeFarms, lakeDucks, placeRocks } from './scenery.js';

/** How many villages and sites of each industry type a slider value (0..10) gives on a map. */
export function siteCounts(size, g) {
  const A = (size * size) / (2048 * 2048);
  return { villages: g.villages ? Math.max(4, Math.round(g.villages * 8 * A)) : 0,
    ...Object.fromEntries(['industries', ...Object.values(PER_TYPE)].map(k => { const v = g[k] ?? g.industries; return [k, v ? Math.max(1, Math.round(v * 1.2 * A)) : 0]; })) };
}

/** Float height (levels, 0 = coast) -> stored level: sea is 0, land starts at 1. */
const toLevel = h => (h <= 0 ? 0 : Math.min(MAX_LEVEL, Math.floor(h) + 1));

/**
 * Make a world map.
 * @param {number} size  tiles per side (multiple of 16)
 * @param {string} seed
 * @param {object} [gen] generator settings (see params.js); default: the Continent preset
 * @param {(f: number, stage: string) => void} [progress]
 */
export function generate(size, seed, gen = defaultGen(), progress = () => {}) {
  const g = normGen(gen), s = seedInt(String(seed)), vw = size + 1;
  progress(0, 'shape');
  const { H, mtn } = heightField(size, s, g, f => progress(f * 0.5, 'shape'));
  progress(0.5, 'water');
  const dr = drainage(H, size, s, g);
  progress(0.62, 'rivers');
  const rv = drawRivers(dr, size, s);
  progress(0.7, 'valleys');
  carveValleys(H, size, s, g, rv);
  progress(0.85, 'ground');

  const m = new TileMap(size, size);
  for (let k = 0; k < H.length; k++) m.heights[k] = toLevel(H[k]);

  const lakeTiles = fillLakes(m, dr, toLevel, rv.river, g.v >= 4 ? H : null);

  // ground types and water flags
  let riverTiles = 0, lakeCount = 0, lakeTileCount = 0;
  const lakeSeen = new Uint8Array(dr.lakes.length);
  for (let ty = 0; ty < size; ty++) {
    for (let tx = 0; tx < size; tx++) {
      const t = ty * size + tx, [lo, hi] = m.tileRange(tx, ty);
      let gr = GROUND.grass, fl = 0;
      if (hi === 0) { gr = GROUND.water; fl = FLAG.water; }
      else if (lakeTiles[t] >= 0) {
        gr = GROUND.water; fl = FLAG.water | FLAG.lake; lakeTileCount++;
        if (!lakeSeen[lakeTiles[t]]) { lakeSeen[lakeTiles[t]] = 1; lakeCount++; }
      } else if (rv.river[t]) { gr = GROUND.water; fl = FLAG.water | FLAG.river | (rv.dir[t] << FLAG.flowShift); riverTiles++; }
      else {
        const k = ty * vw + tx, wob = valueNoise(s + 51, tx / 13, ty / 13) * 3;
        if (lo === 0) gr = GROUND.sand;
        else if (lo >= 23 + wob) gr = GROUND.snow;
        else if (hi - lo >= 2 || (lo >= 16 + wob && mtn[k] > 0.3)) gr = GROUND.rock;
      }
      m.ground[t] = gr; m.flags[t] = fl;
    }
    if ((ty & 127) === 0) progress(0.85 + 0.15 * ty / size, 'ground');
  }
  const fo = placeForests(m, s, g);
  progress(0.97, 'sites');
  const sv = survey(m), rng = new Rng(`${seed}/sites`), want = siteCounts(size, g), objects = [];
  const sites = { villages: [], industries: [], farms: [], pastures: [], ponds: [] };
  const villages = placeVillages(m, sv, rng.fork('villages'), want.villages, objects, sites);
  const ind = placeIndustries(m, sv, rng.fork('industries'), { sawmill: want.industries, ...Object.fromEntries(Object.entries(PER_TYPE).map(([t, k]) => [t, want[k]])) }, objects, sites);
  const farms = placeFarms(m, sv, rng.fork('farms'), objects, sites);
  lakeDucks(m, sites);
  nameVillages(sites.villages, rng.fork('names')); nameWorks(m, sites, rng.fork('works'));
  const rocks = placeRocks(m, s);
  m.setSites(objects, sites);
  m.genInfo = { riverTiles, lakes: lakeCount, lakeTiles: lakeTileCount, treeTiles: fo.tiles, trees: fo.trees,
    villages, industries: ind.placed, relaxed: ind.relaxed, farms, rocks, objects: objects.length };
  progress(1, 'done');
  return m;
}
