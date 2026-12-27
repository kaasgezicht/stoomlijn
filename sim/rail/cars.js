// What a train is made of: the cars of an engine and its wagons, their length, price and what an engine pulls uphill. No world in it.
import { STOCK } from '../data.js';
import { MAX_GRADE } from '../track/track.js';

export const G = 9.81, ROLL = 0.002, GRADE_PER_Q = 0.0125;        // a quarter level per tile reads as a 1.25 % grade

/** Tonnes an engine pulls up the steepest slope (track.js MAX_GRADE) without slipping. */
export const slopeLoad = k => STOCK.locos[k].te / (G * (MAX_GRADE * GRADE_PER_Q + ROLL)) - STOCK.locos[k].mass;
/** The cars of a consist, front to back: [{ model, len, loco }]. */
export function partsOf(loco, wagons) {
  const out = STOCK.locos[loco].parts.map(p => ({ ...p, loco: true }));
  for (const w of wagons) for (const p of STOCK.wagons[w].parts) out.push({ ...p, loco: false });
  return out;
}
export const lengthOf = parts => parts.reduce((s, p) => s + p.len, 0) + STOCK.gap * (parts.length - 1);
export const priceOf = (loco, wagons) => STOCK.locos[loco].price + wagons.reduce((s, w) => s + STOCK.wagons[w].price, 0);

/** Length of the wagons alone (tiles): what needs a platform; longer than it, the train stands longer. */
export const carsLen = (loco, wagons) => (wagons.length ? lengthOf(partsOf(loco, wagons)) - lengthOf(partsOf(loco, [])) - STOCK.gap : 0);
