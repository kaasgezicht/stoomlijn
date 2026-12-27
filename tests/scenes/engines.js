// The engines after real ones (PLAN §71, §72) beside the 01: side on and at an angle at 4x (main, -angle), at 2x (-2x), 1x (-1x), at night
// (-night), and in the store on a phone (-store). The scene classics is the same for our other engines. Checks that all are drawn fine at 2x and 4x and that a new one is bought by touch.
export const query = '?seed=7&map=256&speed=0&hour=12';
const SHEET = { width: 1760, height: 1400 };
export const wander = true;
export const device = { viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 20000 }); await frames(page); };

/** The sheets for engines K, `parts` of them in all; the last one is bought by touch. */
export const sheets = (K, parts, stores) => async (page, { shot, expect }) => {
  page.setDefaultTimeout(15000);
  const n = await page.evaluate(async K => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { STOCK } = await import('./sim/data.js'), w = game.world, m = w.map;
    w.money.cash = 900000; Object.assign(w.stores.have, { iron: 5000, coal: 2000 }); m.sites.villages.length = 0; m.sites.industries.length = 0; for (const k of Object.keys(STOCK.locos)) w.roster.owned.add(k);
    for (let y = 20; y <= 130; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    // at an angle on the screen (east), or after a curve side on (north-east)
    const put = (x, y, way, k, far) => { layPath(w.track, { x, y, side: 2, h: 0, z: 20 }, way); const d = w.stations.addDepot(x, y), b = w.trains.buy(d.id, k, []), t = w.trains.list.get(b.id); for (let i = 0; i < 3000 && t.odo < far; i++) w.step(); t.v = 0; t.hold = true; return { d: d.id, t: t.id, at: t.path.at(-1) }; };
    window.A = K.map((k, i) => put(40, 60 + i * 2.5 | 0, '18S', k, 9 + i * 0.9)); window.B = K.map((k, i) => put(70 + i * 2, 100 + i * 2, '4S L 24S', k, 11 + (k === 'terrier' ? -1 : 0)));
    layPath(w.track, { x: 40, y: 50, side: 2, h: 0, z: 20 }, '18S'); window.FREE = w.stations.addDepot(40, 50).id;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.clamp(); c.moved = true; };
    return [...A, ...B].map(o => o.at);
  }, K);
  await page.addStyleTag({ content: '#note, #toasts, #build { display: none !important; }' });
  const fine = () => page.evaluate(() => ({ m: game.view.shown.m, n: game.view.extra.filter(s => s.fine).length }));
  const mid = l => [l.reduce((s, p) => s + p.x, 0) / l.length, l.reduce((s, p) => s + p.y, 0) / l.length], a = mid(n.slice(0, K.length)), b = mid(n.slice(K.length));
  const view = async (p, z) => { await page.evaluate(([x, y, k]) => look(x, y, k), [...p, z]); await settle(page); await page.waitForTimeout(z < 0 ? 1500 : 100); await settle(page); };
  await page.setViewportSize(SHEET); await view([b[0] - 3.6, b[1] - 1.6], -1); await shot(); a[0] -= 3.9; a[1] -= 2.7; await view(a, -1); await shot('-angle'); await page.setViewportSize(device.viewport);
  await view(a, 0); const s = await fine(); expect(s.m === 2 && s.n >= parts, `all finer at 2x (${JSON.stringify(s)})`); await shot('-2x');
  await page.evaluate(() => { game.hour = 22; }); await page.setViewportSize(SHEET); await view(a, -1); await shot('-night'); await page.setViewportSize(device.viewport); await page.evaluate(() => { game.hour = 12; }); await view(a, 1); await shot('-1x');
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => game.trains.open('store', FREE)); await frames(page);
  for (const k of stores) {
    await page.tap(`#trains [data-loco="${k}"]`); await page.waitForFunction(q => { const c = document.querySelector(`#trains canvas[data-turn="${q}"]`); return c && c.width === 256; }, k);
    await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 0; }); await page.waitForTimeout(400); await shot(`-store-${k}`);
  }
  const had = await page.evaluate(() => game.world.trains.list.size); await page.tap('#trains [data-act="buy"]'); await frames(page);
  expect(await page.evaluate(() => [...game.world.trains.list.values()].at(-1).loco) === stores.at(-1) && await page.evaluate(() => game.world.trains.list.size) === had + 1, 'bought by touch');
};
export const run = sheets(['terrier', 'stirling', 's36', 'express', 'mallard'], 9, ['s36', 'mallard', 'stirling', 'terrier']);
