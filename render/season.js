// The colours of the land through the year (PLAN §91). The year has 24 steps of half a month; at each the grass and what grows on embankments and
// fields has its own ramp, between those of a few chosen months. Month 0 is the first of spring (sim/clock.js). Without a step (tests,
// the land under finer sprites) everything has its summer colours, by which render/fineland.js knows the grounds. Pure JS.
import { C } from './voxel.js';
import { snowStep } from './snow.js';
import { TICKS_PER_MONTH, TICKS_PER_YEAR } from '../sim/clock.js';

export const STAGES = 24;
export const stageOf = tick => Math.floor((((tick % TICKS_PER_YEAR) + TICKS_PER_YEAR) % TICKS_PER_YEAR) / TICKS_PER_MONTH * 2);
/** The month (0..12, the middle of it) that a step stands for. */
export const monthOf = stage => stage / 2 + 0.25;

const R = a => a.map(C);
export const GRASS = R(['#2f5a2e', '#3e7434', '#52903d', '#6aa846', '#87c055', '#a7d36a']);
const KEYS = [
  [0, R(['#35592d', '#467434', '#5e903f', '#79a94a', '#97c05b', '#b6d473'])],      // the first growth over the old grass
  [1.5, R(['#2d632f', '#3b8036', '#509d3f', '#6ab748', '#8ace58', '#aee171'])],    // fresh
  [3.2, GRASS], [4.4, GRASS],
  [5.6, R(['#3a5a2c', '#4d7333', '#678e3d', '#82a548', '#a0ba59', '#bdcd70'])],    // dry at the end of summer
  [7.4, R(['#3f5229', '#546931', '#6e813b', '#899547', '#a5a958', '#c0bc70'])],    // autumn
  [9, R(['#36482d', '#485d38', '#5f7446', '#798a57', '#95a16b', '#b1b885'])],      // winter: dull, but grass
  [11, R(['#38492c', '#4b5f36', '#637744', '#7e8f54', '#9ba768', '#b7bd80'])],
];
const mixed = (a, b, f) => { let c = 255 << 24; for (const s of [0, 8, 16]) c |= Math.round(((a >>> s) & 255) * (1 - f) + ((b >>> s) & 255) * f) << s; return c >>> 0; };
/** Between keyed ramps [[month, ramp], ...] of a year, at a month. */
export function between(keys, month) {
  let i = keys.length - 1; while (i > 0 && keys[i][0] > month) i--; if (keys[i][0] > month) i = keys.length - 1;
  const a = keys[i], b = keys[(i + 1) % keys.length], gap = (b[0] - a[0] + 12) % 12 || 12, f = Math.min(1, ((month - a[0] + 12) % 12) / gap); return a[1] === b[1] ? a[1] : a[1].map((c, k) => mixed(c, b[1][k], f));
}
const grass = Array.from({ length: STAGES }, (_, s) => between(KEYS, monthOf(s)));
export const grassAt = stage => (stage === undefined ? GRASS : grass[stage]);

const done = new Map();
/** Another green, changed as the grass has changed since summer, `part` of the way. The ramp itself without a step. */
export function greenAt(ramp, stage, part = 1) {
  if (stage === undefined || grass[stage] === GRASS) return ramp;
  let l = done.get(ramp); if (!l) done.set(ramp, l = []); if (l[stage]) return l[stage];
  return l[stage] = ramp.map((c, i) => { const k = Math.min(5, Math.round(i * 5 / (ramp.length - 1))); let o = 255 << 24; for (const s of [0, 8, 16]) { const v = (c >>> s) & 255, q = ((grass[stage][k] >>> s) & 255) / ((GRASS[k] >>> s) & 255); o |= Math.max(0, Math.min(255, Math.round(v * (1 + (q - 1) * part)))) << s; } return o >>> 0; });
}

/** What the shape of things does in a year, in few steps, for each takes drawing the land anew: which step of the year the trees' shadows are taken from, and how thick the fallen leaves lie (0..1). */
const SHAPES = [{ from: 2, to: 14, as: 8, litter: 0 }, { from: 15, to: 16, as: 16, litter: 0.4 }, { from: 17, to: 20, as: 19, litter: 1 }, { from: 21, to: 25, as: 23, litter: 0.35 }];
const shape = stage => (stage === undefined ? -1 : SHAPES.findIndex(q => (stage >= q.from && stage <= q.to) || stage + STAGES <= q.to));
/** A number for the shape of things then, snow and ice included: the same number, the same picture of the land. */
export const shapeAt = stage => (stage === undefined ? -1 : shape(stage) + 10 * snowStep(stage));
export const LITTER = 12, LITTER_RAMP = R(['#373623', '#4b472b', '#635b34', '#7c7140', '#95874e', '#ada162']);      // fallen leaves: a ground of their own, no ground of the map
export const shapeOf = stage => SHAPES[shape(stage)] || { as: undefined, litter: 0 };
