// The guided start on a phone by touch (the steps and pictures as in scene guide). Then -new: the switch in New game, off once
// it was done; switched on again and skipped.
import { play, wait, middle } from './guide.js';
export const query = '?seed=c&map=256&speed=0&guide=1';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export async function run(page, ctx) {
  const { shot, expect } = ctx, home = page.url();
  await play(page, (x, y) => page.touchscreen.tap(x, y), ctx, '');
  // the New game switch is off now that it was done; on again, then skipped
  await page.goto(home.split('?')[0]); await page.waitForSelector('#menu:not([hidden]) .panel'); await page.click('#menu [data-act="new"]');
  expect(!(await page.isChecked('#menu [data-f="guide"]')), 'not offered twice'); await page.check('#menu [data-f="guide"]'); await shot('-new');
  await page.selectOption('#menu [data-f="size"]', '256'); await page.fill('#menu [data-f="seed"]', 'a'); await page.click('#menu [data-act="start"]'); await page.waitForFunction(() => game.world.seed === 'a' && !game.menu.isOpen && game.guide.now, null, { timeout: 30000 });
  const p = await middle(page, '#build [data-guide="skip"]'); await page.touchscreen.tap(p.x, p.y); await wait(page, 500);
  expect(await page.evaluate(() => document.querySelector('#build .guide').hidden && !game.world.guide.on && !document.body.dataset.guide), 'skipped');
}
