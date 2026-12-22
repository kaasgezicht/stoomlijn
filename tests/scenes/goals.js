// Milestones and upgrades (PLAN §56). Main picture: a steel arch bridge over a wide valley with a train on it. -goals: the
// milestones page. -news: one is reached. -store, -store2: the upgrades in the store. -phone, -phone-store: by touch.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };

const settle = page => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0; }, null, { timeout: 20000 });
const wait = (page, n = 350) => page.waitForTimeout(n);
const middle = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);

export async function run(page, { shot, expect }) {
  const id = await page.evaluate(async () => {
    await game.atlasReady;
    const { layPath } = await import('./sim/track/lay.js'), { planPieces } = await import('./sim/build/pieces.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 20; y <= 110; y++) for (let x = 20; x <= 120; x++) { m.setCorner(x, y, x > 46 && x < 75 ? 3 : 8); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 200000; Object.assign(w.stores.have, { iron: 900, wood: 900, coal: 300 }); w.upgrades.give('steel');
    layPath(w.track, { x: 24, y: 60, side: 2, h: 0, z: 32 }, '21S'); const d = w.stations.addDepot(24, 60);
    const p = planPieces(w.track, { x: 45, y: 60, side: 2, h: 0, z: 32 }, [['S'], { span: 'bridge', type: null, grade: '' }, ['8S']]), r = w.builder.build(p.pieces, p.spans);
    const t = w.trains.buy(d.id, 'mixed', ['coach', 'coach', 'first']); for (let i = 0; i < 6000 && w.trains.list.get(t.id).path.at(-1).x < 60; i++) w.step(); window.kind = r.why || p.spans[0].span.type;
    const c = game.view.cam; c.lookAtTile(61, 60, 1); c.y -= 60; c.clamp(); c.moved = true; return d.id;
  });
  await page.evaluate(() => { game.trains.open(null); }); await wait(page); await settle(page); expect(await page.evaluate(() => window.kind) === 'steel', `Auto picks steel over a wide valley (${await page.evaluate(() => window.kind)})`); await wait(page); await shot();
  await page.evaluate(() => { const c = game.view.cam; c.lookAtTile(61, 60, 0); c.y -= 40; c.clamp(); }); await wait(page); await settle(page); await shot('-close');

  await page.click('#hud .cash'); await page.click('#money [data-tab="goals"]'); await wait(page); await shot('-goals');
  const text = q => page.evaluate(s => document.querySelector(s).innerText, q); expect(/Carry 50 passengers \(0\)/.test(await text('#money')) && /Opens plans for junction stations/.test(await text('#money')), 'what is asked and what it opens');
  await page.click('#money .close'); await page.evaluate(() => { const w = game.world; w.passengers.carried = 230; for (let i = 0; i < 10; i++) w.step(); }); await wait(page, 700);
  expect(/Milestone reached: carry 200 passengers\. You get 40 t wood/.test(await text('#note')), `the news (${await text('#note')})`); await shot('-news');
  await page.click('#note'); await wait(page); expect(/Reached: 2 of 10/.test(await text('#money')), 'a tap on it opens the milestones'); await page.click('#money .close');

  await page.evaluate(id => { const w = game.world; w.goals.done.add('town'); w.goals.done.add('reach'); game.trains.open('store', id); }, id); await page.click('#trains [data-tab="upgrades"]'); await wait(page); await shot('-store');
  await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 9999; }); await wait(page); await shot('-store2'); await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 330; }); await wait(page); await shot('-store3');
  await page.click('#trains [data-act="upgrade:junction"]'); expect(await page.evaluate(() => game.world.upgrades.has('junction')), 'bought with the mouse');

  await page.setViewportSize({ width: 390, height: 780 }); await wait(page); await page.touchscreen.tap(...await middle(page, '#trains [data-act="upgrade:machines"]')); await wait(page);
  expect(await page.evaluate(() => game.world.upgrades.speed) === 1.5, 'bought by touch'); await shot('-phone-store');
  await page.evaluate(() => game.trains.open(null)); await page.touchscreen.tap(...await middle(page, '#hud .cash')); await wait(page); await page.touchscreen.tap(...await middle(page, '#money [data-tab="goals"]')); await wait(page); await page.evaluate(() => { document.getElementById('money').scrollTop = 0; }); await shot('-phone');
  const wide = await page.evaluate(() => { const p = document.getElementById('money'); return p.scrollWidth - p.clientWidth; }); expect(wide <= 0, `nothing sticks out (${wide})`);
}
