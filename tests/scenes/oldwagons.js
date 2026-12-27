// A save from before the six wagons went (PLAN §123) opened through the menu: one message says which trains changed and what was paid
// back, and the timber train stands there with long wagons. Desktop (main) and phone (-phone).
export const query = '';
export const device = { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1, hasTouch: true };
const FILE = new URL('../sim/wagons43/timber.json.gz', import.meta.url).pathname;
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000);
  for (const [size, name] of [[{ width: 1280, height: 760 }, ''], [{ width: 390, height: 780 }, '-phone']]) {
    await page.setViewportSize(size); if (name) { await page.evaluate(() => { game.setSpeed(0); }); await page.keyboard.press('Escape'); }
    await page.waitForSelector('#menu input[data-act="import"]', { state: 'attached' });
    await page.setInputFiles('#menu input[data-act="import"]', FILE); await page.waitForFunction(() => game.world?.swapped && !game.menu.isOpen);
    await page.evaluate(() => { game.setSpeed(0); const t = [...game.world.trains.list.values()].find(q => q.wagons.includes('longTimber')), h = t.path[Math.max(0, t.path.length - 4)], c = game.view.cam; c.lookAtTile(h.x, h.y, 0); c.clamp(); c.moved = true; });
    await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }); await frames(page); await page.waitForTimeout(600);
    const s = await page.evaluate(() => { const n = document.querySelector('#note'), r = n.getBoundingClientRect(); return { text: n.innerText, in: r.left >= 0 && r.right <= innerWidth && r.width > 0, swapped: game.world.swapped, kinds: [...new Set([...game.world.trains.list.values()].flatMap(t => t.wagons))] }; });
    expect(s.in && s.swapped.trains.every(t => s.text.includes(t)), `one message with the trains' names (${JSON.stringify(s)})`); expect(s.kinds.every(k => ['coach', 'longTimber', 'bigHopper', 'works'].includes(k)), `only wagons there are (${s.kinds})`);
    await shot(name);
  }
}
