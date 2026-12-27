// A tapped signal is turned with its button (Q4, PLAN §115), on a phone by touch, then at a desk by mouse and keys: the arrow over it turns
// too, the i button opens and closes its text in place, one for both directions says so, a one-way signal waits for the train about to pass it, undo.
// Pictures: the panel; -info: the text open; -pair; -coming; -desk.
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12&weather=fair';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); await page.waitForTimeout(400); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  const at = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; let best = null;
    for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 14 && ok; j++) for (let i = 0; i < 44; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    const { x, y, hi } = best; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 44; i++) m.setCorner(x + i, y + j, hi); for (let j = 0; j < 14; j++) for (let i = 0; i < 44; i++) m.setFlags(x + i, y + j, 0);
    layPath(w.track, { x: x + 1, y: y + 7, side: 2, h: 0, z: hi * 4 }, '42S'); w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000, coal: 1000 });
    w.signals.add(x + 20, y + 7, 0, 0, 'block'); w.signals.add(x + 24, y + 7, 0, 0, 'path'); w.signals.add(x + 25, y + 7, 0, 2, 'path'); w.signals.add(x + 29, y + 7, 0, 0, 'oneway');
    const c = game.view.cam; c.lookAtTile(x + 24, y + 7, 1); c.y -= hi * 8 + 60; c.clamp(); c.moved = true; return { x, y: y + 7 };
  });
  await settle(page);
  const spot = kind => page.evaluate(async kind => {
    const { signalSpots } = await import('./render/signals.js'), c = game.view.cam, q = signalSpots(game.world, c).find(o => o.g.kind === kind), r = document.getElementById('game').getBoundingClientRect();
    return [r.left + q.x * r.width / c.W, r.top + q.y * r.height / c.H];
  }, kind);
  const of = kind => page.evaluate(({ kind, x }) => [...game.world.signals.list.values()].filter(g => g.kind === kind).map(g => [g.x - x, g.s].join()).join(' '), { kind, x: at.x });
  const text = () => page.innerText('#trains .panel'), money = () => page.evaluate(() => game.world.money.cash), turn = '#trains [data-act="turnSignal"]', i = '#trains [data-info]', open = () => page.evaluate(() => { const t = document.querySelector('#trains .infotext'); return !!t && t.getBoundingClientRect().height > 20; });
  const cash = await money(); await page.touchscreen.tap(...await spot('block')); await frames(page); expect(/Switch signal direction/.test(await text()), `the button is in its panel (${await text()})`);
  await page.tap(turn); await frames(page); expect(await of('block') === '21,2', `turned (${await of('block')})`); expect(await page.isEnabled(turn), 'its panel stays open'); await settle(page); await shot();
  await page.tap(turn); await frames(page); expect(await of('block') === '20,0' && await money() === cash, 'and back, for nothing');
  // the i button: 44 px, in place, stays open while the panel is drawn afresh, closes again
  const box = await page.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.width, r.height]; }, i); expect(box.every(v => v >= 44), `44 px to touch (${box})`); expect(!await open(), 'the text is closed at first');
  await page.tap(i); await frames(page); expect(await open() && /arrow/.test(await text()), 'a tap opens the text'); await shot('-info');
  await page.tap(turn); await page.waitForTimeout(400); expect(await open(), 'it stays open when the panel changes'); await page.tap(i); await frames(page); expect(!await open(), 'a tap closes it');
  await page.tap(i); await page.touchscreen.tap(...await spot('path')); await frames(page); expect(/For both directions/.test(await text()) && !await page.$(turn) && !await open(), `a pair says so, the text closed (${await text()})`); await page.tap(i); await frames(page); await shot('-pair');
  // a one-way signal and a train about to pass it
  await page.evaluate(({ x, y }) => { const w = game.world; for (const g of [...w.signals.list.values()]) if (g.kind !== 'oneway') w.signals.remove(g.x, g.y, g.p, g.s); const d = w.stations.addDepot(x + 1, y), tr = window.tr = w.trains.buy(d.id, 'tank', ['coach']); for (let i = 0; i < 3000 && !w.claims.res.has(w.claims.key({ x: x + 30, y, p: 0 })); i++) w.step(); }, at);
  await page.waitForFunction(() => game.trains.state.mode === null);      // the signal of the open panel is gone: it closes by itself
  await page.touchscreen.tap(...await spot('oneway')); await settle(page); expect(/about to pass it/.test(await text()) && !await page.isEnabled(turn), `it waits for the train (${await text()})`); await shot('-coming');
  await page.evaluate(({ x }) => { for (let i = 0; i < 3000 && tr.path[0].x <= x + 30; i++) game.world.step(); }, at); await page.waitForTimeout(400); expect(await page.isEnabled(turn), 'and can be turned when it has gone');
  // at a desk, by mouse and keys
  await page.setViewportSize({ width: 1280, height: 800 }); await settle(page); await page.mouse.click(...await spot('oneway')); await frames(page); const was = await of('oneway');
  await page.focus(turn); await page.keyboard.press('Enter'); await frames(page); expect(await of('oneway') !== was, 'Enter turns it');
  await page.focus(i); await page.keyboard.press('Enter'); await page.waitForTimeout(400); expect(await open(), 'Enter opens the text'); await settle(page); await shot('-desk');
  await page.keyboard.press('Enter'); await frames(page); expect(!await open(), 'and Enter closes it: the button keeps the keys');
  await page.evaluate(() => game.world.builder.undo()); await page.waitForTimeout(400); expect(await of('oneway') === was, 'undo turns it back');
}
