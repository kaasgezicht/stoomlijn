// Trains that run without stops, for tests of what goes on under a train (physics, claims, signals, wear, cargo): in the game such a train
// waits (PLAN §119, allstops.test.js); here it runs along the switches as they are set, turns at the end of the line and calls everywhere.
import { World as Real } from '../../sim/world.js';

export const wander = w => { w.orders.idle = () => false; return w; };
export class World extends Real {
  constructor(...a) { super(...a); wander(this); }
  static fromSave(...a) { return wander(Real.fromSave(...a)); }
}
/** Set the switch at a node (facing end i) to its next way. */
export function flip(w, node, i) {
  const T = w.trains, key = e => `${e.x},${e.y},${e.p}`, bs = T.branches(node, i), to = T.way(node, i);
  T.switches.set(key(node.ends[i]), key(bs[(bs.indexOf(to) + 1) % bs.length])); return true;
}
