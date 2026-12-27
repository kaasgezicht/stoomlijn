// Finding things and reading back (M1, PLAN §97) on a phone by touch, then at a desk by mouse and keys: the Find tab, places of
// one's own, the message log, finds on the map, How to play, the keys. Every button is big enough for a finger.
// Pictures: the Find tab on a phone. -map, -own, -messages, -help: phone; -desk; -deutan, -wear: as a colour-blind player sees them.
export const query = '?seed=7&map=512&speed=0&hour=12&weather=fair';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0; }, null, { timeout: 20000 }); };
const middle = page => page.evaluate(() => { const c = game.view.cam; return { x: c.x, y: c.y, map: c.isMap }; });

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, { TRACK } = await import('./sim/data.js');
    for (let y = 196; y <= 216; y++) for (let x = 196; x <= 260; x++) { m.setCorner(x, y, 6); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 200, y: 206, side: 2, h: 0, z: 24 }, '55S'); window.D = w.stations.addDepot(200, 206); w.stations.add(210, 206, 4); w.stations.add(240, 206, 4); window.TR = (await import('./tests/sim/oldworks.js')).oldTrain(w, D.id, 'mixed', ['coach', 'works']).id; for (let i = 0; i < 150; i++) w.step();
    [0.2, 0.45, 0.7, 0.95].forEach((v, k) => { for (let x = 216 + k * 5; x < 221 + k * 5; x++) w.wear.set(w.trains.key(x, 206, 0), v * TRACK.life); });
    w.news.add('grew', w.map.sites.villages[0].name, [w.map.sites.villages[0].x, w.map.sites.villages[0].y], 2); game.view.cam.lookAtTile(228, 206, 1);
  });
  await settle(page);
  const V = await page.evaluate(() => { const v = game.world.map.sites.villages[0]; return { name: v.name, x: v.cx, y: v.cy }; }), press = async sel => { await page.tap(sel); await frames(page); };
  const near = (x, y) => page.evaluate(([x, y]) => { const c = game.view.cam, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = game.world.map.corner(x, y) * 8; return !c.isMap && Math.hypot(c.x - (X - Y), c.y - ((X + Y) / 2 - Z)) < 24; }, [Math.floor(x), Math.floor(y)]);
  const fits = async what => {
    const f = await page.evaluate(() => { const p = [...document.querySelectorAll('#trains .panel, #menu .panel')].find(e => e.offsetParent || e.getClientRects().length), r = p.getBoundingClientRect(), b = [...p.querySelectorAll('button, input')].filter(e => e.offsetParent); return { ok: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && p.scrollWidth <= p.clientWidth, small: b.filter(e => e.offsetHeight < 40 || e.offsetWidth < 40).map(e => `${e.className || e.textContent} ${e.offsetWidth}x${e.offsetHeight}`), cut: b.filter(e => e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON').map(e => e.textContent) }; });
    expect(f.ok && !f.small.length && !f.cut.length, `${what}: fits, big enough for a finger, nothing cut off (${JSON.stringify(f)})`);
  };
  // on a phone: the list of trains, its Find tab, a name typed, a tap: there
  await press('#trains .toggle'); await fits('trains'); await press('#trains [data-tab="find"]'); await fits('find'); expect(await page.locator('#trains [data-hit]').count() > 8, 'everything with a name is listed'); await shot();
  await page.fill('#trains [data-find]', V.name.slice(0, 5).toLowerCase()); await frames(page); await page.waitForTimeout(700); expect(await page.inputValue('#trains [data-find]') === V.name.slice(0, 5).toLowerCase(), 'the field keeps what is typed while the game goes on');
  expect((await page.innerText('#trains [data-hit="0"]')).startsWith(V.name), 'the village comes first'); await press('#trains [data-hit="0"]'); expect(await near(V.x, V.y), 'a tap goes there'); expect(!(await page.isVisible('#trains .panel')), 'and on a phone the list makes room');
  // a place of one's own
  await press('#trains .toggle'); await press('#trains [data-tab="find"]'); await press('#trains [data-act2="keep"]'); expect((await page.inputValue('#trains .keep input')).includes(V.name), 'it proposes a name'); await fits('naming'); await page.waitForTimeout(600); await page.fill('#trains .keep input', 'My viaduct'); await press('#trains .keep .go');
  expect(await page.evaluate(([x, y]) => { const b = game.world.bookmarks.list; return b.length === 1 && b[0].name === 'My viaduct' && Math.hypot(b[0].x - x, b[0].y - y) < 4; }, [V.x, V.y]), 'the middle of the view is saved');
  await page.fill('#trains [data-find]', ''); await press('#trains [data-group="own"]'); await shot('-own'); await page.evaluate(() => game.view.cam.lookAtTile(228, 206, 1)); await press('#trains [data-hit="0"]'); expect(await near(...(await page.evaluate(() => { const b = game.world.bookmarks.list[0]; return [b.x, b.y]; }))), 'and it leads back');
  // finds on the map
  await press('#zoom [data-zoom="map"]'); await page.waitForTimeout(600); await press('#market [data-act="find"]'); await press('#trains [data-group="works"]'); await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.querySelector('#trains .panel').getBoundingClientRect().height <= innerHeight * 0.5), 'half the map stays in view'); expect(await page.evaluate(() => { const b = document.querySelector('#trains [data-hit="0"]').getBoundingClientRect(); return document.elementFromPoint(b.x + 20, b.y + b.height / 2)?.closest('[data-hit]') && !document.querySelector('#market').getClientRects().length; }), 'the first find is in view, nothing lies over the list'); await shot('-map'); await press('#trains [data-hit="0"]'); expect(!(await middle(page)).map, 'a find closes the map');
  // messages: news, notes, trouble, each where it leads
  await page.evaluate(() => { game.hud.notice('Not enough money for this.'); game.hud.notice('Not enough money for this.'); game.hud.notice('Train 1 is lost.', 3000, () => { window.went = 1; }); });
  await press('#hud [data-menu]'); await page.waitForSelector('#menu [data-act="news"]'); await press('#menu [data-act="news"]'); let t = await page.innerText('#trains .panel'); expect(/Not enough money for this\. \(2 times\)/.test(t) && t.includes('Train 1 is lost.') && t.includes(V.name), `all are there (${t})`); await fits('messages'); await shot('-messages');
  await press('#trains [data-kind="trouble"]'); t = await page.innerText('#trains .panel'); expect(!t.includes('Not enough') && t.includes('Train 1 is lost.'), 'trouble alone'); await press('#trains [data-log]'); expect(await page.evaluate(() => window.went === 1), 'a tap does what the message did'); await press('#trains .close');
  // a phone on its side
  await page.setViewportSize({ width: 780, height: 390 }); await press('#trains .toggle'); await press('#trains [data-tab="find"]'); await fits('find, on its side'); expect(await page.evaluate(() => { const r = document.querySelector('#trains [data-hit="0"]').getBoundingClientRect(), p = document.querySelector('#trains .panel').getBoundingClientRect(); return r.bottom <= p.bottom; }), 'a find is in view'); await shot('-low'); await press('#trains .close'); await page.setViewportSize({ width: 390, height: 780 }); await frames(page);
  // how to play
  await press('#hud [data-menu]'); await page.waitForSelector('#menu [data-act="help"]'); await fits('menu'); await press('#menu [data-act="help"]'); await fits('how to play'); await shot('-help'); await page.evaluate(() => { document.querySelector('#menu .panel').scrollTop = 9e3; }); await shot('-help2'); await press('#menu [data-act="back"]'); await press('#menu [data-act="close"]');
  // at a desk, by keys
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => { game.trains.open(null); game.view.cam.lookAtTile(228, 206, 1); }); await settle(page);
  const key = async k => { await page.keyboard.press(k); await frames(page); }, mode = () => page.evaluate(() => game.trains.state.mode);
  await key('f'); await page.evaluate(() => document.querySelector('#trains [data-find]').focus()); await page.click('#trains [data-group="all"]'); await page.focus('#trains [data-find]'); await page.keyboard.type('train 1'); await frames(page); expect(await mode() === 'find', 'letters typed in the field are no keys'); await shot('-desk'); await key('Enter');
  expect(await near(...(await page.evaluate(() => { const h = game.world.trains.list.get(TR).path.at(-1); return [h.x, h.y]; }))), 'Enter goes to the first'); expect(await mode() === 'find', 'with room for it the list stays');
  await key('Escape'); expect(await mode() === null && !(await page.evaluate(() => game.menu.isOpen)), 'Escape closes the panel, not the game'); await key('n'); expect(await mode() === 'news', 'N: messages'); await key('v'); expect(await mode() === 'list', 'V: trains'); await key('v'); expect(await mode() === null, 'and again: closed');
  await key('p'); expect(await page.isVisible('#money'), 'P: money'); await key('Escape'); expect(!(await page.isVisible('#money')), 'Escape closes it'); await key('?'); expect(/How to play/.test(await page.innerText('#menu')), '?: how to play'); await shot('-keys'); await key('Escape'); expect(!(await page.evaluate(() => game.menu.isOpen)), 'and back to the game');
  // through colour-blind eyes: the marks on the map, the wear of the track
  const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'deuteranopia' });
  await key('m'); await page.waitForTimeout(700); await shot('-deutan'); await key('m'); await page.waitForTimeout(500); await page.evaluate(() => { game.trains.open('repair', TR); game.view.cam.lookAtTile(226, 206, 1); }); await settle(page); await shot('-wear'); await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'none' });
}
