// Benchmark: a scripted flight over a 2048x2048 map at every zoom level, over 5 000 tiles
// of track built along the way with its earthworks (phase C on).
// Measures map generation, frame times, main-thread draw time per frame, chunk
// drawing in the workers, how often chunks were still missing, and cache memory.
//   node tools/bench.js          run and compare with bench/baseline.json
//   node tools/bench.js --save   run and store the result as the new baseline
//   node tools/bench.js --no-track   the same flight over bare land, to compare (never saved)
//   node tools/bench.js --trains 100   the flight over a network of 512x512 tiles with that many trains and
//                                signals, at 1x and at 4x game speed (never saved; on level land)
//   node tools/bench.js --grand   over a grand station of 8 tracks and 16 tiles, crowded, with 8 trains (never saved)
//   node tools/bench.js --cities  the flight over a map where every village is a city, and how long one takes to grow (never saved)
//   SPEED=0 node tools/bench.js  with the game paused;  HOUR=22  at that hour of the day, HOUR=12 always by daylight;  MONTH=10.2 at that time of the year (from March);  WEATHER=fog
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8790;
const LEGS = [  // zoom index, seconds, speed in screen px per second
  { zoom: 1, s: 5, v: 700, name: '1x' }, { zoom: 2, s: 4, v: 700, name: '1/2' },
  { zoom: 3, s: 4, v: 700, name: '1/4' }, { zoom: 4, s: 1.5, v: 0, name: 'map' },
];

const server = await serve(PORT);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${PORT}/index.html?map=2048&seed=bench&open=1&speed=${process.env.SPEED ?? 1}${process.env.HOUR ? `&hour=${process.env.HOUR}` : ''}${process.env.WEATHER ? `&weather=${process.env.WEATHER}` : ''}${process.env.MONTH ? `&month=${process.env.MONTH}` : ''}`);
await page.waitForFunction(() => window.game?.view);

const NO_TRACK = process.argv.includes('--no-track');   // the same flight over bare land, to compare
const TRAINS = process.argv.includes('--trains') ? +process.argv[process.argv.indexOf('--trains') + 1] || 100 : 0;
const GRAND = process.argv.includes('--grand'), CITIES = process.argv.includes('--cities');
const result = await page.evaluate(async ([legs, noTrack, trains, grand, cities]) => {
  const g = window.game, wv = g.view, cam = wv.cam;
  const draw = wv.draw.bind(wv);
  let drawMs = [];
  wv.draw = () => { const t = performance.now(); draw(); drawMs.push(performance.now() - t); };
  const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2); };
  const out = { genMs: +g.genMs.toFixed(0), legs: {} };
  // track under the flight, built as players build it (level stretches of 20 tiles with their
  // earthworks; a stretch that can't be built is left out): rows 296..416, x 300 to 1400
  const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
  const w = g.world, t0 = performance.now();
  w.money.cash = 1e9; Object.assign(w.stores.have, { wood: 1e7, iron: 1e7, coal: 1e7 });      // building costs these
  let home = [300, 300];
  if (cities) {
    const ms = [], vs = w.map.sites.villages; for (const v of vs) for (const l of [1, 2, 3]) { const t = performance.now(); w.villages.grow(v, l); ms.push(performance.now() - t); }
    const v = [...vs].sort((a, b) => Math.hypot(a.cx - 500, a.cy - 500) - Math.hypot(b.cx - 500, b.cy - 500))[0]; home = [v.cx, v.cy]; legs = legs.map(l => ({ ...l, v: l.v / 7 }));
    out.cities = { n: vs.length, homes: Math.round(vs.reduce((s, q) => s + q.built, 0)), growP50: pct(ms, 0.5), growMax: pct(ms, 1) };
  } else if (grand) {
    const { layPath } = await import('./sim/track/lay.js'), m = w.map, x = 300, y = 300; home = [x + 8, y - 6];
    for (let j = y - 40; j <= y + 40; j++) for (let i = x - 40; i <= x + 90; i++) { m.setCorner(i, j, 6); m.setGround(i, j, 0); m.setFlags(i, j, 0); }
    m.sites.villages.push({ id: 9999, x: x + 4, y: y - 20, w: 9, h: 9, cx: x + 8, cy: y - 16, built: 60, name: 'Bench' });
    layPath(w.track, { x, y, side: 2, h: 0, z: 24 }, '80S'); w.passengers.carried = 9000; for (const u of ['junction', 'grand']) w.upgrades.give(u); const s = w.stations.add(x + 3, y, 8); w.builder.resize(s.id, -1, 8 + s.x - x); w.builder.upgrade(s.id); w.builder.upgrade(s.id); w.builder.resize(s.id, 1, 16);
    for (const n of [1, 2, 1, 2, 1, 2, 1]) if (s.tracks.length < 8) w.builder.addTracks(s.id, -1, n, true);
    const d = w.stations.addDepot(x + 79, y);
    for (const o of s.tracks) { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach', 'coach']); if (t.why) continue; w.orders.set(t, [{ id: s.id, lane: y + o }]); for (let i = 0; i < 4000 && !(t.station === s.id && t.v === 0); i++) w.step(); t.hold = true; }
    w.passengers.waiting.set(s.id, { n: 1900, acc: 0, wait: 0 }); out.grand = { cls: s.cls, tracks: s.tracks.length, len: s.len, trains: w.trains.list.size }; legs = legs.map(l => ({ ...l, v: 0 })); legs.unshift({ zoom: 0, s: 4, v: 0, name: '2x' });
  } else if (trains) {
    const { bigNetwork } = await import('./tests/sim/layouts.js'), m = w.map;
    m.heights.fill(4); m.ground.fill(0); m.setSites([], { ...m.sites, industries: [], villages: m.sites.villages });
    for (let i = 0; i < m.flags.length; i++) m.flags[i] &= 0x3f00;                     // trees and rocks stay
    m.changed(0, 0, m.w - 1, m.h - 1);
    w.orders.idle = () => false;                                                      // trains without stops run on, as in tests/sim/wander.js: most of them have none here
    const net = bigNetwork(w, 1, { x0: 200, y0: 200, signals: 'path' });
    for (let i = 0; w.trains.list.size < trains && i < 6000; i++) { if (i % 10 === 0) net.add(); w.step(); }
    const ms = [], all = [...w.trains.list.values()], went = new Set(); for (let i = 0; i < 300; i++) { const t = performance.now(); w.step(); ms.push(performance.now() - t); for (const tr of all) if (tr.v > 0) went.add(tr); }
    out.trains = { n: all.length, went: went.size, idle: all.filter(tr => !tr.orders?.length).length, signals: w.signals.size, stepP50: pct(ms, 0.5), stepP95: pct(ms, 0.95) };
    legs = [1, 4].flatMap(sp => legs.map(l => ({ ...l, speed: sp, name: `${l.name} ${sp}×` })));
  } else if (!noTrack) for (let y = 296; y <= 416 && w.track.count < 5000; y += 10) for (let x = 300; x < 1400 && w.track.count < 5000; x += 20) {
    const p = planPieces(w.track, { ...headOnGround(w.map, x, y, 0) }, [['20S']]);
    if (!p.error) w.builder.build(p.pieces, p.spans);
  }
  out.track = { tiles: w.track.count, edges: w.graph.edges.size, layMs: +(performance.now() - t0).toFixed(0) };
  cam.lookAtTile(...home, 1);
  for (const leg of legs) {
    if (trains) { cam.lookAtTile(300, 300, 1); g.loop.setSpeed(leg.speed); }
    cam.step(leg.zoom - cam.zoom);
    const step0 = g.loop.totalSteps; let slowed = 0;
    drawMs = []; let frames = [], missing = 0, n = 0, last = performance.now();
    const t0 = last, drawn0 = wv.chunks.stats.drawn;
    await new Promise(done => {
      const tick = now => {
        const dt = (now - last) / 1000; last = now;
        frames.push(dt * 1000);
        cam.pan(leg.v * dt * 0.8, leg.v * dt * 0.45);   // fly south-east, across the map
        n++; if (wv.last.missing) missing++; if (g.loop.slowed) slowed++;
        if (now - t0 < leg.s * 1000) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    const ci = wv.chunks.info();
    out.legs[leg.name] = { fps: +(n / leg.s).toFixed(1), frameP50: pct(frames, 0.5), frameP95: pct(frames, 0.95),
      drawP50: pct(drawMs, 0.5), drawP95: pct(drawMs, 0.95), missingFrames: +(100 * missing / n).toFixed(1),
      chunksDrawn: ci.drawn - drawn0, chunkMs: ci.avgMs, cacheMB: ci.mb, stepsPerS: +((g.loop.totalSteps - step0) / leg.s).toFixed(1), slowedFrames: +(100 * slowed / n).toFixed(1) };
  }
  out.heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(0) : null;
  out.workers = wv.chunks.pool.length;
  return out;
}, [LEGS, NO_TRACK, TRAINS, GRAND, CITIES]);

await browser.close();
server.close();
result.date = new Date().toISOString().slice(0, 10);
result.machine = 'headless Chromium (software rendering); compare like with like';

const file = join(ROOT, 'bench/baseline.json');
console.log(`map 2048² generated in ${result.genMs} ms · ${result.workers} workers · heap ${result.heapMB} MB · track ${result.track.tiles} tiles, ${result.track.edges} edges, laid in ${result.track.layMs} ms`);
if (TRAINS) console.log(`${result.trains.n} trains (${result.trains.went} moved within half a minute, ${result.trains.idle} without stops), ${result.trains.signals} signals; a step takes p50/p95 ${result.trains.stepP50}/${result.trains.stepP95} ms`);
if (CITIES) console.log(`cities: ${JSON.stringify(result.cities)}`);
if (GRAND) console.log(`station: ${JSON.stringify(result.grand)}`);
const base = !TRAINS && !GRAND && !CITIES && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
for (const [name, r] of Object.entries(result.legs)) {
  const b = base?.legs?.[name];
  const vs = b ? `  (baseline draw p95 ${b.drawP95} ms, ${b.fps} fps)` : '';
  console.log(`${name.padEnd(TRAINS ? 7 : 4)} ${String(r.fps).padStart(5)} fps · frame p95 ${r.frameP95} ms · draw p50/p95 ${r.drawP50}/${r.drawP95} ms · missing ${r.missingFrames}% · ${r.chunksDrawn} chunks @ ${r.chunkMs} ms · cache ${r.cacheMB} MB${TRAINS ? ` · ${r.stepsPerS} steps/s, slowed in ${r.slowedFrames}% of frames` : ''}${vs}`);
}
if (errors.length) { console.log('ERRORS\n  ' + errors.join('\n  ')); process.exit(1); }
if (process.argv.includes('--save') && !NO_TRACK && !TRAINS && !GRAND && !CITIES) { mkdirSync(join(ROOT, 'bench'), { recursive: true }); writeFileSync(file, JSON.stringify(result, null, 1) + '\n'); console.log('saved bench/baseline.json'); }
