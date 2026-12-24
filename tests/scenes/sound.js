// Sound (PLAN §96) in a real browser: a tap wakes it, the worker makes every sound, the land is heard, a piece of music plays, the four volumes in
// Settings work by touch, a hidden page is silent. Measures what listening costs a frame. Picture: the settings on a phone.
export const query = '?seed=wild&map=256&speed=1&hour=12&weather=rain';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.evaluate(() => game.atlasReady); expect(await page.evaluate(() => game.audio.info().state) === 'none', 'nothing before the first tap');
  await page.evaluate(() => { const v = game.world.map.sites.villages[0], c = game.view.cam; c.lookAtTile(v.cx, v.cy, 1); c.moved = true; }); await page.touchscreen.tap(195, 300);
  await page.waitForFunction(() => game.audio.info().state === 'running' && game.ambience.made, null, { timeout: 30000 }); await page.evaluate(() => { game.ambience.rest = 0; });
  await page.waitForFunction(() => { const i = game.ambience.info(); return i.loops.length > 1 && i.notes > 2; });
  const i = await page.evaluate(() => game.ambience.info()); console.log('sound:', JSON.stringify(i)); expect(i.loops.includes('rain') && i.loops.includes('wind'), `rain and wind are heard (${i.loops})`); expect(i.made === 36, `all sounds are made (${i.made})`);
  const cost = await page.evaluate(() => { const a = game.ambience, t = []; for (let k = 0; k < 40; k++) { a.at = -1; const s = performance.now(); a.update(game.world, () => ({ cam: game.view.cam, hour: 12, stage: game.view.year, weather: game.view.weather, t: k, herd: game.view.animals.inEar(game.view.cam), paused: false })); t.push(performance.now() - s); } return t.sort((x, y) => x - y)[20]; });
  console.log(`listening takes ${cost.toFixed(2)} ms, four times a second`); expect(cost < 4, `listening is cheap (${cost})`);
  await page.evaluate(() => { game.menu.open?.(); }); if (!await page.locator('#menu [data-act=settings]').count()) await page.keyboard.press('Escape'); await page.locator('#menu [data-act=settings]').first().tap(); await page.waitForSelector('[data-set=volMusic]');
  const box = await page.locator('[data-set=volMusic]').boundingBox(); await page.touchscreen.tap(box.x + 3, box.y + box.height / 2); await page.waitForTimeout(500);
  const set = await page.evaluate(() => [game.settings.volMusic, game.audio.buses.music.gain.value, game.audio.buses.world.gain.value]); expect(set[0] < 10 && set[1] < 0.05 && set[2] > 0.3, `the music alone goes down (${set})`); await shot();
  expect(await page.evaluate(() => { const d = document.querySelector('#menu [data-set=volWorld]').closest('label').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth; }), 'the sliders fit on a phone');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForFunction(() => game.audio.info().state === 'suspended'); await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForFunction(() => game.audio.info().state === 'running');
}
