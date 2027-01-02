// Reads a measurement a player sent (Settings, Measure performance; PLAN §132.2): node tools/perf.js <file> [<file after>]
// The worst moments and what they have in common. With two files: how smooth zooming was before and after. --save <out>: take the game in it out.
import { readFileSync, writeFileSync } from 'node:fs';
import { unpack, pack } from '../core/compress.js';
import { situations, moments, common, counted, zoomName, SMOOTH } from '../core/perfread.js';

const args = process.argv.slice(2), k = args.indexOf('--save'), out = k >= 0 ? args.splice(k, 2)[1] : null, pct = v => `${Math.round(v * 100)} %`, pad = (v, n) => String(v).padStart(n);
const where = s => `${s.moves} ${Array.isArray(s.zoom) ? s.zoom.join('-') : s.zoom}`.padEnd(14), ms = v => pad(v.toFixed(1), 6);
const most = a => Object.entries({ ...a.parts, rest: a.rest }).filter(e => e[1] >= 0.5).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([p, v]) => `${p} ${v.toFixed(1)}`).join(', ');
if (!args.length) { console.log('node tools/perf.js <file> [<file after>] [--save out.stoom]'); process.exit(1); }
for (const f of args) {
  const d = await unpack(new Uint8Array(readFileSync(f))); if (d.format !== 'stoomlijn-perf') { console.error(`${f}: not a measurement`); process.exit(1); }
  const P = d.pictures, rows = counted(d), zoom = rows.filter(i => P.moves[i] >= 2), fine = a => (a.length ? pct(a.filter(i => P.dt[i] <= SMOOTH).length / a.length) : 'none');
  console.log(`\n${f}\nversion ${d.version}, ${d.when}\nscreen ${d.device.screen.join(' x ')}, dpr ${d.device.dpr}, ${d.device.cores} cores, ${d.device.ua}\n${d.world?.trains} trains, map ${d.world?.size}, sunlight ${d.sunny ? 'on' : 'off'}, memory ${d.memory.length ? `${Math.min(...d.memory.map(m => m[1]))} to ${Math.max(...d.memory.map(m => m[1]))} MB` : 'not told'}`);
  console.log(`${rows.length} pictures. Within ${SMOOTH} ms: ${fine(rows)}; while zooming and just after: ${fine(zoom)} of ${zoom.length} (limit: 95 %)`);
  console.log('\nsituation          n   mean    p95  slowest tenth: ms, and where it went (rest: browser, graphics card, waiting for the screen)');
  for (const s of situations(d)) console.log(`${where(s)}${pad(s.n, 6)} ${ms(s.ms)} ${ms(s.p95)} ${ms(s.worst.ms)}  ${most(s.worst)}`);
  console.log('\nworst moments');
  for (const m of moments(d)) { const i = m.rows.reduce((a, b) => (P.dt[b] > P.dt[a] ? b : a)), z = zoomName(P.zoom[i]); console.log(`${pad(m.t, 4)} s  longest ${ms(m.longest)}, ${m.n} slow, moves ${P.moves[i]} at ${Array.isArray(z) ? z.join('-') : z}, land missing ${P.missing[i]}, asked ${P.queued[i]}+${P.busy[i]}, sprites ${P.sprites[i]}, trains' ${P.bodies[i]}: ${most(m)}`); }
  console.log('\nwhat slow pictures have in common   slow   others'); for (const c of common(d)) if (c.slow > 0.05) console.log(`${c.what.padEnd(46)} ${pad(pct(c.slow), 5)} ${pad(pct(c.others), 6)}`);
  if (out && d.save) { writeFileSync(out, await pack(d.save)); console.log(`\ngame written to ${out}`); }
}
