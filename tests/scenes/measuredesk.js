// Measuring performance on a desktop screen (Y2, PLAN §132.2): the red dot above the zoom buttons (no name) and the page after it (-done).
export const query = '?seed=7&map=256&speed=1&hour=12&weather=fair&month=4&debug=1';
export async function run(page, { shot, expect }) {
  await page.evaluate(() => { game.menu.open('settings'); }); await page.click('[data-act="p:start"]'); await page.waitForTimeout(2500); await shot('');
  const apart = await page.evaluate(() => document.querySelector('#measure').getBoundingClientRect().left > document.querySelector('#debug').getBoundingClientRect().right); expect(apart, 'the dot is clear of the debug lines');
  await page.click('#measure'); await page.waitForSelector('#menu .verdict'); await shot('-done');
}
