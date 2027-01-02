// Who goes first from a red signal (PLAN §132.1): of the trains that stand at a red signal for the same block the one that has stood longest (tr.red, the step it came
// there; 0: it does not). Each asks for the way twice a second, in a step of its own; when one asks, those that were there before it ask first. Or a train with a
// higher number stood for twelve minutes while four others, that came later, went before it.
import { nextPiece } from './path.js';

/** Does tr ask for the way in this step? */
export const asks = (world, tr) => tr.v === 0 && tr.atRed && !!tr.behind && !tr.hold && !tr.wait && !tr.inside && world.tick % 5 === tr.id % 5;
/** The block behind the red signal tr stands at, or 0. */
function block(world, tr) {
  const q = tr.path[tr.path.length - 1], S = world.signals, n = S.at(q) && nextPiece(world, q, tr); return n ? S.parts().get(world.claims.key(n)) : 0;
}
/** The trains that stand at red for the same block and came there before tr, the longest first. */
export function before(world, tr) {
  const mine = tr.red && world.signals.size ? block(world, tr) : 0; if (!mine) return [];
  return [...world.trains.list.values()].filter(o => o !== tr && o.red && o.red < tr.red && o.v === 0 && o.atRed && o.behind && !o.hold && !o.wait && !o.inside && block(world, o) === mine).sort((a, b) => a.red - b.red);
}
/** run(tr, turn) for every train once, in their order, but those that stand at red longest before one that asks. */
export function inTurn(world, run) {
  const done = new Set(), go = (tr, turn) => { if (!done.has(tr)) { done.add(tr); run(tr, turn); } };
  for (const tr of world.trains.list.values()) { if (asks(world, tr)) for (const o of before(world, tr)) go(o, true); go(tr, false); }
}
