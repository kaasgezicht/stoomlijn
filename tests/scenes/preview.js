// New game preview: a map appears with its legend and counts, follows the sliders, enlarges on a
// tap, and Start plays exactly that map.
export const query = '';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

export async function run(page, { shot, expect }) {
  const drawn = () => page.waitForFunction(() => document.querySelector('#menu .preview .wait')?.hidden && document.querySelector('#menu .legend b'), null, { timeout: 60000 });
  const count = i => page.evaluate(n => Number(document.querySelectorAll('#menu .preview .legend b')[n].textContent), i);
  await page.click('#menu [data-act="new"]');
  await page.selectOption('#menu [data-f="size"]', '512');
  await page.fill('#menu [data-f="seed"]', 'preview');
  await drawn();
  const workshops = await count(2);
  expect(await count(0) > 0 && workshops > 0, `places are counted (${await count(0)} villages, ${workshops} workshops)`);
  await shot('-panel');
  await page.evaluate(() => { const s = document.querySelector('#menu [data-g="workshops"]'); s.value = 0; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForFunction(() => document.querySelectorAll('#menu .preview .legend b')[2]?.textContent === '0', null, { timeout: 60000 });
  await drawn();
  await page.click('#menu [data-act="enlarge"]');
  expect(await page.$('#menu .zoomed canvas'), 'a tap enlarges it');
  await shot('-large');
  await page.click('#menu .zoomed');
  expect(!(await page.$('#menu .zoomed')), 'a tap closes it');
  await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(() => { document.querySelector('#menu .panel').scrollTop = 500; });
  await shot('-phone');
  await page.click('#menu [data-act="start"]');
  await page.waitForFunction(() => document.getElementById('menu').hidden, null, { timeout: 60000 });
  const w = await page.evaluate(() => ({ seed: game.world.seed, size: game.world.map.w, shops: game.world.map.sites.industries.filter(i => i.type === 'workshop').length }));
  expect(w.seed === 'preview' && w.size === 512 && w.shops === 0, `Start plays the previewed settings (${JSON.stringify(w)})`);

  // the map view in the game: the same marks and legend, gone again when zoomed in
  const map = async () => { await page.click('#zoom [data-zoom="map"]'); await page.waitForFunction(() => !game.view.cam.anim); await page.waitForTimeout(200); };
  const legend = () => page.evaluate(() => { const l = document.getElementById('maplegend'); return l.hidden ? null : [...l.querySelectorAll('b')].map(b => Number(b.textContent)); });
  expect(await legend() === null, 'no legend in the world view');
  await map(); await shot('-map-phone');
  await page.setViewportSize({ width: 1280, height: 860 }); await page.waitForTimeout(200);
  const l = await legend(), n = await page.evaluate(() => game.world.map.sites.villages.length);
  expect(l?.length === 6 && l[0] === n && l[2] === 0, `the map view has its legend (${JSON.stringify(l)}, ${n} villages)`);
  await shot('-map');
  await map();
  expect(await legend() === null, 'zoomed in: the legend is gone');
}
