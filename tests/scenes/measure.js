// Measuring performance (Y2, PLAN §132.2), on a phone: in Settings (-set), the red dot while playing (no name), the page after it (-done). Zooms in and out meanwhile, saves the file, reads it
// back, and looks that every clock is off again, that measuring adds under 0.3 ms to a picture, and that nothing was sent anywhere.
export const query = '?seed=7&map=256&speed=1&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

export async function run(page, { shot, expect }) {
  const sent = []; page.on('request', r => { if (r.method() !== 'GET') sent.push(r.url()); });
  await page.evaluate(async () => { const f = await (await fetch('./tests/sim/players/under.stoom')).arrayBuffer(), s = JSON.parse(await new Response(new Blob([f]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    game.session.start(game.world.constructor.fromSave(s)); await game.atlasReady; game.view.cam.lookAtTile(655, 450, 1); game.menu.open('settings'); });
  await page.waitForSelector('[data-act="p:start"]'); await page.locator('[data-act="p:start"]').scrollIntoViewIfNeeded(); await shot('-set'); await page.tap('[data-act="p:start"]');
  expect(await page.isVisible('#measure'), 'the red dot is there'); expect(await page.evaluate(() => !game.menu.isOpen && Object.hasOwn(game.view.chunks, 'compose')), 'and the clocks are on');
  await page.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), c = game.view.cam; await wait(800); for (const d of [-1, 1, 1, -1]) { c.step(d); await wait(1200); } });
  await shot('');
  const box = await page.evaluate(() => { const r = document.querySelector('#measure').getBoundingClientRect(), hit = [...document.querySelectorAll('#hud button, #trains button, #zoom button:not(#measure), #build button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect()); return { h: r.height, over: hit.some(q => q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) }; });
  expect(box.h >= 36 && !box.over, `the dot can be tapped and covers no button (${JSON.stringify(box)})`);
  const cost = await page.evaluate(() => { const p = game.perf, seen = p.wraps.length, q = new p.constructor(), o = { f() {} }; q.start(); q.wrap(o, 'f', 'land'); const t = performance.now(); for (let i = 0; i < 2000; i++) { q.picture(i * 16); for (let k = 0; k < 12; k++) q.at('sim'); for (let k = 0; k < 120; k++) o.f(); q.note({}); } return { seen, ms: (performance.now() - t) / 2000 }; });
  expect(cost.seen > 30 && cost.ms < 0.3, `measuring costs ${cost.ms.toFixed(3)} ms a picture (${cost.seen} clocks)`);
  await page.tap('#measure'); await page.waitForSelector('#menu .verdict'); const said = await page.innerText('#menu .verdict'); expect(/^(Slowest|Smooth everywhere\. Slowest) (while|just after) .+ \d+ ms a picture/.test(said), `a word at once (${said})`); await shot('-done');
  const off = await page.evaluate(() => { const v = game.view; return !game.perf.wraps.length && [v, v.chunks, v.green, v.built, v.light, v.track].every(o => !Object.values(o).some(f => f?.timed)) && document.querySelector('#measure').hidden; }); expect(off, 'all clocks are off again');
  const file = async tick => { if (tick) await page.tap('[data-f=withsave]'); const [down] = await Promise.all([page.waitForEvent('download'), page.tap('[data-act="p:save"]')]); const { readFileSync } = await import('node:fs'), { unpack } = await import('../../core/compress.js'); await page.waitForSelector('#menu .verdict'); return { name: down.suggestedFilename(), d: await unpack(new Uint8Array(readFileSync(await down.path()))) }; };
  const { name, d } = await file(false), P = d.pictures, n = P.t.length; expect(name.endsWith('.stoomperf') && d.format === 'stoomlijn-perf' && n > 10, `a file with ${n} pictures (${name})`); expect(!d.save && !/Scenes|company/i.test(Object.keys(d).join()), 'no game in it');
  expect(P.moves.includes(2) && P.zoom.some(z => z > 1 && z < 2), 'zooming is in it'); expect(P.moves.includes(3), 'and the moment after it'); expect(d.parts.filter(p => P[p].some(v => v > 0)).length >= 9, `what the time went to (${d.parts.filter(p => P[p].some(v => v > 0))})`);
  const over = P.dt.filter((dt, i) => d.parts.reduce((s, p) => s + P[p][i], 0) > dt + 25).length; expect(over < n / 20, `the parts are not more than the picture (${over} of ${n})`);
  const withGame = await file(true); expect(!!withGame.d.save && withGame.d.save.game.seed !== undefined, 'with the game when it is ticked'); expect(sent.length === 0, `nothing was sent (${sent})`);
  await page.tap('[data-act="close"]'); expect(await page.evaluate(() => !game.menu.isOpen), 'and back to the game');
}
