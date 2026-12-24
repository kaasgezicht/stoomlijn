// People, animals, signals, the "+£" and steam (V12d, PLAN §89): six views at 1x, 2x and 4x side by side (two a picture): a station with its
// crowd, signals at stop and go, sheep, rabbits, a pond with ducks and a train that is paid and steams away; by night (-night), with the
// improved lighting (-light), on a phone zoomed in by a pinch (-phone). Measures a frame. VIEWS=crowd,sheep: only those.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const ALL = 'crowd,signals,sheep,rabbits,pond,train', VIEWS = (process.env.VIEWS || ALL).split(','), frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { for (let k = 0; k < 2; k++) { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted && !(game.close?.info().fineWanted); }, null, { timeout: 60000 }); } await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const made = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { theAtlas } = await import('./ui/portrait.js'), { herds, animalAt } = await import('./render/animals.js'); game.close = theAtlas().close;
    const w = game.world, m = w.map, st = w.stations, V = game.view; V.clock = () => 10; V.waterClock = () => 0; V.farms.posing = true; V.anyGL = true;
    w.money.cash = 1e7; Object.assign(w.stores.have, { iron: 9e4, wood: 9e4, coal: 9e3 });
    let best = [1e9]; for (let y = 30; y < m.h - 60; y += 6) for (let x = 30; x < m.w - 80; x += 6) { let n = 0; for (let j = 0; j < 30; j += 3) for (let i = 0; i < 44; i += 3) if (m.flagsAt(x + i, y + j) & 0xc001) n++; if (n < best[0]) best = [n, x, y]; }
    const [, x, y] = best, h = m.corner(x + 20, y + 14); for (let j = 0; j <= 30; j++) for (let i = 0; i <= 44; i++) { m.setCorner(x + i, y + j, h); if (i < 44 && j < 30) { m.setGround(x + i, y + j, 0); m.setFlags(x + i, y + j, 0); } }
    m.setSites(m.objects.filter(o => o.x < x - 2 || o.x > x + 46 || o.y < y - 2 || o.y > y + 32), m.sites);
    const out = []; for (const [k, r] of [[0, 10], [1, 20]]) { layPath(w.track, { x: x + 1, y: y + r, side: 2, h: 0, z: h * 4 }, '42S'); void k; }
    const s = st.build(st.plan({ x: x + 6, y: y + 10, x2: x + 13, y2: y + 10, cls: 'station', separate: true })); if (s.why) out.push(s.why); else { const r = w.builder.addTracks(s.id, -1, 1); if (r.why) out.push(r.why); }
    const s2 = st.build(st.plan({ x: x + 6, y: y + 20, x2: x + 11, y2: y + 20, cls: 'station', separate: true })); if (s2.why) out.push(s2.why);
    w.passengers.standingAt = () => 40; w.passengers.rateAt = () => 30;
    for (const [i, side, kind] of [[30, 2, 'block'], [32, 2, 'path'], [34, 2, 'oneway'], [31, 0, 'path'], [35, 0, 'block']]) if (w.signals.add(x + i, y + 10, 0, side, kind)) out.push(`no signal ${i}`);
    const up = [...w.signals.list.values()].filter((g, i) => i & 1); w.signals.shows = g => ({ go: up.includes(g) });
    const d = st.addDepot(x + 1, y + 20); if (d.why) out.push(d.why); const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); if (t.why) out.push(t.why); const tr = [...w.trains.list.values()][0];
    if (tr) { for (let n = 0; n < 4000 && !(tr.path[tr.path.length - 1].x >= x + 18 && tr.v > 1); n++) w.step(); window.pay = () => { w.money.popups.length = 0; w.money.popups.push({ train: tr.id, amount: 1240, tick: w.tick - 8 }); }; pay(); out.push(`train at ${tr.path[tr.path.length - 1].x - x}, ${tr.v.toFixed(1)}`); }
    const beasts = herds(m), of = k => { const a = beasts.filter(b => b.kind === k); let bestZone = null, n = 1e9; for (const b of a) { const p = a.filter(q => q.zone === b.zone || q.zone.join() === b.zone.join()).map(q => animalAt(q, 10)), X = p.reduce((t, q) => t + q.X, 0) / p.length, Y = p.reduce((t, q) => t + q.Y, 0) / p.length, d = Math.max(...p.map(q => Math.hypot(q.X - X, q.Y - Y))) - p.length * 6; if (d < n) { n = d; bestZone = [X / 16, Y / 16]; } } return bestZone || [x + 20, y + 15]; };
    window.look = (x, y, z) => { const c = V.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    window.SPOT = { crowd: [x + 10, y + 10], signals: [x + 33, y + 10], sheep: of('sheep'), rabbits: of('rabbit'), pond: of('duck'), train: [x + 16, y + 20] };
    window.AT = { x, y, h }; V.animals.list = beasts;
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#5a8f3f'; document.body.append(c);
    return { out, kinds: [...new Set(beasts.map(b => b.kind))], s2: s2.id };
  });
  console.log(JSON.stringify(made)); expect(made.out.length === 1 && ['sheep', 'rabbit', 'duck'].every(k => made.kinds.includes(k)), `everything is there (${JSON.stringify(made)})`);
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const cell = (i, j, h) => page.evaluate(([i, j, h]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 420) / 2, (s.height - h) / 2, 420, h, i * 420, j * h, 418, h - 2); }, [i, j, h]);
  const three = async (name, j, h) => { for (const [i, z] of [1, 0, -1].entries()) { await page.evaluate(([n, z]) => look(...SPOT[n], z), [name, z]); await settle(page); if (name === 'train') { await page.waitForTimeout(1200); await frames(page); } await cell(i, j, h); } };
  const pair = async (names, suffix) => { for (const [j, n] of names.entries()) await three(n, j, 400); await show(1); await shot(suffix); await show(0); };
  for (let k = 0; k < VIEWS.length; k += 2) await pair(VIEWS.slice(k, k + 2), k ? `-${VIEWS[k]}` : '');
  if (process.env.VIEWS) return;
  await page.evaluate(() => { game.hour = 21; }); await pair(['crowd', 'signals'], '-night');
  await page.evaluate(() => { game.settings.sunlight = true; game.hour = 17; }); await page.waitForTimeout(400); await pair(['crowd', 'sheep'], '-light'); await page.evaluate(() => { game.settings.sunlight = false; game.hour = 12; }); await page.waitForTimeout(200);
  const cost = {}; for (const spot of ['crowd', 'sheep']) for (const [n, z] of [['1', 1], ['2', 0], ['4', -1]]) { await page.evaluate(([s, z]) => look(...SPOT[s], z), [spot, z]); await settle(page);
    cost[spot + n] = await page.evaluate(() => { const v = game.view, out = []; let q = 10; for (const d of [0, 4]) { const t = []; for (let i = 0; i < 24; i++) { v.clock = () => q += 0.2; v.cam.x += i & 1 ? d : -d; if (d) v.cam.moved = true; const a = performance.now(); v.draw(); t.push(performance.now() - a); } out.push(+t.sort((a, b) => a - b)[12].toFixed(1)); } v.clock = () => 10; return out; }); }
  console.log('life:', JSON.stringify({ ...cost, sprites: await page.evaluate(() => game.close?.info()) }));
  if (!await page.evaluate(() => import('./render/life.js').then(() => 1, () => 0))) return;      // the code of before
  await page.evaluate(() => { look(...SPOT.crowd, -1); }); await settle(page);
  expect(await page.evaluate(() => game.view.extra.filter(e => e.made && e.cast).length > 10), 'the crowd is drawn at four pixels a unit');
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => look(...SPOT.crowd, 0)); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
