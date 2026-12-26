// Wood, iron and coal in the top bar and their panel (Q6, PLAN §117) on a phone by touch, then at a desk by mouse and keys: a tap on each
// opens its own page, the graphs answer a finger, the i button, the way to the market, red when hardly any is left; the date in the Money
// panel. Pictures: the panel; -info; -low: the bar with little iron, and the first month; -desk.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => { await game.atlasReady; const w = game.world; w.money.cash = 98000; w.guide?.skip?.(); });
  const text = () => page.innerText('#money'), side = () => page.evaluate(() => { const m = document.querySelector('#money'); return m.scrollWidth - m.clientWidth; });
  const tap = async k => { const [x, y] = await page.evaluate(k => { const r = document.querySelector(`#hud [data-good="${k}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k); await page.touchscreen.tap(x, y); await frames(page); };
  await page.evaluate(() => { game.world.stores.have.iron = 4; }); await page.waitForTimeout(300); expect(await page.evaluate(() => [...document.querySelectorAll('#hud .low')].map(e => e.dataset.good).join()) === 'iron', 'the iron is red, the others not');
  await tap('iron'); expect(/After the first month/.test(await text()), `before the first month it says so (${await text()})`); expect(await page.evaluate(() => getComputedStyle(document.querySelector('#money .purse b')).color) === 'rgb(255, 138, 126)', 'red in the panel too'); await shot('-low'); await tap('iron'); expect(await page.evaluate(() => document.getElementById('money').hidden), 'a second tap closes it');
  // two years of trade
  await page.evaluate(async () => { const { TICKS_PER_MONTH } = await import('./sim/clock.js'), w = game.world, S = w.stores; w.money.cash = 900000; S.have.iron = 260; S.have.wood = 1450; for (let i = 0; i < 26; i++) { S.deliver('wood', 60 + 30 * Math.sin(i / 3)); S.take({ wood: 45 + (i % 5) * 9, iron: 20 + (i % 7) * 6 }); if (S.have.iron < 90) S.buy('iron', 100); S.fuel(15 + i % 4, 0); S.deliver('coal', 34); w.tick = (Math.floor(w.tick / TICKS_PER_MONTH) + 1) * TICKS_PER_MONTH; S.step(w); } }); await page.waitForTimeout(300);        // the bar has the new amounts
  expect(await page.evaluate(() => { const r = document.querySelector('#stores').getBoundingClientRect(); return Object.values(game.world.stores.have).every(n => n >= 0) && [...document.querySelectorAll('#hud [data-good] b')].every(b => { const q = b.getBoundingClientRect(); return q.left >= r.left + 3 && q.right <= r.right - 3; }); }), 'the amounts fit in their box');
  for (const [k, name] of [['wood', 'Wood'], ['iron', 'Iron'], ['coal', 'Coal']]) { await tap(k); const t = await text(); expect(t.trimStart().startsWith(name) && /In store/.test(t) && /Came in/.test(t) && await side() <= 0, `a tap on the ${k} opens its page (${t.slice(0, 80)}, ${await side()})`); }
  await page.tap('#money [data-tab="wood"]'); await frames(page); await shot();
  const [x, y] = await page.evaluate(() => { const r = document.querySelector('#money [data-chart="store"]').getBoundingClientRect(); return [r.x + r.width * 0.6, r.y + r.height / 2]; }); await page.touchscreen.tap(x, y); await frames(page);
  expect(/ t$/.test(await page.innerText('#money [data-chart="store"] .tip')), `a finger on the graph reads it in tonnes (${await page.innerText('#money [data-chart="store"] .tip')})`);
  await page.tap('#money [data-info]'); await frames(page); expect(/sawmill to a wood workshop/.test(await text()) && await side() <= 0, 'the i button says how to get it'); await shot('-info');
  await page.tap('#money [data-act="market"]'); await page.waitForTimeout(1000); expect(await page.evaluate(() => game.view.cam.isMap && !!document.querySelector('#market .panel') && document.getElementById('money').hidden), 'the button opens the market');
  await page.tap('#market .close'); await page.tap('#cash'); await frames(page); expect(/1 May 1872 · \d\d:\d\d · spring/.test(await text()), `the date is in the Money panel (${await text()})`); await tap('coal'); expect((await text()).trimStart().startsWith('Coal'), 'from Money straight to a good'); await page.tap('#cash'); await frames(page); expect((await text()).trimStart().startsWith('Money'), 'and back'); await page.tap('#money .close');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.click('#zoom [data-zoom="map"]'); await page.waitForTimeout(900);
  await page.click('#hud [data-good="iron"]'); await frames(page); expect((await text()).trimStart().startsWith('Iron'), 'by mouse at a desk'); await page.waitForTimeout(300); await shot('-desk');
  await page.keyboard.press('Escape'); await frames(page); expect(await page.evaluate(() => document.getElementById('money').hidden), 'Escape closes it'); await page.focus('#stores'); await page.keyboard.press('Enter'); await frames(page); expect((await text()).trimStart().startsWith('Iron'), 'by keys the last one looked at');
}
