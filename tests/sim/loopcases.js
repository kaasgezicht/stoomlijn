// Loops as a player builds them (N1, PLAN §100.1): each case is a line with stations, a loop in some place, made with the Junctions tool or
// from single pieces, with or without signals. run() lets one train go and counts how often it runs tender first.
import { layPath } from '../../sim/track/lay.js';
import { openEnds } from '../../sim/build/pieces.js';
import { anchorAt } from '../../sim/build/templates.js';
import { planLoop, headAt } from '../../sim/build/turnloop.js';
import { flatWorld } from './layouts.js';

const Y = 64, X0 = 40;
/** Loops from single pieces, from (x, Y) back to where they begin: [steps, mirrored]. */
export const BY_HAND = {
  pear: ['7S R 2S R 1S R 2S R 1S R 9S', false], left: ['7S L 2S L 1S L 2S L 1S L 9S', false],
};

/** opts: n (tiles of line), b (second station), ends (loops at 'both', 'east', 'west'), stub (tiles of line past the loop), size, hand, signals, back (starts backwards), route, loco, cars. */
export function build({ n = 60, b = 80, ends = 'both', stub = 0, size = 'small', hand = '', signals = true, back = false, route = true, loco = 'mixed', cars = 2, third = false, depotEnd = false } = {}) {
  const w = flatWorld('loops', 224, 128); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e5 });
  layPath(w.track, { x: X0, y: Y, side: 2, h: 0, z: 16 }, `${n}S`); layPath(w.track, { x: 58, y: Y, side: 2, h: 0, z: 16 }, '2S R 3S');      // the depot's own branch
  const spur = openEnds(w.track, w.graph).find(e => e.y !== Y); let d = null; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [-1, -1], [1, 1]]) if (!d?.id) d = w.stations.addDepot(spur.x + i, spur.y + j);
  if (!d.id) throw new Error(`depot: ${d.why}`);
  for (const east of [true, false]) {
    if (ends !== 'both' && ends !== (east ? 'east' : 'west')) continue;
    const x = east ? X0 + n - stub : X0 - 1 + stub, end = { g: 0, x, y: Y, side: east ? 2 : 0, h: east ? 0 : 4, z: 16 };
    if (hand) layPath(w.track, { x, y: Y, side: end.side, h: end.h, z: 16 }, BY_HAND[hand][0]);
    else {
      const head = stub ? headAt([anchorAt(w.track, x, Y)].map(a => ({ ...a, side: end.side, h: end.h }))[0]) : openEnds(w.track, w.graph).find(e => e.y === Y && (east ? e.x > 80 : e.x < 60)), p = planLoop(w.track, head, size, false);
      if (p.error) throw new Error(p.error); const r = w.builder.loop(p); if (r.status !== 'green') throw new Error(JSON.stringify(r.reasons));
    }
  }
  if (depotEnd) {                                          // a second depot at the east end, and a loop behind it
    const q = w.stations.addDepot(X0 + n - 1, Y); if (!q.id) throw new Error(q.why); const r = w.builder.loop(planLoop(w.track, openEnds(w.track, w.graph).find(e => e.y === Y && e.x > 80), 'small', false)); if (r.status !== 'green') throw new Error(JSON.stringify(r.reasons));
  }
  if (!signals) for (const g of [...w.signals.list.values()]) w.signals.remove(g.x, g.y, g.p, g.s);
  const a = w.stations.add(47, Y, 4), s = w.stations.add(b, Y, 4), c = third && w.stations.add(X0 + n - 6, Y, 4); if (!a.id || !s.id || (third && !c.id)) throw new Error(`station: ${a.why} ${s.why} ${c?.why}`);
  const tr = w.trains.buy(d.id, loco, Array(cars).fill('coach')); if (!tr.id) throw new Error(tr.why);
  if (route) w.orders.set(tr, [{ id: s.id, mode: 'auto' }, { id: a.id, mode: 'auto' }]); if (back) tr.flip = true;
  return { w, tr, a, b: s, c };
}

/** Run it: { calls at the second station, tender (share of the last half of the steps it moved tender first), spots (times it turned on the spot in the last half), loops (did it leave the line's row) }. */
export function run(o, steps = 12000) {
  const { w, tr, b, c } = build(o); let calls = 0, was = 0, moved = 0, back = 0, spots = 0, loops = false, far = 0;
  for (let i = 0; i < steps; i++) {
    const f = tr.flip; w.step(); if (tr.station === b.id && was !== b.id) calls++; if (c && tr.station === c.id && was !== c.id) far++; was = tr.station;
    if (i < steps / 2) continue; if (tr.flip !== f) spots++; const h = tr.path.at(-1); if (Math.abs(h.y - Y) > 3) loops = true; if (tr.v > 0) { moved++; if (tr.flip) back++; }
  }
  return { calls, far, tender: moved ? back / moved : 1, spots, loops };
}
