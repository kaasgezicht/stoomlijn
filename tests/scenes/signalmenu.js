// Signals in tight places (T1, PLAN §120): a junction with signals close to each other, on a phone by touch, then at a desk by mouse and keys.
// A tap on a lamp opens the menu and changes nothing; the arrow turns under the menu; another close by, by its rings; the menu at each edge
// of the screen; Delete and Esc. Pictures: the junction; -menu; -rings; -row at 1x; -left, -right, -top, -low: at the edges; -side: a phone on its side; -desk.
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12&weather=fair';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); await page.waitForTimeout(400); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; let best = null;
    for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 30 && ok; j++) for (let i = 0; i < 44; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    const { x, y, hi } = best, z = hi * 4; for (let j = 0; j <= 30; j++) for (let i = 0; i <= 44; i++) m.setCorner(x + i, y + j, hi); for (let j = 0; j < 30; j++) for (let i = 0; i < 44; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000, coal: 1000 });
    layPath(w.track, { x: x + 1, y: y + 10, side: 2, h: 0, z }, '40S'); layPath(w.track, { x: x + 1, y: y + 13, side: 2, h: 0, z }, '40S'); layPath(w.track, { x: x + 12, y: y + 10, side: 2, h: 0, z }, 'R S L'); layPath(w.track, { x: x + 22, y: y + 13, side: 2, h: 0, z }, 'R 6S'); layPath(w.track, { x: x + 20, y: y + 10, side: 2, h: 0, z }, 'L 5S');
    const e = [...w.graph.edges.values()], put = (i, j, s, k) => w.signals.add(x + i, y + j, 0, s, k);
    window.placed = [put(10, 10, 0, 'path'), put(9, 13, 0, 'path'), put(18, 10, 0, 'path'), put(18, 10, 2, 'block'), put(20, 13, 0, 'path'), put(19, 13, 2, 'block')];
    for (const q of e.filter(q => q.pieces.length > 4 && q.pieces.some(p => PIECE_DIAG(p[2])))) { const l = q.pieces.filter(p => PIECE_DIAG(p[2])); for (const [px, py, p, s] of l.slice(1, 4)) w.signals.add(px, py, p, s, 'block'); }
    function PIECE_DIAG(p) { return p > 1; }
    window.sigs = () => [...w.signals.list.values()].map(g => [g.x - x, g.y - y, g.p, g.s, g.kind].join()).sort().join(' ');
    window.look = (i, j, zoom, dx = 0, dy = 0) => { const c = game.view.cam, k = c.W / document.getElementById('game').clientWidth; c.lookAtTile(x + i, y + j, zoom); c.y -= hi * 8; c.x -= dx * k / c.vis; c.y -= dy * k / c.vis; c.clamp(); c.moved = true; };
    const { signalSpots } = await import('./render/signals.js');
    window.spotAt = (i, j, s, part = 'lamp') => { const c = game.view.cam, g = w.signals.get(x + i, y + j, 0, s); if (!g) return null; const q = signalSpots(w, c, [g])[0], r = document.getElementById('game').getBoundingClientRect(); return [r.left + q[part][0] * r.width / c.W, r.top + q[part][1] * r.height / c.H]; };
    look(17, 12, 1);
  });
  expect(await page.evaluate(() => placed.every(q => q === null)), 'the signals stand'); await settle(page); await page.tap('#build [data-tool="signals"]'); await settle(page); await shot('');
  const at = (...a) => page.evaluate(a => spotAt(...a), a), sigs = () => page.evaluate(() => sigs()), cash = () => page.evaluate(() => game.world.money.cash), press = k => page.tap(`#sigmenu [data-sm="${k}"]`).then(() => frames(page));
  const touch = async p => { await page.touchscreen.tap(...p); await frames(page); };
  // is the menu whole on the screen, clear of the bars and of its signal, its buttons 44 px?
  const stands = async (name, p) => {
    const q = await page.evaluate(() => { const b = e => { const r = document.querySelector(e).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; return { m: b('#sigmenu'), low: b('#build')[1], top: b('#hud')[3], W: innerWidth, small: [...document.querySelectorAll('#sigmenu button')].filter(b => b.getBoundingClientRect().height < 44 || b.scrollWidth > b.clientWidth + 1).length }; }), [l, t, r, b] = q.m;
    expect(r > l && l >= 0 && t >= q.top && r <= q.W && b <= q.low, `${name}: whole, between the bars (${JSON.stringify(q)})`); expect(!(p[0] > l && p[0] < r && p[1] > t && p[1] < b), `${name}: not over its signal`); expect(!q.small, `${name}: buttons of 44 px, their words inside`);
  };
  const was = await sigs(), money = await cash();
  for (const part of ['foot', 'lamp', 'arrow']) { await touch(await at(18, 10, 0, part)); expect(await page.isVisible('#sigmenu') && await sigs() === was, `a tap on its ${part}: the menu, nothing changed`); await press('close'); }
  await touch(await at(18, 10, 0)); await stands('in the middle', await at(18, 10, 0)); expect(await page.evaluate(() => document.querySelector('#build [data-sig="path"]').classList.contains('on')), 'the bar shows its kind'); await settle(page); await shot('-menu');
  await press('beside'); await stands('the rings', await at(18, 10, 0)); expect(await sigs() === was, 'only rings yet'); await settle(page); await shot('-rings');
  const p = await at(18, 10, 0, 'arrow'); await touch([p[0] - 50, p[1] - 25]); expect((await sigs()).split(' ').length === was.split(' ').length + 1 && await page.isVisible('#sigmenu') && await at(16, 10, 0), `one more close by, past the one that stands there (${await sigs()})`);
  await press('turn'); expect(await at(17, 10, 2), 'turned'); await page.tap('#build [data-act="undo"]'); await page.tap('#build [data-act="undo"]'); await frames(page); expect(await sigs() === was && await cash() === money, 'two times Undo: as it was');
  // its kind, by the bar
  await touch(await at(10, 10, 0)); await page.tap('#build [data-sig="block"]'); await frames(page); expect((await sigs()).includes('10,10,0,0,block'), 'the bar changes its kind'); await page.tap('#build [data-act="undo"]'); await page.touchscreen.tap(30, 405); await frames(page); expect(!await page.isVisible('#sigmenu'), `a tap on the land closes the menu (${await page.textContent('#build .status')}; ${await page.evaluate(() => JSON.stringify(document.elementFromPoint(60, 200).id))})`);
  await page.evaluate(() => look(17, 12, 1)); await page.evaluate(() => game.view.cam.step(1)); await settle(page); await shot('-row');
  // at each edge of the screen; low: just above the bar, however high that is
  for (const [name, dx, dy] of [['left', -175, 0], ['right', 175, 0], ['top', 0, -270], ['low', 0, 0]]) {
    await page.evaluate(([low, dx, dy]) => look(19, 10, 1, dx, low ? Math.round(document.querySelector('#build').getBoundingClientRect().top - innerHeight / 2) - 15 : dy), [name === 'low', dx, dy]); await settle(page); const q = await at(18, 10, 0, 'foot'); await touch(q); expect(await page.isVisible('#sigmenu'), `${name}: the menu (${q})`); await stands(name, q); await shot(`-${name}`); await press('close');
  }
  await page.setViewportSize({ width: 780, height: 390 }); await page.evaluate(() => look(18, 10, 1, 0, -85)); await settle(page); await touch(await at(18, 10, 0)); await stands('on its side', await at(18, 10, 0)); await settle(page); await shot('-side'); await press('close'); expect(await page.isVisible('#build .dock'), 'the tools are back');
  // at a desk
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => look(17, 12, 1)); await settle(page); await page.mouse.click(...await at(20, 13, 0)); await frames(page); await stands('desk', await at(20, 13, 0)); await settle(page); await shot('-desk');
  const m = () => page.evaluate(() => { const r = document.querySelector('#sigmenu').getBoundingClientRect(); return [r.left, r.top]; }), m0 = await m(); await page.evaluate(() => { game.view.cam.pan(60, 30); }); await frames(page); const m1 = await m(); expect(m1[0] < m0[0] && m1[1] < m0[1], `it moves with the map (${m0} ${m1})`);
  await page.keyboard.press('Delete'); await frames(page); expect(!(await sigs()).includes('20,13,0,0') && !await page.isVisible('#sigmenu'), 'Delete deletes'); await page.keyboard.press('Control+z'); await frames(page); expect(await sigs() === was, `Ctrl+Z brings it back (${was}; ${await sigs()})`);
  await page.mouse.click(...await at(20, 13, 0)); await page.keyboard.press('Escape'); await frames(page); expect(!await page.isVisible('#sigmenu') && await page.isHidden('#menu') && await page.evaluate(() => game.build.state.tool === 'signals'), 'Esc closes the menu only');
  await page.mouse.click(...await at(20, 13, 0)); await frames(page); await page.evaluate(() => game.view.cam.step(99)); await page.waitForTimeout(900); expect(!await page.isVisible('#sigmenu'), 'no menu on the map view'); await page.evaluate(() => { const c = game.view.cam; c.step(1 - c.zoom); look(17, 12, 1); }); await settle(page);
  await page.click('#build [data-tool="signals"]'); await frames(page); expect(!await page.isVisible('#sigmenu'), 'the tool put away: no menu');
}
