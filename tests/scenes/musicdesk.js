// The music player (PLAN §104) on a desk, with the mouse and keys; then without a network: pieces kept on the device go on playing, those that are
// not are passed over, the game itself goes on; and nothing of the music is fetched before the first tap.
import { info, playing } from './music.js';
export const query = '?seed=wild&map=256&speed=1&hour=12&weather=clear';

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000); const ctx = await page.context().browser().newContext({ viewport: { width: 1280, height: 860 } }), p = await ctx.newPage(), asked = [], broken = []; let away = false;
  try {
    p.setDefaultTimeout(15000); p.on('pageerror', e => broken.push(String(e))); await p.route('**/sounds/music/**', r => { asked.push(r.request().url().match(/music\/([^.?]+)/)[1]); return away ? r.abort() : r.continue(); });
    await p.goto(page.url()); await p.waitForFunction(() => window.game); await p.evaluate(() => game.ready); await p.evaluate(() => game.atlasReady); expect(!asked.length, `no music before the first tap (${asked})`);
    await p.mouse.click(640, 400); await playing(p, 'town-theme'); expect(new Set(asked).size === 1, `only what is played (${[...new Set(asked)]})`);
    await p.evaluate(() => game.menu.open('music')); const bar = await p.locator('[data-m=bar]').boundingBox(), y = bar.y + bar.height / 2; await p.mouse.move(bar.x + 10, y); await p.mouse.down(); await p.mouse.move(bar.x + bar.width / 2, y, { steps: 5 }); expect((await info(p)).time < 20, 'not before it is let go'); await p.mouse.up(); await p.waitForTimeout(400); const at = (await info(p)).time; expect(at > 40 && at < 58, `dragged (${at})`);
    await p.locator('#menu [data-act="m:down"][data-id=town-theme]').focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); expect(await p.evaluate(() => game.music.list.order.indexOf('town-theme')) === 2, 'by keys, the button keeps the focus');
    await p.locator('#menu .fold > summary').click(); await p.locator('#menu .fold').scrollIntoViewIfNeeded(); await p.screenshot({ path: 'shots/musicdesk-credits.png' }); expect(await p.locator('#menu .fold a').count() === 28, 'source and licence of each');
    // two pieces kept, then no network
    await p.evaluate(() => { const l = game.music.list; for (const id of l.order.slice(5)) game.music.tick(id, false); }); const keep = p.locator('[data-m=keep]'); await keep.click(); await p.waitForFunction(() => !game.music.info().keeping && game.music.info().kept === 5, null, { timeout: 20000 }); await p.locator('#menu .songs').evaluate(e => e.scrollIntoView()); await p.screenshot({ path: 'shots/musicdesk.png' });
    away = true; await p.evaluate(() => { const l = game.music.list; game.music.tick(l.order[5], true); game.music.pick(l.order[4]); }); await playing(p, await p.evaluate(() => game.music.list.order[4])); await p.evaluate(() => game.music.skip(1)); await playing(p, await p.evaluate(() => game.music.list.order[0])); expect((await info(p)).missing.length === 1, 'the one that is not here is passed over');
    await keep.click(); await p.waitForFunction(() => !game.music.info().kept); await p.evaluate(() => game.music.skip(1)); await p.waitForFunction(() => /network/.test(document.querySelector('#menu .tune').textContent)); await p.screenshot({ path: 'shots/musicdesk-away.png' });
    await p.evaluate(() => game.menu.close()); const t = await p.evaluate(() => game.world.tick); await p.waitForFunction(t => game.world.tick > t + 5, t); expect(!broken.length, `the game goes on (${broken})`);
  } finally { await ctx.close(); }
}
