// Menus scene (PLAN §52): the start screen with its landscape and train, the saves with a question before one is
// deleted, settings, the pause menu, New game on a phone, the market when money is short, the crash notice. Nothing in
// them may be left in the old look: no rounded corners, no hairlines, no browser dialogs.
export const query = '';
export const device = { viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  let asked = 0; page.on('dialog', d => { asked++; d.dismiss(); });
  const old = sel => page.evaluate(sel => [...document.querySelectorAll(`${sel}, ${sel} *`)].filter(e => {
    if (e.closest('svg')) return false; const c = getComputedStyle(e);
    return parseFloat(c.borderTopLeftRadius) > 0 || (parseFloat(c.borderTopWidth) === 1 && c.borderTopStyle !== 'none') || /[\u{1F000}-\u{1FFFF}✕]/u.test(e.textContent);
  }).map(e => `${e.tagName}.${e.className}`).slice(0, 5), sel);
  const clean = async (sel, what) => { const o = await old(sel); expect(!o.length, `${what}: nothing in the old look (${o})`); };
  const inside = sel => page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }, sel);

  await page.setViewportSize({ width: 1100, height: 760 });
  await page.waitForSelector('#menu .board'); await page.waitForFunction(() => document.querySelectorAll('#menu .scene.front .art').length === 4 && window.game?.atlas); await frames(page);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#menu')).backgroundImage.startsWith('url(') && document.querySelector('#menu .front .art').offsetWidth > 60), 'a landscape behind, a train under the sign');
  await clean('#menu', 'start screen'); await shot('');
  await page.setViewportSize({ width: 390, height: 780 }); await frames(page); expect(await inside('#menu .panel'), 'it fits a phone'); await shot('-phone');
  await page.tap('#menu [data-act="settings"]'); await frames(page); await clean('#menu', 'settings'); expect(await inside('#menu .panel'), 'settings fit'); await shot('-settings');
  await page.tap('#menu [data-act="back"]'); await page.tap('#menu [data-act="new"]'); await page.waitForFunction(() => document.querySelector('#menu .preview .wait')?.hidden, null, { timeout: 60000 }); await clean('#menu', 'New game');
  const start = await page.evaluate(() => { const r = document.querySelector('#menu [data-act="start"]').getBoundingClientRect(), p = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return p?.dataset?.act; });
  expect(start === 'start', `Start is in reach without scrolling (${start})`); await shot('-new');

  // a small world, saved: Delete asks in the game's own look, and only then deletes
  await page.evaluate(() => { document.querySelector('#menu [data-f="size"]').value = '256'; }); await page.tap('#menu [data-act="start"]');
  await page.waitForFunction(() => window.game?.world && document.querySelector('#menu').hidden && !game.session.backdrop, null, { timeout: 60000 });
  await page.tap('#hud [data-menu]'); await page.waitForSelector('#menu [data-act="save"]'); await clean('#menu', 'pause menu'); expect(await inside('#menu .panel'), 'the pause menu fits'); await shot('-pause');
  await page.tap('#menu [data-act="save"]'); await page.waitForSelector('#menu .msg'); await page.tap('#menu [data-act="loadlist"]'); await page.waitForSelector('#menu .save');
  const saves = () => page.evaluate(() => document.querySelectorAll('#menu .save').length), n = await saves();
  await page.tap('#menu [data-act="delete"]'); await page.waitForSelector('#menu .sure'); await clean('#menu', 'the saves'); await shot('-saves');
  await page.tap('#menu [data-act="deleteNo"]'); await page.waitForFunction(() => !document.querySelector('#menu .sure')); expect(await saves() === n, 'kept');
  await page.tap('#menu [data-act="delete"]'); await page.tap('#menu [data-act="deleteYes"]'); await page.waitForFunction(k => document.querySelectorAll('#menu .save').length === k, n - 1); expect(asked === 0, 'no browser dialog');
  await page.tap('#menu [data-act="back"]'); await page.waitForSelector('#menu [data-act="close"]'); await page.tap('#menu [data-act="close"]');

  // short of money: the market's Buy plates are dull with a struck-out coin, Sell still works; the ✕ stays while scrolling
  await page.evaluate(() => { game.world.money.cash = 900; }); await page.tap('#zoom [data-zoom="map"]'); await page.waitForSelector('#market .open', { state: 'visible' }); await page.tap('#market .open'); await frames(page);
  const dear = await page.evaluate(() => [document.querySelectorAll('#market [data-buy].dear').length, document.querySelectorAll('#market [data-sell].dear').length]);
  expect(dear[0] >= 3 && dear[1] === 0, `too dear to buy (${dear})`); await clean('#market', 'market'); await shot('-dear');
  await page.evaluate(() => { document.querySelector('#market .panel').scrollTop = 200; }); await page.tap('#market .close'); await frames(page); expect(await page.$('#market .open'), 'closed from half way down');
  await page.tap('#cash'); await frames(page); await clean('#money', 'money');
  const over = await page.evaluate(() => document.querySelector('#money').getBoundingClientRect().bottom <= document.querySelector('#build .dock').getBoundingClientRect().top + 1); expect(over, 'the Money panel leaves the build bar free');
  await page.tap('#money .close');
  await page.evaluate(() => dispatchEvent(new ErrorEvent('error', { error: new Error('a test of the notice') }))); await frames(page); await clean('#crash', 'crash notice'); await shot('-crash');
  await page.tap('#crash [data-c="go"]'); expect(await page.isHidden('#crash'), 'played on');
}
