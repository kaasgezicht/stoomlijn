// The second train's lesson on a phone by touch (steps and pictures as in scene lesson); in the next game it stays away, unless the guided start is asked for.
import { play, setUp } from './lesson.js';
import { middle, wait } from './guide.js';
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export async function run(page, ctx) {
  const { expect } = ctx, hidden = () => page.evaluate(() => document.querySelector('#build .guide').hidden); await play(page, (x, y) => page.touchscreen.tap(x, y), ctx);
  await page.reload(); await page.waitForFunction(() => window.game?.view?.cam && game.world, null, { timeout: 30000 }); const why = await setUp(page); expect(!why, why); await wait(page, 500);
  expect(await page.evaluate(() => game.world.lesson.on) && await hidden(), 'who has had it is not asked again');
  await page.evaluate(() => { game.settings.lesson = true; }); await wait(page, 500); expect(!(await hidden()), 'back'); const p = await middle(page, '#build [data-guide="skip"]'); await page.touchscreen.tap(p.x, p.y); await wait(page, 500);
  expect(await hidden() && await page.evaluate(() => game.world.lesson.over && !game.settings.lesson), 'skipped');
}
