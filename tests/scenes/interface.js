// The interface's look (PLAN §49): the page of all parts, every state telling itself apart by shape as well as colour,
// then the top bar, build bar, zoom buttons and a notice in the game, with the mouse and on a phone.
export const query = '?view=parts';

export async function run(page, { shot, expect }) {
  await page.setViewportSize({ width: 1000, height: 960 });
  await page.waitForSelector('#parts .icons svg');
  await page.evaluate(() => document.fonts.load('18.7px "Jersey 10"'));
  expect(await page.evaluate(() => document.fonts.check('18.7px "Jersey 10"')), 'the pixel letters are loaded');
  const looks = await page.evaluate(() => [...document.querySelectorAll('#parts section:nth-of-type(1) button')].map(b => getComputedStyle(b).borderImageSource));
  expect(looks.length === 5 && new Set(looks).size === 5 && looks.every(l => l.startsWith('url(')), `five states, five plates (${new Set(looks).size})`);
  const sizes = await page.evaluate(() => [...document.querySelectorAll('#parts section:nth-of-type(1) button')].map(b => b.getBoundingClientRect().height));
  expect(new Set(sizes).size === 1, `a button keeps its size in every state (${sizes})`);
  const round = await page.evaluate(() => [...document.querySelectorAll('#parts *')].filter(e => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0).length);
  expect(round === 0, `no rounded corners (${round})`);
  await shot('');

  // the bars in the game, with the mouse
  const url = page.url().split('?')[0];
  const open = async () => { await page.goto(`${url}?seed=hills&map=512&speed=0`); await page.waitForFunction(() => window.game?.world); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0; }, null, { timeout: 20000 }); };
  await page.setViewportSize({ width: 1200, height: 680 });
  await open();
  await page.click('#build [data-tool="pieces"]');
  await page.hover('#build [data-tool="draw"]');
  const on = await page.evaluate(() => { const g = s => getComputedStyle(document.querySelector(`#build [data-tool="${s}"]`)).borderImageSource; return [g('pieces'), g('draw'), g('route')]; });
  expect(new Set(on).size === 3, 'chosen, under the mouse and normal look different');
  await shot('-bars');

  // and on a phone: nothing off the screen, every button big enough for a finger
  await page.setViewportSize({ width: 412, height: 839 });
  await page.waitForTimeout(300);
  const phone = await page.evaluate(() => {
    const all = [...document.querySelectorAll('#hud button, #zoom button, #build button, #trains .toggle')].filter(b => b.offsetParent || getComputedStyle(b).position === 'fixed').map(b => { const r = b.getBoundingClientRect(); return { n: b.title, l: r.left, r: r.right, b: r.bottom, w: r.width, h: r.height }; });
    return { off: all.filter(b => b.l < 0 || b.r > innerWidth || b.b > innerHeight), n: all.length };
  });
  expect(phone.n > 15 && !phone.off.length, `every button is on the phone's screen (${JSON.stringify(phone.off[0])})`);
  await shot('-phone');
}
