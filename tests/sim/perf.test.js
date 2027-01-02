// Measuring while playing (Y2, PLAN §132.2): what the recorder counts, what it costs, that it leaves nothing behind, and what is read from a measurement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Perf, PARTS, NOTES } from '../../core/perf.js';
import { MOVES, verdict, situations, moments, common, zoomName } from '../../core/perfread.js';
import { pack } from '../../core/compress.js';
import { PERF_TEXT } from '../../ui/strings-perf.js';

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.02, `${what}: ${a}, not ${b}`);
/** A measurement made with a clock of our own: pictures is a list of { ms, zoom, moves, land, menu }. */
function made(pictures) {
  let t = 0; const p = new Perf(() => t); p.start();
  for (const q of pictures) { p.picture(t); p.at('land'); t += q.land ?? 2; p.at(null); t += q.ms - (q.land ?? 2); p.note({ zoom: 1, moves: 0, menu: 0, ...q }); }
  p.picture(t); p.stop(); return p.data({ version: 'x', device: { screen: [1, 1, 1] }, world: { trains: 1, size: 1 } });
}

test('time counts for the part at work, not also for the one that called it', () => {
  let t = 0; const p = new Perf(() => t), view = { draw() { t += 1; this.land(); t += 2; }, land() { t += 5; } }; p.start(); p.wrap(view, 'draw', 'screen'); p.wrap(view, 'land', 'land'); p.wrap(view, 'land', 'land');
  p.picture(0); p.at('sim'); t += 3; p.at(null); t += 4; p.at('other'); view.draw(); t += 1; p.at(null); p.note({ zoom: 2, moves: 1 }); t += 6; p.picture(t);
  const C = p.cols; near(C.sim[0], 3, 'sim'); near(C.land[0], 5, 'land'); near(C.screen[0], 3, 'screen'); near(C.other[0], 1, 'other'); near(C.dt[0], 22, 'picture'); assert.equal(C.zoom[0], 2); assert.equal(C.moves[0], 1);
});

test('an error inside a part does not put the clocks out of step', () => {
  let t = 0; const p = new Perf(() => t), o = { bad() { t += 2; throw new Error('x'); } }; p.start(); p.wrap(o, 'bad', 'land'); p.at('sim'); assert.throws(() => o.bad()); t += 1; p.at(null); near(p.sum[PARTS.indexOf('sim')], 1, 'sim'); near(p.sum[PARTS.indexOf('land')], 2, 'land');
});

test('off it leaves nothing behind: methods, own functions and a worker\'s setter are as they were', () => {
  class V { draw() { return 1; } } class W { set onmessage(f) { this.f = f; } get onmessage() { return this.f; } }
  const v = new V(), own = () => 2, o = { own }, w = new W(), heard = () => 3; w.onmessage = heard; const p = new Perf(); p.wrap(v, 'draw', 'land'); assert.ok(!Object.hasOwn(v, 'draw'), 'nothing before it starts');
  p.start(); p.wrap(v, 'draw', 'land'); p.wrap(o, 'own', 'land'); p.wrap(w, 'onmessage', 'arrive'); p.wrap(null, 'x', 'land'); p.wrap(v, 'gone', 'land'); assert.ok(Object.hasOwn(v, 'draw')); assert.equal(v.draw(), 1); assert.equal(w.f(), 3); assert.notEqual(w.f, heard);
  p.stop(); assert.ok(!Object.hasOwn(v, 'draw')); assert.equal(o.own, own); assert.equal(w.onmessage, heard); p.picture(1); p.at('sim'); p.note({}); assert.equal(p.cols.t.length, 0);
});

test('it keeps the last five minutes, all columns as long', () => {
  const d = made(Array.from({ length: 8000 }, (_, i) => ({ ms: 50, zoom: i < 1000 ? 4 : 1 }))), P = d.pictures, n = P.t.length; assert.ok(Math.abs(P.t[n - 1] - P.t[0] - 300e3) < 100, `${P.t[n - 1] - P.t[0]} ms`);
  for (const k of [...NOTES, ...PARTS]) assert.equal(P[k].length, n, k); assert.ok(P.zoom.every(z => z === 1), 'the oldest went');
});

test('measuring costs less than 0.3 ms a picture', () => {
  const p = new Perf(), o = { f() {} }; p.start(); p.wrap(o, 'f', 'land'); const t0 = performance.now();
  for (let i = 0; i < 4000; i++) { p.picture(i * 16); for (let k = 0; k < 12; k++) p.at('sim'); for (let k = 0; k < 120; k++) o.f(); p.note({ zoom: 1 }); } const ms = (performance.now() - t0) / 4000; p.stop(); assert.ok(ms < 0.3, `${ms.toFixed(3)} ms`);
});

test('the line at the end names where it was slowest and what the time went to', () => {
  const still = Array.from({ length: 200 }, () => ({ ms: 16 })), zoom = Array.from({ length: 40 }, () => ({ ms: 34, zoom: 1.3, moves: 2, land: 25 })), d = made([...still, ...zoom, { ms: 5000 }, ...Array.from({ length: 30 }, () => ({ ms: 200, menu: 1 }))]);
  assert.equal(PERF_TEXT.verdict(verdict(d)), 'Slowest while zooming between 1x and 2x: 34 ms a picture, most of it the land.'); assert.ok(moments(d).every(m => m.longest < 100), 'not the menu, not out of sight'); assert.equal(common(d)[0].slow, 1);
  const jerks = made(still.map((q, i) => (i % 20 ? q : { ms: 90, land: 3 }))), v = verdict(jerks); assert.ok(!v.smooth && v.worst > 45 && v.ms < 21, 'a few long ones among many short ones are no smooth picture'); assert.match(PERF_TEXT.verdict(v), /at the worst moments, most of it the browser and the screen/);
  assert.match(PERF_TEXT.verdict(verdict(made(still))), /^Smooth everywhere/); assert.equal(verdict(made(still.slice(0, 3))), null); assert.equal(situations(d)[0].moves, 'zoom');
});

test('every zoom has a name, every part and movement words', () => {
  assert.deepEqual([4, 2, 1, 0.5, 0.25, 0.1].map(zoomName), ['4', '2', '1', '1/2', '1/4', 'map']); assert.deepEqual(zoomName(1.5), ['1', '2']); assert.deepEqual(zoomName(0.3), ['1/4', '1/2']);
  for (const most of [...PARTS, 'rest']) for (const moves of MOVES) for (const zoom of ['2', 'map', ['1', '2']]) assert.ok(!/undefined/.test(PERF_TEXT.verdict({ smooth: false, moves, zoom, ms: 30, worst: 60, most })), most);
});

test('tools/perf.js reads both forms of the file, and says what slow pictures share', async () => {
  const d = made([...Array.from({ length: 100 }, () => ({ ms: 16 })), ...Array.from({ length: 20 }, () => ({ ms: 50, zoom: 1.3, moves: 2, land: 30, missing: 4 }))]); Object.assign(d.device, { dpr: 2, cores: 4, ua: 'test' });
  const at = mkdtempSync(join(tmpdir(), 'perf-')); writeFileSync(join(at, 'a.stoomperf'), await pack(d)); writeFileSync(join(at, 'b.txt'), JSON.stringify(d));
  const out = execFileSync('node', ['tools/perf.js', join(at, 'a.stoomperf'), join(at, 'b.txt')], { encoding: 'utf8' }); assert.equal(out.match(/zoom 1-2 +20 +50\.0/g)?.length, 2, out); assert.match(out, /land missing in view +100 % +0 %/); assert.match(out, /zooming and just after: 0 % of 20/);
});
