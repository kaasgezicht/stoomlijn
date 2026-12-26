// When does a company reach each stage, and what has it used by then? (PLAN §118) The automatic player on a few worlds, with stores
// that never run out, so that what it needs is counted and not what it can get. Minutes are at 1x. The openings are those planned in
// §118.3; once step S4 has built them, read them from the game instead. Its cash says nothing here: it sells what it has too much of.
//   node tools/pace.js [seed ...]      (d1 s1 b2 g7; two or three minutes for all, side by side)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World } from '../sim/world.js';
import { AutoPlayer } from '../tests/sim/autoplayer.js';
import { GOODS } from '../sim/stores.js';
import { TICKS_PER_MONTH } from '../sim/clock.js';

const PLENTY = 5000, MONTHS = 24;

function run(seed) {
  const w = new World(seed, { size: 256 }), a = new AutoPlayer(w, { lines: 3, grow: true }), out = [], at = {}; for (const k of GOODS) w.stores.have[k] = PLENTY;
  const used = k => Math.round(w.stores.months.reduce((n, e) => n + e.out[k], 0) + w.stores.month.out[k]);
  const note = (l, when = true) => { if (!when || at[l]) return !!at[l]; at[l] = 1; out.push(`${(w.tick / 600).toFixed(1).padStart(6)} min  ${l.padEnd(20)} used ${GOODS.map(k => `${k} ${used(k)}`).join(', ')} · ${w.trains.list.size} trains, ${w.goals.places.size} villages, ${w.passengers.carried} people`); return true; };
  if (!a.expand()) return `== ${seed}: no line`;
  note('first line'); let wood = null, mines = 0;
  for (let m = 1; m <= MONTHS; m++) {
    for (let k = 0; k < TICKS_PER_MONTH; k += 50) {
      a.play(50); note('signals open', w.passengers.carried >= 50); note('second train', w.trains.list.size >= 2);
      note('wood opens', (w.goals.places.size >= 3 && w.trains.list.size >= 2) || w.passengers.carried >= 1000); note('iron opens', w.industries.wood >= 100);
      note('100 t from mines', w.goals.tonnes >= 100); note('track worn', w.wear.stages.some(n => n > 0));
    }
    if (!wood && at['wood opens'] && w.money.cash > 30000) { wood = a.wood(); if (wood) note('wood line'); } else if (wood && at['iron opens'] && mines < 2 && w.money.cash > 60000 && a.works()) note(`mine line ${++mines}`);
  }
  note('the end'); return `== ${seed}\n${out.join('\n')}`;
}

const args = process.argv.slice(2);
if (args[0] === '--one') console.log(run(args[1]));
else for (const s of args.length ? args : ['d1', 's1', 'b2', 'g7']) spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', s], { stdio: 'inherit' });
