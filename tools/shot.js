// Runs scenes in the browser and saves check pictures to shots/.
//   node tools/shot.js            all scenes in tests/scenes/
//   node tools/shot.js boot       one scene
// A scene module exports { query, run(page, ctx) } and optionally `device` (page options:
// viewport, deviceScaleFactor, isMobile, hasTouch) to emulate a phone, `wander`: trains without stops run on, as in tests/sim/wander.js, and `stages`:
// the game as a player gets it, one thing after another (PLAN §118.3); without it a world from the URL has everything open. Fails on any console error,
// page error or failed check (ctx.expect).
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // createRequire honours NODE_PATH; on a Mac: npm i -g playwright

const names = process.argv.slice(2).length ? process.argv.slice(2)
  : readdirSync(join(ROOT, 'tests/scenes')).filter(f => f.endsWith('.js')).map(f => f.replace(/\.js$/, ''));

const PORT = Number(process.env.SHOT_PORT) || 8765;      // check.sh runs groups side by side, a port each
const server = await serve(PORT);
const browser = await chromium.launch();
mkdirSync(join(ROOT, 'shots'), { recursive: true });
let failed = 0; const LIMIT = 120000;

for (const name of names) {
  if (process.env.SHOT_QUEUE) try { mkdirSync(join(process.env.SHOT_QUEUE, name)); } catch { continue; }      // check.sh: another group has this one
  const scene = await import(pathToFileURL(join(ROOT, 'tests/scenes', name + '.js')));
  const page = await browser.newPage(scene.device || { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
  const errors = [], t0 = Date.now();
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  const ctx = {
    /** Open another page of the site (e.g. the demo) in the same browser. */
    open: async path => {
      const p2 = await browser.newPage({ viewport: { width: 1280, height: 760 } });
      p2.on('pageerror', e => errors.push(`${path}: ${e}`));
      await p2.goto(`http://127.0.0.1:${PORT}/${path}`);
      return p2;
    },
    shot: async (suffix = '') => page.screenshot({ path: join(ROOT, 'shots', `${name}${suffix}.png`) }),
    expect: (ok, msg) => { if (!ok) errors.push('check failed: ' + msg); },
  };
  try {
    await page.goto(`http://127.0.0.1:${PORT}/index.html${scene.stages || !scene.query ? scene.query || '' : `${scene.query}&open=1`}`);
    await page.waitForFunction(() => window.game, null, { timeout: 5000 });
    await page.evaluate(() => window.game.ready);                  // a world from the URL is made in a worker
    if (scene.wander) await page.evaluate(() => { window.game.world.orders.constructor.prototype.idle = () => false; });
    let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`stalled: not done after ${LIMIT / 1000} s`)), LIMIT); });      // a browser that stalls fails, it doesn't hang
    try { await Promise.race([scene.run(page, ctx), late]); } finally { clearTimeout(timer); }
  } catch (e) { errors.push(String(e)); }
  if (errors.length) { failed++; console.log(`FAIL scene ${name}\n  ` + errors.join('\n  ')); }
  else console.log(`ok   scene ${name}  -> shots/${name}.png  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  await page.close();
}

await browser.close();
server.close();
process.exit(failed ? 1 : 0);
