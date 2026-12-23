// The rail survey (PLAN §82.1): what the building tools say to every case and to thousands of random
// lines, counted by fault; the groups run side by side.
//   node tools/rails.js [group ...] [--few] [--codes] [--say fault [n]] [--record]
// --record: write the counts of the short survey for the tests (after faults were mended, never to let more in).
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FAULTS } from '../tests/sim/railjudge.js';
import { GROUPS, survey } from '../tests/sim/railsurvey.js';

const args = process.argv.slice(2), record = args.includes('--record'), few = record || args.includes('--few'), say = args.indexOf('--say'), named = args.filter(a => GROUPS[a]);
if (process.send) process.send(survey(named[0], { few }), () => process.exit(0));
else {
  const todo = named.length ? named : Object.keys(GROUPS), got = {}, me = fileURLToPath(import.meta.url);
  todo.sort((a, b) => (b === 'rivers') - (a === 'rivers') || (b === 'hills') - (a === 'hills'));      // the longest first
  const next = () => { const g = todo.shift(); return g && new Promise((ok, no) => { const c = fork(me, [g, ...(few ? ['--few'] : [])]); c.on('message', m => { got[g] = m; }); c.on('exit', () => (got[g] ? ok() : no(new Error(`${g} stopped`)))); }).then(next); };
  await Promise.all([next(), next(), next(), next()]);
  const order = Object.keys(GROUPS).filter(g => got[g]), faults = {};
  for (const g of order) for (const [k, v] of Object.entries(got[g].faults)) (faults[k] ||= []).push([g, v]);
  console.table(Object.fromEntries(order.map(g => [g, got[g].count])));
  const sum = v => v.reduce((a, [, n]) => a + n, 0);
  console.table(Object.fromEntries(Object.entries(faults).sort((a, b) => sum(b[1]) - sum(a[1])).map(([k, v]) => [k, { step: FAULTS[k][0], times: sum(v), where: v.map(q => q.join(' ')).join(', ') }])));
  if (args.includes('--codes')) for (const g of order) for (const [k, n] of Object.entries(got[g].codes).sort()) console.log(String(n).padStart(6), g, k);
  if (record) writeFileSync(new URL('../tests/sim/railrecord.json', import.meta.url), `{\n${order.map(g => { const { s, right, ...count } = got[g].count; return `  ${JSON.stringify(g)}: ${JSON.stringify({ ...count, faults: got[g].faults })}`; }).join(',\n')}\n}\n`);
  if (say >= 0) for (const g of order) for (const t of (got[g].cases[args[say + 1]] || []).slice(0, +args[say + 2] || 5)) console.log(`${g}: ${t}`);
}
