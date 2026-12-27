// The DR Class 01 at double density (PLAN §59): in the store on a phone (-store), in the world at 2x by day (main) and in the
// evening in a station (-night). Checks that the finer sprites are made on the device (nothing fetched but code), used at 2x only, and that a coarser train beside it still shows.
export const wander = true;
export const query = '?seed=7&map=256&speed=0&hour=12';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  const asked = []; page.on('request', q => { if (/atlas\/fine/.test(q.url())) asked.push(q.url()); });
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 900000; Object.assign(w.stores.have, { iron: 5000, coal: 2000 }); m.sites.villages.length = 0; m.sites.industries.length = 0;
    w.passengers.carried = 1000; for (const k of ['goods', 'heavy', 'express']) w.roster.own?.add?.(k);
    for (let y = 40; y <= 110; y++) for (let x = 30; x <= 110; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 40, y: 60, side: 2, h: 0, z: 20 }, '50S'); layPath(w.track, { x: 40, y: 64, side: 2, h: 0, z: 20 }, '50S'); w.stations.add(56, 60, 8, 'station'); window.D = [60, 64].map(y => w.stations.addDepot(40, y).id);
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.clamp(); c.moved = true; }; look(60, 62, 1);
  });
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' }); await settle(page);
  const made = () => page.evaluate(() => game.atlas.close.info().fine); expect(await page.evaluate(() => ![...game.atlas.close.made.keys()].some(k => /^(loco|tender)/.test(k))), 'no engine made before one is near (what stands in sight may be made ahead, PLAN §87)');
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => game.trains.open('store', D[0])); await frames(page);
  await page.tap('#trains [data-loco="express"]'); if (await page.$('#trains [data-act="buyPlans"]')) await page.tap('#trains [data-act="buyPlans"]');
  await page.waitForFunction(() => { const c = document.querySelector('#trains canvas[data-turn="express"]'); return c && c.width === 256; });
  expect(asked.length === 0 && await made() > 0, `made here, no file fetched (${asked.length})`); await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 0; }); await page.waitForTimeout(400); await shot('-store');
  // its wheels turn on the turntable, also between two headings
  const turning = await page.evaluate(async () => { const c = document.querySelector('#trains canvas[data-turn="express"]'), g = c.getContext('2d'), wait = () => new Promise(r => requestAnimationFrame(r)); let n = 0, k = c.dataset.k, last = g.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < 60; i++) { await wait(); const d = g.getImageData(0, 0, c.width, c.height).data; if (c.dataset.k === k && d.some((v, q) => v !== last[q])) n++; k = c.dataset.k; last = d; } return n; });
  expect(turning > 3, `the wheels turn on the turntable (${turning})`);
  await page.setViewportSize({ width: 1280, height: 800 });
  const at = await page.evaluate(() => { game.trains.open(null); const w = game.world, a = w.trains.buy(D[0], 'express', ['coach', 'coach', 'coach']), b = w.trains.buy(D[1], 'mixed', ['coach', 'coach']), t = w.trains.list.get(a.id); for (let i = 0; i < 4000 && t.path.at(-1).x < 62; i++) w.step(); const h = t.path.at(-1); look(h.x - 3, h.y - 3, 0); return { a, b, x: h.x }; });
  await settle(page); await shot();
  const seen = () => page.evaluate(() => ({ m: game.view.shown.m, n: game.view.extra.filter(s => s.fine).length, all: game.view.extra.length }));
  let s = await seen(); expect(s.m === 2 && s.n === 5, `engine, tender and the three coaches finer at 2x (${JSON.stringify([s, at])})`);
  await page.evaluate(() => { game.hour = 21; }); await settle(page); await shot('-night');
  await page.evaluate(() => look(60, 62, 1)); await settle(page); s = await seen(); expect(s.m === 1 && s.n === 0, `the plain ones at 1x (${JSON.stringify(s)})`); await shot('-1x');
}
