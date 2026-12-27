// The five upgrades of S6 (PLAN §118.7), before and after. Main picture: a train on treated sleepers and steel rails with its hoses, thin smoke. -before, -after: the same place at 2x, bought
// in between; -before4, -after4: 4x; -wide: 1x; -crew: a repair engine with two crews; -crew1: with one; -store, -phone: the cards; the time a frame takes, before and after.
export const query = '?seed=7&map=256&speed=0&hour=12&weather=clear';
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };
const settle = page => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 25000 });
const wait = (page, n = 400) => page.waitForTimeout(n), NEW = ['sleepers', 'rails', 'brakes', 'firing', 'crew'];

export async function run(page, { shot, expect }) {
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 30; y <= 110; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 8); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 200000; Object.assign(w.stores.have, { iron: 900, wood: 900, coal: 300 });
    layPath(w.track, { x: 24, y: 60, side: 2, h: 0, z: 32 }, '90S'); layPath(w.track, { x: 24, y: 72, side: 2, h: 0, z: 32 }, '50S'); const d = w.stations.addDepot(24, 60), e = w.stations.addDepot(24, 72), K = x => w.trains.key(x, 72, 0);
    const s = w.stations.add(90, 60, 4), t = w.trains.buy(d.id, 'mixed', ['coach', 'longTimber', 'coach']), c = w.trains.buy(e.id, 'crane', []); w.orders.set(t, [{ id: s.id }]); t.hold = false;
    for (let x = 44; x < 54; x++) { w.wear.set(K(x), 0.9 * TRACK.life); w.repair.add(c, K(x)); } c.hold = false; for (let x = 50; x < 56; x++) w.wear.set(w.trains.key(x, 60, 0), 0.75 * TRACK.life);
    for (let i = 0; i < 6000 && !(t.path.at(-1).x >= 48); i++) w.step(); window.ids = { t: t.id, c: c.id, d: d.id }; window.look = (x, y, z) => { const v = game.view.cam; v.lookAtTile(x, y, z); v.y -= 64; v.clamp(); v.moved = true; game.teller.clear(); document.querySelector('#note').hidden = true; }; game.trains.open(null);
    window.cost = async () => { const a = []; for (let i = 0; i < 90; i++) { await new Promise(requestAnimationFrame); game.view.cam.moved = true; const q = performance.now(); game.view.draw(); a.push(performance.now() - q); } return a.sort((x, y) => x - y)[45]; };
  });
  const see = async (x, y, z) => { await page.evaluate(p => look(...p), [x, y, z]); await wait(page); await settle(page); await wait(page, 900); }, cost = {};
  const z4 = -1, z2 = 0, z1 = 1; expect(await page.evaluate(z => z.map(i => { game.view.cam.lookAtTile(48, 60, i); return game.view.cam.vis; }).join(), [z4, z2, z1]) === '4,2,1', 'the zooms');
  const all = async tag => { await see(47, 60, z2); await shot(`-${tag}`); cost[tag] = await page.evaluate(() => cost()); await see(47.5, 60, z4); await shot(`-${tag}4`); cost[`${tag}4`] = await page.evaluate(() => cost()); };
  await all('before');
  await page.evaluate(k => { const w = game.world; for (const g of ['bulk', 'ore', 'coal', 'mended']) w.goals.done.add(g); for (const u of k) if (w.builder.upgrades(u)) throw new Error(u); }, NEW); await all('after');
  console.log('a frame, ms:', Object.entries(cost).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')); for (const z of ['', '4']) expect(cost[`after${z}`] < cost[`before${z}`] * 1.25 + 1, `a frame takes as long as before (${cost[`before${z}`]}, ${cost[`after${z}`]})`);
  await see(47, 64, z1); await shot('-wide'); await see(47, 60, z2); await shot(); await page.evaluate(() => game.world.upgrades.drop('crew'));
  await page.evaluate(() => { const w = game.world, c = w.trains.list.get(ids.c); for (let i = 0; i < 6000 && !(c.mending > 11 && c.mending < 14); i++) w.step(); }); await see(43.5, 72, z4); await shot('-crew1');
  await page.evaluate(() => game.world.upgrades.give('crew'));
  await page.evaluate(() => { const w = game.world, c = w.trains.list.get(ids.c); for (let i = 0; i < 6000 && !(c.job.size && c.mending > 11 && c.mending < 15); i++) w.step(); }); await see(44.5, 72, z4); await shot('-crew');
  // the cards, on a desktop and by touch
  await page.evaluate(() => { const w = game.world; for (const u of ['sleepers', 'rails', 'brakes', 'firing', 'crew']) w.upgrades.drop(u); w.goals.done = new Set(['bulk', 'ore', 'coal', 'mended']); game.trains.open('store', ids.d); }); await page.click('#trains [data-tab="upgrades"]'); await wait(page); await page.evaluate(() => document.querySelector('#trains [data-act="upgrade:sleepers"]').scrollIntoView({ block: 'center' })); await wait(page); await shot('-store');
  await page.evaluate(() => document.querySelector('#trains [data-act="upgrade:crew"]').scrollIntoView({ block: 'center' })); await wait(page); await shot('-store2');
  await page.setViewportSize({ width: 390, height: 780 }); await wait(page); const at = await page.evaluate(() => { const e = document.querySelector('#trains [data-act="upgrade:rails"]'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.touchscreen.tap(...at); await wait(page); expect(await page.evaluate(() => game.world.upgrades.has('rails') && game.world.track.made === 2), 'bought by touch, and the track is new'); await shot('-phone');
}
