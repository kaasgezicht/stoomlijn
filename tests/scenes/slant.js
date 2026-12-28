// Stations on track that runs straight across or straight down the screen (PLAN §129): built with the Station tool by a finger on a phone (the lit track
// -lit, the ghost -ghost, its panel with the handles -panel, longer by a handle, a train at the platform: main), then from close by: across (-across4,
// -across2), down the screen (-down4, -down2), both from further out (-all1), a halt (-halt4), at night (-night4) and on the map (-map).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await frames(page); await page.waitForFunction(() => { const i = game.view.info(), a = game.close?.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting && !(a?.fineWanted); }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), { frameOf } = await import('./sim/rail/lie.js'), { theAtlas } = await import('./ui/portrait.js'), w = game.world, m = w.map; await game.atlasReady; game.close = theAtlas().close; window.frameOf = frameOf;
    game.view.clock = () => 10; game.view.waterClock = () => 0; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 9e3, wood: 9e3, coal: 9e3 }); w.passengers.carried = 9000;
    for (let j = 20; j <= 130; j++) for (let i = 20; i <= 130; i++) { m.setCorner(i, j, 6); if (i < 130 && j < 130) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } }
    m.setSites(m.objects.filter(o => o.x > 135 || o.y > 135), m.sites);
    layPath(w.track, { x: 50, y: 100, side: 1, h: 7, z: 24 }, '80S'); layPath(w.track, { x: 90, y: 90, side: 2, h: 1, z: 24 }, '50S');      // across the screen; down it
    const [a, b] = m.sites.villages; Object.assign(a, { x: 60, y: 82, w: 8, h: 8, cx: 64, cy: 86 }); Object.assign(b, { x: 82, y: 60, w: 8, h: 8, cx: 86, cy: 64 });
    window.look = (X, Y, z, up = 0) => { const c = game.view.cam; c.lookAtTile(X / 16, Y / 16, z); c.y += up - 48; c.clamp(); c.moved = true; };
    window.mid = s => { const f = frameOf(s); return f.at(f.L / 2, 0); };
  });
  const at = async (X, Y, z, name, up = 0) => { await page.evaluate(q => look(...q), [X, Y, z, up]); await settle(page); if (name !== null) await shot(name); };
  const onScreen = (X, Y) => page.evaluate(async ([X, Y]) => { const { toScreen } = await import('./render/ghost.js'), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), [x, y] = toScreen(c, X, Y, 48), k = c.W / r.width; return [x / k + r.left, y / k + r.top]; }, [X, Y]);
  const list = () => page.evaluate(() => [...game.world.stations.list.values()].map(s => ({ id: s.id, cls: s.cls, axis: s.axis, len: s.len, name: s.name })));
  // the tile the player asked about: track that runs across the screen
  await at(66 * 16, 84 * 16, 0, null); await page.evaluate(() => { game.build.setTool('station'); }); await settle(page); await page.waitForTimeout(600); await shot('-lit');
  const lit = await page.evaluate(async () => { const { StationSpots } = await import('./ui/stationspots.js'), w = game.world, q = new StationSpots().spots(w, null, 'station', false, true); return { n: q.length, all: w.track.bits.reduce((a, b) => a + !!b, 0) }; });
  expect(lit.n === lit.all && lit.n > 100, `all of the straight track lights up (${JSON.stringify(lit)})`);
  await page.touchscreen.tap(...await onScreen(66.5 * 16, 84 * 16)); await settle(page);
  const says = await page.evaluate(() => document.querySelector('#build').innerText);
  expect(/station/i.test(says) && /4\.2 tiles/.test(says) && !/Can.t be built/.test(says), `a tap plans a station (${says})`); await shot('-ghost');
  await page.tap('#build [data-act="build"]'); await page.evaluate(() => { if (game.build.state.tool) game.build.setTool(game.build.state.tool); }); await settle(page);
  let s = (await list())[0]; expect(s?.axis === 3 && s.cls === 'station', `it stands (${JSON.stringify(s)})`);
  await page.evaluate(id => { const s = game.world.stations.list.get(id); look(...mid(s), 0, -60); game.trains.open('station', id); }, s.id); await settle(page); await shot('-panel');
  for (const [act, says] of [['addTrack', /one track where the line runs straight across/], ['upgrade', /can.t become a junction/]]) { await page.tap(`#trains [data-act="${act}"]`); await frames(page); const t = await page.evaluate(() => document.querySelector('#trains .panel').innerText); expect(says.test(t), `${act} says why not (${t})`); if (act === 'addTrack') await shot('-one'); await page.tap('#trains [data-act="tracksCancel"]'); await frames(page); }
  const cdp = await page.context().newCDPSession(page), h = await page.evaluate(() => { const c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), k = c.W / r.width; return game.trains.ends.handles().map(q => [q.x / k, q.y / k, Math.abs(Math.sin(q.u))]); });
  expect(h.length === 2 && h.every(q => q[2] < 0.01), `its handles pull straight across the screen (${JSON.stringify(h)})`);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), vis = await page.evaluate(() => game.view.cam.vis * document.getElementById('game').getBoundingClientRect().width / game.view.cam.W);
  await touch('touchStart', h[1][0], h[1][1]); for (let i = 1; i <= 6; i++) { await touch('touchMove', h[1][0] + 32 * vis * i / 6, h[1][1]); await frames(page); } await touch('touchEnd'); await frames(page);
  const longer = await page.evaluate(() => ({ len: game.trains.ends.plan?.result.len, text: document.querySelector('#trains .panel').innerText })); expect(longer.len === 8 && /4\.2 → 5\.7 tiles/.test(longer.text), `a handle makes it longer (${JSON.stringify(longer)})`);
  await page.tap('#trains [data-act="endsBuild"]'); await settle(page); expect((await list())[0].len === 8, 'built');
  // the others, a train that calls, people
  const more = await page.evaluate(() => {
    const w = game.world, st = w.stations, add = (x, y, cls, x2, y2) => w.builder.station(st.plan({ x, y, x2, y2, cls })); game.trains.open(null);
    const b = add(100, 100, 'station', 104, 104), c = add(82, 68, 'station', 79, 71), d = add(113, 113, 'halt'), e = add(76, 74, 'halt'), dep = st.addDepot(50, 100), t = w.trains.buy(dep.id, 'mixed', ['coach', 'coach']); window.S = [st.list.values().next().value, b, c, d, e];
    w.orders.set(t, [{ id: S[0].id }, { id: c.id }]); for (let i = 0; i < 6000 && !(t.station === S[0].id && t.v === 0 && w.tick - (t.arrived || 0) > 0); i++) w.step(); for (let i = 0; i < 12; i++) w.step(); w.passengers.standingAt = () => 14; return [b, c, d, e, t].map(q => q.why || q.id || 'none').concat(t.station === S[0].id ? 'calls' : 'away');
  });
  expect(more.at(-1) === 'calls' && more.slice(0, 5).every(q => typeof q === 'number'), `more stations, and a train calls (${more})`);
  const mid = k => page.evaluate(k => mid(S[k]), k); await at(...await mid(0), 0, '');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => { document.querySelector('#bar, #build')?.style.setProperty('visibility', 'hidden'); });
  await at(...await mid(0), -1, '-across4'); await at(...await mid(0), 0, '-across2'); await at(...await mid(1), -1, '-down4'); await at(...await mid(1), 0, '-down2'); await at(84 * 16, 84 * 16, 1, '-all1'); await at(...await mid(4), -1, '-halt4'); await at(...await mid(3), -1, '-haltdown4');
  await page.evaluate(() => { game.hour = 21; }); await at(...await mid(0), -1, '-night4'); await page.evaluate(() => { game.hour = 12; });
  await page.evaluate(() => game.view.cam.toMap()); await page.waitForTimeout(900); await settle(page); await shot('-map');
}
