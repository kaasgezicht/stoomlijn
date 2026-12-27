// What running out of coal does to a whole company (PLAN §125.2): the automatic player's lines in a world, then no coal in store and nobody who buys any. Trains wait
// where coal will come; at most one in twenty may run dry on the open line. Then 50 t for each train is bought and all go on. For coalworlds1.test.js and coalworlds2.test.js.
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { TICKS_PER_MONTH } from '../../sim/clock.js';
import { AutoPlayer } from './autoplayer.js';

/** Returns { trains, dry (how many of them ran dry on the open line) }. */
export function runOut(seed) {
  const w = new World(seed, { size: 256, open: false }), a = new AutoPlayer(w, { lines: 3, grow: true }), dry = new Set(); assert.ok(a.expand());
  for (let m = 0; m < 14; m++) { a.play(TICKS_PER_MONTH); if (!a.lines.some(l => l.wood) && w.stages.has('wood') && w.money.cash > 30000) a.wood(); }
  const T = () => [...w.trains.list.values()].filter(t => !w.orders.idle(t)), all = T(); a.coal = () => {}; w.stores.have.coal = 0; for (const t of all) t.coal = Math.min(t.coal, 1.5 + t.id * 0.3);
  const look = () => { for (const t of T()) if (t.coal <= 0 && !w.coaling.place(t)) dry.add(t.id); };
  let n = 0; for (; n < 24 * TICKS_PER_MONTH && !T().every(t => t.nocoal || t.behind); n += 10) { a.play(10); look(); }
  assert.ok(T().some(t => t.nocoal), `${seed}: they wait`); assert.ok(w.stuck.list.some(q => q.kind === 'coal') || w.stuck.look() || w.stuck.list.some(q => q.kind === 'coal'), 'and the player is told');
  w.stores.have.coal = 50 * all.length; const at = new Map(T().map(t => [t.id, `${t.path.at(-1).x},${t.path.at(-1).y}`])); const went = new Set(); for (let i = 0; i < 6000 && went.size < at.size; i += 10) { a.play(10); for (const t of w.trains.list.values()) if (at.has(t.id) && `${t.path.at(-1).x},${t.path.at(-1).y}` !== at.get(t.id)) went.add(t.id); }
  assert.equal(went.size, at.size, `${seed}: all go on`); return { trains: all.length, dry: dry.size };
}
export function worlds(seeds) { let trains = 0, dry = 0; for (const s of seeds) { const r = runOut(s); trains += r.trains; dry += r.dry; } assert.ok(trains >= seeds.length * 2, `${trains}`); assert.ok(dry * 20 <= trains, `${dry} of ${trains} ran dry on the line`); }
