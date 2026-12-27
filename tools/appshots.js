// Takes the two pictures Chrome shows when it asks to install the game (manifest.json, PLAN §65): a town by the sea with
// a station and a train, on a computer and on a phone.
//   node tools/appshots.js       write icons/shot-wide.png and icons/shot-phone.png (again when the game looks different)
import { createRequire } from 'node:module';
import { serve } from './serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8799, server = await serve(PORT), browser = await chromium.launch();
for (const [file, viewport, deviceScaleFactor, dx] of [['wide', { width: 1280, height: 720 }, 1, 1], ['phone', { width: 390, height: 844 }, 2, 3]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?seed=7&map=512&speed=0`); await page.waitForFunction(() => window.game); await page.evaluate(() => game.ready);
  await page.evaluate(async dx => {
    await game.atlasReady;
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e4 });
    game.view.clock = () => 10;
    for (const v of m.sites.villages) for (const d of [1, 2, 3]) for (const y of [v.y + v.h - 1 + d, v.y - d]) {
      const x = Math.round(v.cx) - 5; let ok = true; const z = m.corner(x, y);
      for (let i = -1; i < 12; i++) { if (!m.inside(x + i, y) || m.flagsAt(x + i, y) & 0x8001) ok = false; for (const j of [0, 1]) if (m.corner(x + i, y + j) !== z) ok = false; }
      if (!ok) continue;
      try { layPath(w.track, { x, y, side: 2, h: 0, z: z * 4 }, '10S'); } catch { continue; }
      const s = w.stations.add(x + 5, y, 5, 'station'), dep = s.why ? s : w.stations.addDepot(x, y); if (dep.why) throw new Error(JSON.stringify(dep));
      w.villages.served(s.id, [v], 190); for (const n of [900, 0]) { w.villages.gain(v, n); do w.step(); while (w.tick % 300); }
      w.orders.idle = () => false; w.trains.buy(dep.id, 'mixed', ['coach', 'coach', 'coach']); for (let i = 0; i < 60; i++) w.step();
      Object.assign(w.stores.have, { wood: 640, iron: 380, coal: 450 }); w.money.cash = 48250;
      const c = game.view.cam; c.lookAtTile(x + dx, v.cy, dx === 1 ? 1 : 0); c.y -= z * 8; c.clamp(); c.moved = true; return;
    }
    throw new Error('no place for the station');
  }, dx);
  await page.evaluate(() => { document.getElementById('note').style.display = 'none'; });
  await page.waitForTimeout(400); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }); await page.waitForTimeout(600);
  await page.screenshot({ path: `icons/shot-${file}.png` }); await page.close();
}
await browser.close(); server.close();
