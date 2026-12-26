// The i button on every engine and wagon in the store (Q5, PLAN §116): on a phone 360 px wide by touch, then at a desk by keys. Each opens
// and closes in its own card, nothing scrolls sideways, no price lies under a button, and the card still picks the engine. Pictures: the
// cards; -engine, -wagon: a text open; -desk.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 60000;
    for (let y = 40; y <= 90; y++) for (let x = 30; x <= 100; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 40, y: 60, side: 2, h: 0, z: 20 }, '40S'); game.trains.open('store', w.stations.addDepot(40, 60).id);
  });
  await page.addStyleTag({ content: '#note { display: none !important; }' }); await frames(page);
  const look = k => page.evaluate(k => {
    const p = document.querySelector('#trains .panel'), b = p.querySelector(`[data-info="${k}"]`), item = b.closest('.item'), t = item.querySelector('.infotext').getBoundingClientRect(), r = b.getBoundingClientRect(), g = item.querySelector('.tag').getBoundingClientRect(), s = item.parentElement.getBoundingClientRect();
    return { side: p.scrollWidth - p.clientWidth, big: r.width >= 44 && r.height >= 44, off: (() => { const q = document.createRange(); q.selectNodeContents(item.querySelector('.card > b')); const n = q.getBoundingClientRect(); return n.right <= r.left || n.bottom <= r.top + 1; })(), clear: g.right <= r.left + 1 || g.bottom <= r.top + 1, open: t.height > 60, wide: t.height ? Math.round(s.width - t.width) : 0, inside: r.right <= item.getBoundingClientRect().right + 1 && item.querySelector('.card').scrollWidth <= item.querySelector('.card').clientWidth };
  }, k);
  const keys = await page.evaluate(() => [...document.querySelectorAll('#trains .item [data-info]')].map(b => b.dataset.info)); expect(keys.length === 19, `19 cards, each with its button (${keys.length})`);
  const go = sel => page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
  await page.evaluate(() => document.querySelector('#trains .shelf.engines').scrollIntoView()); await frames(page); await shot();
  for (const k of keys) {
    const sel = `#trains [data-info="${k}"]`; let q = await look(k); expect(q.big && q.clear && q.off && !q.open && q.side <= 0 && q.inside, `${k} closed (${JSON.stringify(q)})`);
    await go(sel); await page.tap(sel); await frames(page); q = await look(k); expect(q.open && q.side <= 0 && Math.abs(q.wide) <= 1 && q.clear, `${k} open, as wide as the shelf (${JSON.stringify(q)})`);
    if (k === 'stock.stirling') await shot('-engine'); if (k === 'stock.longTimber') await shot('-wagon');
    await page.tap(sel); await frames(page); expect(!(await look(k)).open, `${k} closes`);
  }
  expect(await page.evaluate(() => game.trains.state.loco === 'tank' && game.trains.state.ed.wagons.length === 2), 'the i button buys and picks nothing');
  await go('#trains [data-loco="terrier"]'); await page.tap('#trains [data-loco="terrier"]', { position: { x: 30, y: 30 } }); await frames(page); expect(await page.evaluate(() => game.trains.state.loco === 'terrier'), 'the card still picks the engine');
  await page.setViewportSize({ width: 1280, height: 800 }); await frames(page);
  await page.focus('#trains [data-info="stock.mallard"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); let q = await look('stock.mallard'); expect(q.open && q.side <= 0, `by keys at a desk (${JSON.stringify(q)})`);
  await go('#trains [data-info="stock.mallard"]'); await frames(page); await shot('-desk'); await page.keyboard.press('Enter'); await frames(page); expect(!(await look('stock.mallard')).open, 'and closed by keys');
}
