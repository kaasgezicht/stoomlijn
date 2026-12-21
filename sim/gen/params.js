// World generator settings: map shape, ten sliders (0..10) and presets that set them.
// They are stored in the save next to the seed, with the generator version.
export const GEN_VERSION = 3;                   // 1 = the A3 test map (sim/gen/testmap.js)
export const SHAPES = ['continent', 'islands', 'inland'];
export const SLIDERS = ['water', 'mountains', 'hills', 'rivers', 'lakes', 'canyons', 'forests', 'villages', 'industries', 'workshops'];
const ADDED = { forests: 5, villages: 5, industries: 5, workshops: 5 };                 // sliders added later: their value in older settings
export const SLIDER_MAX = 10;

export const PRESETS = {
  continent:   { shape: 'continent', water: 5, mountains: 5, hills: 5, rivers: 5, lakes: 4, canyons: 6, forests: 5, villages: 5, industries: 5, workshops: 5 },
  archipelago: { shape: 'islands',   water: 6, mountains: 4, hills: 5, rivers: 3, lakes: 2, canyons: 2, forests: 5, villages: 5, industries: 4, workshops: 4 },
  alpine:      { shape: 'inland',    water: 3, mountains: 9, hills: 7, rivers: 6, lakes: 6, canyons: 6, forests: 7, villages: 4, industries: 5, workshops: 5 },
  lowlands:    { shape: 'continent', water: 4, mountains: 1, hills: 3, rivers: 8, lakes: 4, canyons: 1, forests: 3, villages: 7, industries: 5, workshops: 5 },
  lakes:       { shape: 'inland',    water: 4, mountains: 4, hills: 6, rivers: 5, lakes: 10, canyons: 2, forests: 6, villages: 6, industries: 4, workshops: 4 },
  canyonlands: { shape: 'inland',    water: 1, mountains: 6, hills: 4, rivers: 4, lakes: 1, canyons: 10, forests: 2, villages: 3, industries: 6, workshops: 6 },
};
export const DEFAULT_PRESET = 'continent';

/** The default settings: the Continent preset with the current generator version. */
export const defaultGen = () => ({ v: GEN_VERSION, ...PRESETS[DEFAULT_PRESET] });

/** The preset these settings match, or null for custom settings. */
export function presetOf(g) {
  for (const [name, p] of Object.entries(PRESETS)) {
    if (p.shape === g.shape && SLIDERS.every(k => p[k] === g[k])) return name;
  }
  return null;
}

/** A checked copy of generator settings (from a save or the menu). Throws Error with a reason. */
export function normGen(g) {
  if (!g || typeof g !== 'object') throw new Error('its world settings are missing');
  if (!Number.isInteger(g.v) || g.v < 1) throw new Error('its world generator version is damaged');
  if (!SHAPES.includes(g.shape)) throw new Error(`its map shape (${g.shape}) is not one the game knows`);
  const out = { v: g.v, shape: g.shape };
  for (const k of SLIDERS) {
    if (g[k] === undefined && k === 'workshops') { out[k] = out.industries; continue; }   // added later: as many as the other industries
    if (g[k] === undefined && k in ADDED) { out[k] = ADDED[k]; continue; }
    if (!Number.isInteger(g[k]) || g[k] < 0 || g[k] > SLIDER_MAX) throw new Error(`its world setting "${k}" is damaged`);
    out[k] = g[k];
  }
  return out;
}
