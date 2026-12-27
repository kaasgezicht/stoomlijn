// The introductions of wood, iron and coal on a phone by touch (steps and pictures as in scene intro); then a store that runs low while a card is up, and How to play (-help).
import { play } from './intro.js';
import { wait } from './guide.js';
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const stages = true;
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export async function run(page, ctx) {
  const { shot, expect } = ctx; await play(page, (x, y) => page.touchscreen.tap(x, y), ctx);
  await page.evaluate(() => { const w = game.world; game.teller.clear(); document.querySelector('#note').hidden = true; game.settings.intro = []; w.intro.rest = 0; w.intro.queue.push(['wood', w.industries.wood]); for (let i = 0; i < 20; i++) w.step(); }); await wait(page, 600);
  const seen = () => page.evaluate(() => { const e = document.querySelector('#build .guide'); return [!e.hidden && getComputedStyle(e).visibility !== 'hidden', !document.querySelector('#note').hidden]; }); const n = await page.evaluate(() => document.querySelector('#note').textContent); expect((await seen()).join() === 'true,false', `a card (${await seen()} ${n})`);
  await page.evaluate(() => { const w = game.world; w.stores.have.iron = 100; w.stores.have.wood = 90; for (let i = 0; i < 10; i++) w.step(); }); await wait(page, 600); expect((await seen()).join() === 'false,true', `the message, and the card steps aside (${await seen()})`); await shot('-low');
  await page.waitForFunction(() => /iron/.test(document.querySelector('#note').textContent) && !document.querySelector('#note').hidden, null, { timeout: 15000 }); await page.touchscreen.tap(195, 90); await wait(page, 600); expect((await seen()).join() === 'true,false', 'after both it is back');
  await page.evaluate(() => { document.querySelector('#money .close')?.click(); game.menu.open('help'); }); await wait(page, 500); expect(await page.evaluate(() => { const h = [...document.querySelectorAll('#menu *')].find(e => e.children.length === 0 && /Wood, iron and coal/.test(e.textContent)); h?.scrollIntoView(); return !!h; }), 'How to play has it too'); await wait(page); await shot('-help');
}
