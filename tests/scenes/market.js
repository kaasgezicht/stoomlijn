// Market scene (PLAN §26): in the map view a Market button under the legend; its panel shows the stores
// and prices; buying takes money and moves the price, selling pays less; the stores in the top bar;
// the build bar names wood and iron; the New game sliders for income and costs. Pictures: the panel on
// a desktop (-desk) and a phone (-phone), the sliders (-new).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&income=7&costs=4';
export const device = { viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  const S = () => page.evaluate(() => ({ ...game.world.stores.have, cash: game.world.money.cash, p: game.world.stores.price('iron'), rules: game.world.money.rules }));
  await frames(page);
  const s0 = await S();
  expect(s0.rules.income === 7 && s0.rules.costs === 4, `the sliders come from the link (${JSON.stringify(s0.rules)})`);
  expect(await page.isHidden('#market'), 'no market outside the map view');
  expect(/650.*850.*150/.test(await page.textContent('#stores')), `the stores in the top bar (${await page.textContent('#stores')})`);
  await page.click('#zoom [data-zoom="map"]'); await page.waitForSelector('#market .open', { state: 'visible' });
  const over = await page.evaluate(() => { const a = document.getElementById('maplegend').getBoundingClientRect(), b = document.querySelector('#market .open').getBoundingClientRect(); return b.top >= a.bottom; });
  expect(over, 'the button lies under the legend'); await shot('-button');
  await page.click('#market .open'); await frames(page);
  await page.click('#market [data-buy="iron"][data-n="50"]'); await frames(page);
  const s1 = await S();
  expect(s1.iron === s0.iron + 50 && s1.cash < s0.cash - 7500 && s1.p > s0.p, `iron bought, dearer now (${JSON.stringify([s0, s1])})`);
  expect(await page.isDisabled('#market [data-sell="wood"][data-n="10"]') && /650 t is left of what you started with/.test(await page.textContent('#market')), 'the start can\'t be sold, and it says so');
  await page.click('#market [data-buy="wood"][data-n="10"]'); await frames(page); const b = await S();
  await page.click('#market [data-sell="wood"][data-n="10"]'); await frames(page);
  const s2 = await S();
  expect(b.wood === s0.wood + 10 && s2.wood === s0.wood && s2.cash > b.cash, `wood bought is sold (${JSON.stringify(s2)})`);
  expect(await page.locator('#market input').count() === 0 && !/by itself/i.test(await page.textContent('#market')), 'nothing buys by itself: no switch for it (PLAN §125)');
  await frames(page); await shot('-desk');
  await page.setViewportSize({ width: 390, height: 780 }); await frames(page); await shot('-phone');
  const fits = await page.evaluate(() => { const r = document.querySelector('#market .panel').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  expect(fits, 'the panel fits a phone');
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.click('#market .close'); await page.click('#zoom [data-zoom="map"]'); await frames(page);
  expect(await page.isHidden('#market'), 'gone with the map view');

  await page.click('#hud [data-menu]'); await page.click('#menu [data-act="new"]');
  await page.evaluate(() => { const i = document.querySelector('#menu [data-rule="income"]'); i.value = 3; i.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(/×0\.57/.test(await page.textContent('#menu .rule')), `the slider says what it does (${await page.textContent('#menu .rule')})`);
  await page.waitForTimeout(1200); await shot('-new');
}
