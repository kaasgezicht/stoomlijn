// The depot and its store as a shop (PLAN §51). Main picture: the trains counter with a 4-4-0 and wagons, by mouse. -dear: too
// little money and iron. -upgrades: one to buy, one locked. -bought: both bought. -depot: the depot with a train in it.
// -phone, -phone-upgrades: on a phone, where a train is put together and bought by touch.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const middle = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const text = page => page.evaluate(() => document.querySelector('#trains .panel').innerText);

export async function run(page, { shot, expect }) {
  const id = await page.evaluate(async () => {
    await game.atlasReady;
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0; w.money.cash = 60000; Object.assign(w.stores.have, { iron: 400, wood: 400, coal: 300 });
    for (let y = 20; y <= 110; y++) for (let x = 20; x <= 110; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 40, y: 60, side: 2, h: 0, z: 20 }, '50S'); layPath(w.track, { x: 40, y: 70, side: 2, h: 0, z: 20 }, '50S'); w.stations.addDepot(40, 70); return w.stations.addDepot(40, 60).id;
  });
  await page.addStyleTag({ content: '#note { display: none !important; }' });
  await page.evaluate(id => { const c = game.view.cam; c.lookAtTile(44, 58, 1); c.clamp(); c.moved = true; game.trains.open('store', id); }, id); await frames(page);

  // by mouse: pick the other engine, add wagons, move one, take one off, buy
  const art = await page.evaluate(() => [...document.querySelectorAll('#trains .art')].map(e => getComputedStyle(e)).filter(s => !s.backgroundImage.startsWith('url(') || parseFloat(s.width) < 20).length);
  expect(art === 0, `every card has its picture (${art} without)`);
  await page.click('#trains [data-loco="mixed"]'); await page.click('#trains [data-add="coach"]'); await page.click('#trains [data-add="bigHopper"]'); await page.click('#trains [data-carmove="-1"]'); await page.click('#trains [data-carmove="0"]'); await page.click('#trains [data-add="longTimber"]'); await frames(page);
  const order = () => page.evaluate(() => [...document.querySelectorAll('#trains .strip [data-car]')].map(b => b.className.replace('car ', '').replace(' on', '')).join());
  expect(await order() === 'coach,coach,coach,longTimber', `the train on its track (${await order()})`);
  const look = await page.evaluate(() => { const s = document.querySelector('#trains .strip'), o = s.querySelector('.on').getBoundingClientRect(), r = s.getBoundingClientRect(); return o.left >= r.left && o.right <= r.right + 1; });
  expect(look, 'the wagon just added is in sight'); await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 0; });
  await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0; }, null, { timeout: 20000 }); await frames(page); await shot();
  const free = await page.evaluate(() => { const p = document.querySelector('#trains .panel').getBoundingClientRect(), b = document.querySelector('#build').getBoundingClientRect(); return p.bottom <= b.top; });
  expect(free, 'the build bar stays in reach beside the shop');
  const n0 = await page.evaluate(() => game.world.trains.list.size); await page.click('#trains [data-act="buy"]'); await frames(page);
  expect(await page.evaluate(() => game.world.trains.list.size) === n0 + 1, 'bought with the mouse');
  await page.evaluate(id => game.trains.open('depot', id), id); await frames(page); expect(await page.evaluate(() => document.querySelectorAll('#trains .card.in .art').length) === 5, 'the train stands in the depot panel'); await shot('-depot');

  // too dear: red tags, what is short, and a Buy button that is off
  await page.evaluate(id => { const w = game.world; w.kept = [w.money.cash, w.stores.have.iron]; w.money.cash = 4000; w.stores.have.iron = 50; game.trains.open('store', id); }, id); await frames(page);
  const dear = await page.evaluate(() => ({ off: document.querySelector('#trains [data-act="buy"]').disabled, tags: [...document.querySelectorAll('#trains .till .tag')].filter(t => t.classList.contains('dear')).length, cards: document.querySelectorAll('#trains .card .tag.dear').length }));
  expect(dear.off && dear.tags === 2 && dear.cards > 1 && /short/.test(await text(page)), `too dear shows (${JSON.stringify(dear)})`); await shot('-dear');

  // upgrades: one to buy, the other once enough track is mended, then both bought
  await page.click('#trains [data-tab="upgrades"]'); await frames(page); expect(await page.evaluate(() => document.querySelector('#trains [data-act="buyShed"]').className) === 'dear' || await page.evaluate(() => document.querySelector('#trains [data-act="buyShed"]').disabled) === false, 'the shed has a price');
  await page.evaluate(() => { const w = game.world; [w.money.cash, w.stores.have.iron] = w.kept; delete w.kept; }); await page.waitForTimeout(300);
  expect(await page.evaluate(() => !document.querySelector('#trains .upgrade.locked, #trains .shade')) && !/track office/i.test(await text(page)), 'the track office isn\'t there yet'); await shot('-upgrades');
  await page.click('#trains [data-act="buyShed"]'); await page.evaluate(() => { game.world.office.mended = 300; }); await page.waitForTimeout(300);
  await page.click('#trains [data-act="buyOffice"]'); await frames(page); await page.evaluate(id => game.trains.open('store', id), id); await frames(page);
  expect(await page.evaluate(() => document.querySelectorAll('#trains .upgrade.have').length) === 2, 'both are bought'); await shot('-bought');

  // on a phone, by touch
  await page.setViewportSize({ width: 390, height: 780 }); const tap = async sel => { await page.touchscreen.tap(...await middle(page, sel)); await page.waitForTimeout(80); };
  await shot('-phone-upgrades'); await page.evaluate(() => game.trains.open('store', [...game.world.stations.depots.keys()].find(d => ![...game.world.trains.list.values()].some(t => game.world.trains.inDepot(t)?.id === d)))); await tap('#trains [data-tab="trains"]'); await tap('#trains [data-loco="tank"]'); await tap('#trains [data-add="longTimber"]'); await tap('#trains [data-car="0"]'); await tap('#trains [data-carmove="0"]');
  await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 0; }); await shot('-phone');
  const wide = await page.evaluate(() => { const p = document.querySelector('#trains .panel'); return [p.scrollWidth - p.clientWidth, [...p.querySelectorAll('button')].map(b => b.getBoundingClientRect()).filter(r => r.height < 38).length].join(); });
  expect(wide === '0,0', `nothing sticks out, every button big enough (${wide})`);
  await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 9999; }); await shot('-phone-wagons');
  const n1 = await page.evaluate(() => game.world.trains.list.size); await tap('#trains [data-act="buy"]'); expect(await page.evaluate(() => game.world.trains.list.size) === n1 + 1, 'bought by touch');
}
