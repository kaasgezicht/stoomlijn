// The music player (PLAN §104) on a phone, by touch: music from the first tap, its page from the menu, move in a piece, next, ticks, order, mixed
// order, a file of one's own, all kept after a reload. What comes out is measured: there is sound, and softer while the game is paused.
import { readFileSync } from 'node:fs';
export const query = '?seed=wild&map=256&speed=1&hour=12&weather=clear';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
export const info = page => page.evaluate(() => game.music.info());
export const playing = (page, id) => page.waitForFunction(i => { const m = game.music.info(); return (!i || m.playing === i) && !m.paused && m.time > 0.3; }, id, { timeout: 15000 });
/** How loud the music is where it leaves the player, mean over a second. */
export const loud = page => page.evaluate(async () => { const { ctx } = game.audio, a = ctx.createAnalyser(), d = new Float32Array(a.fftSize = 2048); game.music.gain.connect(a); let s = 0; for (let k = 0; k < 20; k++) { await new Promise(r => setTimeout(r, 50)); a.getFloatTimeDomainData(d); s += d.reduce((t, v) => t + v * v, 0) / d.length; } game.music.gain.disconnect(a); return Math.sqrt(s / 20); });

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000); await page.evaluate(() => game.atlasReady); expect((await info(page)).paused, 'nothing before the first tap'); await page.touchscreen.tap(195, 300); await playing(page, 'town-theme');
  await page.evaluate(() => game.music.seek(30)); await page.waitForTimeout(900); const full = await loud(page); expect(full > 0.02, `there is music (${full.toFixed(3)})`);
  await page.tap('#hud [data-menu]'); await page.waitForSelector('#menu [data-act=music]'); await page.waitForTimeout(700); const level = await page.evaluate(() => game.music.gain.gain.value); expect(level > 0.3 && level < 0.5, `softer while the game is paused (${level})`); await shot('-menu');
  await page.tap('#menu [data-act=music]'); await page.waitForTimeout(900); expect(await page.evaluate(() => game.music.gain.gain.value) > 0.9, 'and at full on its own page');
  const bad = await page.evaluate(() => { const p = document.querySelector('#menu .panel').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('#menu .song > *, #menu .deck button, #menu .along > *')) { const r = e.getBoundingClientRect(); if (r.left < p.left || r.right > p.right || (e.tagName === 'BUTTON' && (r.height < 44 || r.width < 44))) out.push(e.dataset.act || e.outerHTML.slice(0, 60)); } return out; }); expect(!bad.length, `all fits and can be tapped (${bad})`);
  const bar = await page.locator('[data-m=bar]').boundingBox(); await page.touchscreen.tap(bar.x + bar.width * 0.6, bar.y + bar.height / 2); await page.waitForTimeout(500); const at = (await info(page)).time; expect(at > 50 && at < 68, `moved in the piece (${at})`); await shot();
  await page.tap('#menu [data-song=midnight-tale]'); await page.tap('#menu [data-act="m:next"]'); await playing(page, 'bards-tale');
  await page.locator('#menu [data-act="m:up"][data-id=rejoicing]').tap(); await page.locator('#menu [data-act="m:pick"][data-id=exploration]').tap(); await playing(page, 'exploration'); await page.tap('#menu [data-act="m:shuffle"]');
  // a file of the player's own, and one that is no music
  await page.setInputFiles('#menu [data-act="m:add"]', [{ name: 'My_own tune.mp3', mimeType: 'audio/mpeg', buffer: readFileSync('sounds/music/rejoicing.mp3') }, { name: 'letter.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('no music at all') }]);
  await page.waitForSelector('#menu .song [data-id=own1]'); await page.waitForFunction(() => /letter\.mp3/.test(document.querySelector('[data-m=said]').textContent)); await page.locator('#menu [data-act="m:pick"][data-id=own1]').tap(); await page.waitForFunction(() => game.music.info().playing === 'own1' && game.music.time > 0.2);
  await page.locator('#menu [data-song=own1]').scrollIntoViewIfNeeded(); await shot('-list'); const kept = await page.evaluate(() => JSON.stringify([game.music.list.order, [...game.music.list.off], game.music.list.shuffle]));
  await page.reload(); await page.waitForFunction(() => window.game); await page.evaluate(() => game.ready); expect(await page.evaluate(() => JSON.stringify([game.music.list.order, [...game.music.list.off], game.music.list.shuffle])) === kept, 'all remembered'); await page.touchscreen.tap(195, 300);
  await page.evaluate(() => { game.menu.open('music'); game.music.pick('own1'); }); await page.waitForFunction(() => game.music.info().playing === 'own1' && game.music.time > 0.2); await page.locator('#menu [data-act="m:remove"]').tap(); await page.waitForFunction(() => !document.querySelector('#menu .song [data-id=own1]'));
  await playing(page);       // the next piece by itself
  await page.tap('#menu [data-act="m:play"]'); await page.waitForFunction(() => game.music.info().paused); await page.tap('#menu [data-act="m:play"]'); await playing(page); await page.evaluate(() => game.menu.close());
}
