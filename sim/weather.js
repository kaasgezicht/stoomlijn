// The weather (PLAN §94): fair, dull, rain, snow or fog, in spells of a third of a month. It follows from the map's seed and the clock alone, so
// there is nothing to keep or save, and it changes nothing in the rules: only what is seen and heard. Pure.
import { TICKS_PER_MONTH, TICKS_PER_YEAR } from './clock.js';

export const SPELL = TICKS_PER_MONTH / 3, SPELLS = 36;         // steps in a spell, spells in a year
export const KINDS = ['fair', 'dull', 'rain', 'snow', 'fog'];
const TURN = 0.3;                                               // the last part of a spell, in which it goes over into the next
// what falls is snow between these months (from March): from just before snow first lies (render/snow.js) until the thaw
export const COLD = [8 + 2 / 3, 11];
const WHITE = new Set([26, 28, 29]);                            // spells in which snow must fall, since the land turns whiter then
// how likely: fair, dull, rain or snow; the rest is fog, which comes only by night and in the morning
const ODDS = [[0.52, 0.2, 0.28], [0.68, 0.15, 0.17], [0.4, 0.26, 0.34], [0.46, 0.26, 0.28]], FOG = [0.12, 0.05, 0.34, 0.22];

/** A number 0..1 for a map (its seed), a spell and a purpose. */
function chance(seed, n, what) {
  let h = 0x811c9dc5; for (const c of `${seed}/${n}/${what}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296;
}

/** What kind of weather spell n of a game is. A game begins with a fair month. */
export function kindOf(seed, n) {
  if (n < 3) return 'fair';
  const y = n % SPELLS, season = Math.floor(y / 9), cold = y >= COLD[0] * 3 && y < COLD[1] * 3; if (WHITE.has(y)) return 'snow';
  if (n % 3 === 2 && chance(seed, n, 'fog') < FOG[season] * 2) return 'fog';      // (the third spell of a month is its night and dawn: lightHour)
  const c = chance(seed, n, 'kind') * (ODDS[season][0] + ODDS[season][1] + ODDS[season][2]);
  return c < ODDS[season][0] ? 'fair' : c < ODDS[season][0] + ODDS[season][1] ? 'dull' : cold ? 'snow' : 'rain';
}

/** A kind at a strength 0..1: clouds that throw shadows, how dull the light is, what falls, fog, wind (all 0..1). */
export function looksOf(kind, s = 0.7) {
  const o = { cloud: 0.35 + 0.5 * s, dull: 0, rain: 0, snow: 0, fog: 0, wind: 0.2 + 0.35 * s };
  if (kind === 'dull') Object.assign(o, { cloud: 0.4, dull: 0.4 + 0.25 * s, wind: 0.3 + 0.4 * s });
  if (kind === 'rain') Object.assign(o, { cloud: 0, dull: 0.55 + 0.4 * s, rain: 0.35 + 0.65 * s, wind: 0.35 + 0.65 * s });
  if (kind === 'snow') Object.assign(o, { cloud: 0, dull: 0.55 + 0.25 * s, snow: 0.35 + 0.65 * s, wind: 0.15 + 0.5 * s });
  if (kind === 'fog') Object.assign(o, { cloud: 0, dull: 0.25, fog: 0.55 + 0.45 * s, wind: 0.05 });
  return o;
}
export const NONE = Object.freeze({ kind: 'fair', cloud: 0, dull: 0, rain: 0, snow: 0, fog: 0, wind: 0.3 });

const soft = t => t * t * (3 - 2 * t);
/** The weather of a map at a step of the clock: { kind, cloud, dull, rain, snow, fog, wind }. */
export function weatherAt(seed, tick) {
  const n = Math.floor(tick / SPELL), f = tick / SPELL - n, spell = i => looksOf(kindOf(seed, i), chance(seed, i, 'strength')), a = spell(n), kind = kindOf(seed, n);
  if (f <= 1 - TURN) return { kind, ...a };
  const t = (f - 1 + TURN) / TURN, b = spell(n + 1), out = { kind: t < 0.5 ? kind : kindOf(seed, n + 1) }, mix = (k, u) => { out[k] = a[k] + (b[k] - a[k]) * soft(Math.min(1, Math.max(0, u))); };
  for (const k of ['cloud', 'dull', 'fog', 'wind']) mix(k, t);
  for (const k of ['rain', 'snow']) mix(k, b[k] > a[k] ? t * 1.6 - 0.6 : t * 1.6);      // first it grows dull, then it falls; and it stops before it clears
  return out;
}
/** Does snow fall instead of rain at this step of the clock? */
export const coldAt = tick => { const m = (tick % TICKS_PER_YEAR) / TICKS_PER_MONTH; return m >= COLD[0] && m < COLD[1]; };
