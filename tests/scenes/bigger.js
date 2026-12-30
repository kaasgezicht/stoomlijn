// A station made bigger from its panel (PLAN §130.3), on a phone: what it has and may have on three cards; + and − with the price; at its class's longest the
// way on is an upgrade; a switch in the way says so and shows it; a tap with the Station tool on a station opens its panel. Then the engines by what they can do.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, x = 60, y = 200; window.S = {};
    for (let j = -20; j <= 40; j++) for (let i = -14; i <= 70; i++) { m.setCorner(x + i, y + j, 6); if (i < 70 && j < 40) { m.setGround(x + i, y + j, 0); m.setFlags(x + i, y + j, 0); } }
    w.money.cash = 1e6; w.goals.done.add('town'); Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 }); const lay = (dx, dy, p, side = 2) => layPath(w.track, { x: x + dx, y: y + dy, side, h: side === 2 ? 0 : 0, z: 24 }, p);
    lay(0, 0, '40S'); S.plain = w.stations.add(x + 14, y, 6).id; S.depot = w.stations.addDepot(x, y).id;
    lay(0, 14, '40S'); S.full = w.stations.add(x + 14, y + 14, 8).id;
    lay(0, 26, '40S'); lay(12, 26, 'R S'); lay(19, 26, 'R S'); S.shut = w.stations.add(x + 15, y + 26, 4).id;
    window.see = id => { const s = w.stations.list.get(id); game.view.cam.lookAtTile(s.x + 3, s.y, 0); game.view.cam.y -= 48; game.view.cam.clamp(); game.view.cam.moved = true; };
  });
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const open = async k => { await page.evaluate(k => { see(S[k]); game.trains.open('station', S[k]); }, k); await settle(page); };
  const text = () => page.evaluate(() => document.querySelector('#trains .panel').innerText.replace(/\s+/g, ' ')), tap = async a => { await page.tap(`#trains [data-act="${a}"]`); await frames(page); };
  const at = k => page.evaluate(k => { const s = game.world.stations.list.get(S[k]); return [s.x, s.len, s.cls]; }, k), wide = () => page.evaluate(() => { const p = document.querySelector('#trains .panel'); return p.scrollWidth - p.clientWidth; });

  await open('plain'); let t = await text(); expect(/Make it bigger Longer 6 of 8 from £\d+ More tracks 1 of 2 Pick a side Upgrade Junction station Needs plans/i.test(t) && await wide() <= 0, `three ways, each with what it has and costs (${t})`); await shot('-panel');
  await tap('longer'); t = await text(); expect(/7 tiles/.test(t) && /6 → 7 tiles £/.test(t), `one tile longer, with the price (${t})`); await page.waitForTimeout(300); await shot('-longer');
  await tap('endsMore'); expect(/6 → 8 tiles £/.test(await text()), 'and one more'); await tap('endsMore'); t = await text(); expect(/8 tiles/.test(t) && /upgrade to a junction/i.test(t), `then its class is the limit, with the way on (${t})`);
  const x0 = (await at('plain'))[0]; await tap('endsOther'); expect(/6 → 8 tiles £/.test(await text()), 'or at the other end'); await tap('endsBuild'); await settle(page); let s = await at('plain'); expect(s[1] === 8 && s[0] === x0 - 2, `built at the other end (${s})`);
  await open('full'); t = await text(); expect(/Longer 8 of 8 As junction station/i.test(t), `as long as it can be (${t})`); await tap('longer'); t = await text(); expect(/A station is at most 8 tiles long\. Becomes a junction station/i.test(t), `Longer leads to the upgrade (${t})`); await shot('-upgrade');
  expect(await page.isDisabled('#trains [data-act="tracksBuild"]'), 'not without its plans'); await tap('upgrade:junction'); expect(await page.evaluate(() => game.world.upgrades.has('junction')) && !await page.isDisabled('#trains [data-act="tracksBuild"]'), 'which are bought right there');
  await tap('tracksBuild'); await settle(page); await tap('longer'); await tap('endsBuild'); await settle(page); s = await at('full'); expect(s[1] === 9 && s[2] === 'junction', `upgraded and longer (${s})`);
  await open('shut'); await tap('longer'); for (let i = 0; i < 4 && !await page.isDisabled('#trains [data-act="endsMore"]'); i++) await tap('endsMore'); t = await text(); expect(/A switch, crossing, bridge or tunnel is in the way/.test(t) && await page.isDisabled('#trains [data-act="endsMore"]'), `what is in the way (${t})`); await page.waitForTimeout(300); await shot('-shut'); await tap('endsCancel');

  // the Station tool on a station: its panel
  await page.evaluate(() => { game.trains.open(null); see(S.full); game.build.setTool('station'); }); await settle(page);
  const p = await page.evaluate(() => { const s = game.world.stations.list.get(S.full), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), h = game.world.stations.railZ(s) * 2, [x, y] = c.toScreen(((s.x + 4.5) - (s.y + .5)) * 16, ((s.x + 4.5) + (s.y + .5)) * 8 - h); return [x * r.width / c.W + r.left, y * r.height / c.H + r.top]; });
  await page.touchscreen.tap(...p); await settle(page); expect(/Make it bigger/i.test(await text()) && !await page.evaluate(() => game.build.state.tool), `a tap with the Station tool opens it (${p})`);

  // the engines
  await page.evaluate(() => game.trains.open('store', S.depot)); await frames(page); await page.waitForTimeout(500);
  const kw = await page.evaluate(() => [...document.querySelectorAll('#trains .card.engine')].map(e => e.dataset.loco)); expect(kw.join() === 'terrier,tank,goods,mixed,stirling,heavy,s36,express,mallard,crane', `by power, the weakest first (${kw})`);
  expect(await page.evaluate(() => document.querySelectorAll('#trains [data-loco="mallard"] .fig.good').length === 3 && document.querySelectorAll('#trains [data-loco="mallard"] .fig.bad').length === 1) && await wide() <= 0, 'the Mallard: good at all but what it costs'); await page.evaluate(() => document.querySelector('#trains .shelf.engines').scrollIntoView()); await frames(page); await shot('-engines');
  await page.evaluate(() => document.querySelector('#trains [data-loco="mallard"]').scrollIntoView({ block: 'center' })); await frames(page); await shot();
}
