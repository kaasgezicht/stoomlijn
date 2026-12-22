// The bays of a goods wagon (PLAN §55): the places along it where the crane puts a bundle down and the chute or the doors work.
// `bays` in data/stock.json: tiles from the wagon's middle towards its front; without it one, in the middle. What lies in each
// follows from the tonnes on the wagon alone: hoppers are filled one after another and emptied from the last; bundles lie
// a layer at a time (one in every bay, then the next on top).
import { CARGO } from '../data.js';

const ONE = [0], EPS = 1e-6;
export const baysOf = spec => spec.bays || ONE;
/** How far its bays reach from the middle (tiles). */
export const bayReach = spec => Math.max(...baysOf(spec).map(Math.abs));

/** Tonnes one hopper of a wagon holds. */
export const bayCap = spec => spec.capacity / baysOf(spec).length;
/** How full hopper b is (0..1) with t tonnes on the wagon. */
export const bayFill = (spec, t, b) => Math.max(0, Math.min(1, (t - b * bayCap(spec)) / bayCap(spec)));
/** The hopper to fill next, and the one to empty next. */
export const bayToFill = (spec, t) => Math.min(baysOf(spec).length - 1, Math.floor((t + EPS) / bayCap(spec)));
export const bayToEmpty = (spec, t) => Math.max(0, Math.ceil((t - EPS) / bayCap(spec)) - 1);

/** Where bundle number j of a timber wagon lies: { bay, level }. */
export const bundleAt = (spec, j) => { const n = baysOf(spec).length; return { bay: j % n, level: Math.floor(j / n) }; };
export const bundlesOn = t => Math.round(t / CARGO.bundle);
