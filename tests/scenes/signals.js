// Signals scene (E2, PLAN §27.4) on a touch screen: with the Signals tool a tap places, turns, doubles
// and takes away a signal, a finger drag plans a row, "Whole line" a line from switch to switch, and
// Undo takes it back; the blocks are coloured, the busy one red and dashed. Pictures: the three kinds
// at stop and at go (-types), a planned row (-plan), the blocks (-blocks), a red signal's panel (-why),
// zoomed out (-far).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); await page.waitForTimeout(400); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 100; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 40 && ok; j++) for (let i = 0; i < 44; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    if (!best) return { why: 'no flat place' };
    const { x, y, hi } = best, z = hi * 4;
    for (let j = 0; j <= 40; j++) for (let i = 0; i <= 44; i++) m.setCorner(x + i, y + j, hi);
    for (let j = 0; j < 40; j++) for (let i = 0; i < 44; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 });
    layPath(w.track, { x: x + 1, y: y + 16, side: 2, h: 0, z }, '42S'); layPath(w.track, { x: x + 1, y: y + 22, side: 2, h: 0, z }, '42S');
    layPath(w.track, { x: x + 20, y: y + 16, side: 2, h: 0, z }, 'R 11S L 3S');
    const cam = game.view.cam; cam.lookAtTile(x + 21, y + 19, 1); cam.y -= hi * 8; cam.clamp(); cam.moved = true;
    // where a tile's middle is on the page, a bit to its left (-y) or right (+y)
    window.spotOf = (i, j, off = 0) => { const c = game.view.cam, X = (x + i + 0.5) * 16, Y = (y + j + 0.5 + off) * 16, r = document.getElementById('game').getBoundingClientRect(); return [r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, r.top + (c.H / 2 + ((X + Y) / 2 - hi * 8 - c.y) * c.vis) * r.height / c.H]; };
    window.sigs = () => [...w.signals.list.values()].map(g => [g.x - x, g.y - y, g.s, g.kind].join());
    return { x, y };
  });
  expect(!at.why, `a flat place (${at.why})`);
  await settle(page);
  const tap = async (i, j, off) => { const [x, y] = await page.evaluate(a => spotOf(...a), [i, j, off]); await page.touchscreen.tap(x, y); await frames(page); };
  const sigs = () => page.evaluate(() => sigs()), sel = k => page.tap(`#build [data-sig="${k}"]`);
  await page.tap('#build [data-tool="signals"]'); await frames(page);
  // the tapped side: left of the way to +x is -y
  await tap(8, 16, -0.3); let s = await sigs(); expect(s.length === 1 && s[0].split(',')[2] === '0', `a signal for the way whose left was tapped (${s})`);
  // the same tap again opens its menu, and changes nothing; the menu turns it, makes a pair of it, takes it away (more of it: scene signalmenu)
  const menu = k => page.tap(`#sigmenu [data-sm="${k}"]`).then(() => frames(page));
  await tap(8, 16, -0.3); expect(await page.isVisible('#sigmenu') && (await sigs()).join() === s.join(), `its menu (${await sigs()})`);
  await menu('turn'); s = await sigs(); expect(s.length === 1 && s[0].split(',')[2] === '2', `turned round (${s})`);
  await menu('both'); s = await sigs(); expect(s.length === 2, `both ways (${s})`);
  await menu('one'); s = await sigs(); expect(s.length === 2, `it asks which (${s})`); { const q = await page.evaluate(async () => { const { waySpot } = await import('./render/signals.js'), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), [x, y] = waySpot(game.world, c, [...game.world.signals.list.values()][0]); return [r.left + x * r.width / c.W, r.top + y * r.height / c.H]; }); await page.touchscreen.tap(...q); await frames(page); } s = await sigs(); expect(s.length === 1, `one stays (${s})`); await menu('delete'); s = await sigs(); expect(s.length === 0 && !await page.isVisible('#sigmenu'), `gone (${s})`);
  await tap(8, 16, 0.3); s = await sigs(); expect(s.length === 1 && s[0].split(',')[2] === '2', `the other side: the other way (${s})`);
  await tap(8, 28); expect((await page.textContent('#build .status')).includes('Tap on track'), 'beside the track it says so');
  await page.tap('#build [data-act="undo"]'); await frames(page); expect((await sigs()).length === 0, 'undo goes one tap back');
  await page.evaluate(() => { const w = game.world; w.builder.signals([...w.signals.list.values()].map(g => ({ ...g, kind: null }))); });
  // a row by a finger drag
  const drag = async (from, to) => {
    const c = await page.context().newCDPSession(page), a = await page.evaluate(q => spotOf(...q), from), b = await page.evaluate(q => spotOf(...q), to), P = (x, y) => [{ x, y }];
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: P(...a) });
    for (let i = 1; i <= 12; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: P(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12) });
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(page);
  };
  await drag([6, 16], [36, 16]); await settle(page);
  const plan = await page.evaluate(() => ({ text: document.querySelector('#build .status').textContent, n: game.world.signals.size, go: !document.querySelector('#build [data-act="build"]').hidden }));
  expect(plan.go && plan.n === 0 && /signals/.test(plan.text) && /path signal/.test(plan.text), `a plan with its price, nothing built yet (${JSON.stringify(plan)})`); await shot('-plan');
  // the browser may turn a touch into a click later than two frames when it is busy: wait for the row itself
  await page.tap('#build [data-act="build"]'); await page.waitForFunction(() => game.world.signals.size > 0, null, { timeout: 5000 }).catch(async () => console.log('signals: nothing built;', await page.textContent('#build .status'))); await frames(page); s = await sigs();
  expect(s.length >= 4 && s.every(g => g.split(',')[2] === '0') && s.some(g => g.endsWith('path')) && s.some(g => g.endsWith('block')), `a row one way, a path signal before the switch (${s})`);
  await page.tap('#build [data-act="undo"]'); await frames(page); expect((await sigs()).length === 0, 'undone as one');
  await page.tap('#build [data-act="build"]', { timeout: 300 }).catch(() => {});
  // the mouse does the same
  const [a, b] = await page.evaluate(() => [spotOf(6, 16), spotOf(36, 16)]);
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await page.mouse.move(...b, { steps: 4 }); await page.mouse.up(); await frames(page);
  await page.click('#build [data-act="build"]'); await frames(page); const row = (await sigs()).length; expect(row === s.length, `the same row with the mouse (${row})`);
  // a whole line, turned round, one-way
  await sel('whole'); await sel('oneway'); await tap(30, 22, -0.3); await sel('turn'); await frames(page); await page.tap('#build [data-act="build"]'); await frames(page);
  s = (await sigs()).filter(g => g.split(',')[1] === '22'); expect(s.length >= 1 && s.every(g => g.split(',')[2] === '2' && g.endsWith('oneway')), `the lower line for the other way (${s})`);
  await sel('whole');
  // trains: one held in a block, one waiting for it
  await page.evaluate(({ x, y }) => {
    const w = game.world, d = w.stations.addDepot(x + 1, y + 16), S = window.S = { a: w.trains.buy(d.id, 'tank', ['coach']) };
    for (let i = 0; i < 1500 && S.a.path.at(-1).x < x + 17; i++) w.step(); S.a.hold = true; for (let i = 0; i < 60; i++) w.step();
    S.b = w.trains.buy(d.id, 'tank', ['coach']); for (let i = 0; i < 900 && !S.b.atRed; i++) w.step();
  }, at);
  await settle(page); await shot('-blocks');
  const red = await page.evaluate(() => ({ red: S.b.atRed, by: S.b.behind, a: S.a.id })); expect(red.red && red.by === red.a, `the second train waits at red (${JSON.stringify(red)})`);
  await page.tap('#build [data-tool="signals"]'); await frames(page);
  const spot = await page.evaluate(async () => {
    const { signalSpots } = await import('./render/signals.js'), c = game.view.cam, h = S.b.path.at(-1), q = signalSpots(game.world, c).find(o => o.g.x === h.x && o.g.y === h.y), r = document.getElementById('game').getBoundingClientRect();
    return [r.left + q.x * r.width / c.W, r.top + q.y * r.height / c.H];
  });
  await page.touchscreen.tap(...spot); await settle(page);
  expect(/Train 1 is in the block/.test(await page.textContent('#trains .panel')), `tapping it says why (${await page.textContent('#trains .panel')})`); await shot('-why');
  // each lamp by its colour in the picture: the block with train 1 red, the empty ones green; one-way signals nobody comes to yellow
  const lamps = await page.evaluate(async () => { const { lampOf } = await import('./render/signals.js'); return game.world.signals && [...game.world.signals.list.values()].map(g => `${g.kind} ${lampOf(game.world, g)}`); });
  expect(lamps.includes('block stop') && lamps.includes('block go') && lamps.includes('oneway wait'), `red, green and yellow (${lamps})`);
  const free = await page.evaluate(async () => {
    const { signalSpots, lampOf } = await import('./render/signals.js'), c = game.view.cam, q = signalSpots(game.world, c).filter(o => lampOf(game.world, o.g) === 'wait').at(-1), r = document.getElementById('game').getBoundingClientRect();
    return [r.left + q.x * r.width / c.W, r.top + q.y * r.height / c.H];
  });
  await page.touchscreen.tap(...free); await settle(page); expect(/Yellow\..*turns green when a train comes/.test(await page.textContent('#trains .panel')), `yellow says why (${await page.textContent('#trains .panel')})`); await shot('-yellow');
  await page.evaluate(() => { game.trains.open(null); game.view.cam.step(1); }); await settle(page); await shot('-far');
  // the three kinds side by side, at stop and at go
  await page.evaluate(async ({ x, y }) => {
    const w = game.world, { signalSprites } = await import('./render/signals.js'); void signalSprites;
    for (const t of [...w.trains.list.values()]) { w.claims.release(t); w.trains.list.delete(t.id); } w.trains.refreshOcc();
    for (const g of [...w.signals.list.values()]) w.signals.remove(g.x, g.y, g.p, g.s);
    ['block', 'path', 'oneway'].forEach((k, i) => { w.signals.add(x + 5 + i * 5, y + 16, 0, 0, k); w.signals.add(x + 5 + i * 5, y + 22, 0, 2, k); });
    w.signals.shows = g => (g.y === y + 22 ? { go: true, id: 0 } : { go: false, id: 0, wait: g.kind === 'path' });
    const cam = game.view.cam; cam.lookAtTile(x + 11, y + 19, 0); cam.y -= w.map.corner(x, y) * 8; cam.clamp(); cam.moved = true;
  }, at);
  await settle(page); await shot('-types');
}
