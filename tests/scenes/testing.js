// The testing switch in Settings (PLAN §60) on a phone, by touch: on, the top bar shows full purse; off, the old sum is back.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(() => game.atlasReady);
  const cash = () => page.evaluate(() => game.world.money.cash), before = await cash();
  const open = async () => { await page.evaluate(() => game.menu.open('settings')); await frames(page); };
  await open(); await page.tap('[data-set="unlimited"]'); await frames(page); await shot('-settings');
  await page.evaluate(() => game.menu.close()); await frames(page); await frames(page);
  expect(await cash() === 10000000, 'full purse'); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the top bar fits'); await shot();
  await open(); await page.tap('[data-set="unlimited"]'); await page.evaluate(() => game.menu.close()); await frames(page);
  expect(await cash() === before, 'the real sum is back');
}
