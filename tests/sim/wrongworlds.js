// No alert in a game that runs well (PLAN §124.3): the automatic player's company for three years; for wrongworlds1 to 3.
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { AutoPlayer } from './autoplayer.js';

/** No "earns nothing" and no "send each other back" in this world, nor three months without money. */
export function calm(seed, years = 3) {
  const w = new World(seed, { size: 256, open: false }), a = new AutoPlayer(w, { lines: 3, grow: true }), said = []; assert.ok(a.expand());
  for (let m = 0; m < years * 12; m++) {
    for (let i = 0; i < 300; i++) { a.play(10); for (const q of w.stuck.list) if (q.kind === 'unpaid' || q.kind === 'shuttle') said.push(`${w.tick}: ${JSON.stringify(q)}`); }
    if (!a.lines.some(l => l.wood) && w.stages.has('wood') && w.money.cash > 30000) a.wood();
  }
  assert.deepEqual(said.slice(0, 3), [], seed); assert.equal(w.books.calls, 0); assert.ok(w.trains.all().length >= 3 && w.money.total.fares > 1e5, `${seed}: ${w.trains.all().length} trains, ${w.money.total.fares}`);
}
