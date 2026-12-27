// A tap on track shows its wear (S1, PLAN §118.6), on a phone by touch, then at a desk by mouse, by day and at night: new and worn track, a
// switch, a bridge over the line, the i button; without a repair train only what is so, with one the button that sends it. Pictures: (worn),
// -new, -info, -mend, -night, -desk, -desknight. Says what drawing the open panel's stretch costs.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12&weather=fair';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); await page.waitForTimeout(400); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000); await page.addStyleTag({ content: '#note { display: none !important; }' });       // the notice about the first worn track lies over the taps
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), w = game.world, m = w.map; let best = null;
    for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 28 && ok; j++) for (let i = 0; i < 44; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    const { x, y, hi } = best, z = hi * 4; for (let j = 0; j <= 28; j++) for (let i = 0; i <= 44; i++) m.setCorner(x + i, y + j, hi); for (let j = 0; j < 28; j++) for (let i = 0; i < 44; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000, coal: 1000 });
    layPath(w.track, { x: x + 1, y: y + 12, side: 2, h: 0, z }, '42S'); layPath(w.track, { x: x + 28, y: y + 12, side: 2, h: 0, z }, 'R 8S'); w.track.addSpan({ kind: 'bridge', type: 'girder', x: x + 22, y: y + 9, side: 3, h: 2, n: 7, z: z + 24, g: 0 });
    window.dep = w.stations.addDepot(x + 1, y + 12); const k = i => w.trains.key(x + i, y + 12, 0); for (let i = 3; i < 28; i++) w.wear.set(k(i), TRACK.life * (i < 10 ? 0.3 : i < 16 ? 0.6 : i < 19 ? 0.92 : i < 23 ? 0.75 : 0.1));
    window.keyAt = k; const deck = w.trains.key(x + 22, y + 11, 7), { pieceLine } = await import('./render/wearline.js');
    window.spotOn = i => { const c = game.view.cam, [a, b] = pieceLine(w, c, i === 'deck' ? [...w.graph.pieceEdge.keys()].find(q => q % 12 > 5 && q - q % 12 === deck - deck % 12) : k(i)), r = document.getElementById('game').getBoundingClientRect(); return [r.left + (a[0] + b[0]) / 2 * r.width / c.W, r.top + (a[1] + b[1]) / 2 * r.height / c.H]; };
    window.look = (i, zoom, dy = 0) => { const c = game.view.cam; c.lookAtTile(x + i, y + 12, zoom); c.y -= hi * 8 - dy; c.clamp(); c.moved = true; }; look(19, 1, -90);
  });
  await settle(page);
  const on = i => page.evaluate(i => spotOn(i), i), text = () => page.innerText('#trains .panel'), mode = () => page.evaluate(() => [game.trains.state.mode, game.trains.state.id]), touch = async i => { await page.touchscreen.tap(...await on(i)); await frames(page); };
  await touch(12); expect((await mode()).join() === `track,${await page.evaluate(() => keyAt(12))}`, `the piece tapped (${await mode()})`);
  let t = await text(); expect(/60% worn/.test(t) && /only 45 km\/h/.test(t) && /92% worn/.test(t) && /slows trains to 15/.test(t) && /From 70% worn: 30 km\/h/.test(t) && /25 pieces/.test(t), `its numbers (${t})`);
  expect(!await page.$('#trains [data-act="mendTrack"]') && !/Mend this/.test(t), 'no repair train: no button'); await settle(page); await shot('');
  const free = await page.evaluate(() => { const p = document.querySelector('#trains .panel').getBoundingClientRect(), [x, y] = spotOn(12); return !(x > p.left && x < p.right && y > p.top && y < p.bottom); }); expect(free, 'the tapped piece is not under the panel');
  const i = '#trains [data-info]', box = await page.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.width, r.height]; }, i); expect(box.every(v => v >= 44), `44 px for the i button (${box})`); await page.tap(i); await frames(page); expect(/Every train wears/.test(await text()) && /works wagon/.test(await text()), 'what wear is'); await shot('-info');
  await page.tap(i); await page.evaluate(() => look(35, 1, -90)); await settle(page); await touch(35); t = await text(); expect(/0% worn/.test(t) && /full speed/.test(t) && /needs no mending/.test(t), `new track (${t})`); await settle(page); await shot('-new');
  await page.evaluate(() => look(19, 1, -90)); await settle(page); await touch('deck'); expect(await page.evaluate(() => game.trains.state.id % 12 > 5), 'the bridge over the line has its own'); const was = await mode();
  await page.evaluate(() => { const [x, y] = spotOn(12); window.beside = [x - 30, y + 60]; }); await page.touchscreen.tap(...await page.evaluate(() => beside)); await frames(page); expect((await mode()).join() === was.join(), 'land beside track is land');
  // with a repair train
  await page.evaluate(() => { const w = game.world, tr = window.tr = w.trains.buy(dep.id, 'tank', ['works']); tr.hold = true; }); await touch(12); expect(await page.isEnabled('#trains [data-act="mendTrack"]'), 'the button'); await page.tap('#trains [data-act="mendTrack"]'); await page.waitForTimeout(300);
  const job = await page.evaluate(() => tr.job.size); expect(job === 25 && /is to mend it/.test(await text()) && !await page.isEnabled('#trains [data-act="mendTrack"]'), `it is sent (${job})`); await settle(page); await shot('-mend');
  await page.tap('#trains [data-train]'); await frames(page); expect((await mode())[0] === 'train', 'its button goes to the train');
  // Repair open: a tap there still chooses track
  await page.tap('#trains [data-act="repair"]'); await frames(page); await touch(12); expect((await mode())[0] === 'repair', 'not while choosing track to repair'); await page.evaluate(() => game.trains.open(null));
  await page.evaluate(() => { const w = game.world; w.repair.clear(tr); });
  // what it costs to draw
  const cost = await page.evaluate(async () => {
    game.trains.open('track', keyAt(12)); const c = document.createElement('canvas'), g = game.view.cam; c.width = g.W; c.height = g.H; const x = c.getContext('2d'), n = 400, a = performance.now(); for (let i = 0; i < n; i++) game.trains.drawOrders(x); x.getImageData(0, 0, 1, 1); return (performance.now() - a) / n;
  }); console.log(`tracktap: drawing the stretch ${cost.toFixed(3)} ms`); expect(cost < 1, `under 1 ms a picture (${cost})`);
  await page.evaluate(() => { game.hour = 22; look(19, 1, -90); }); await settle(page); await shot('-night'); await page.evaluate(() => { game.hour = 12; });
  // at a desk
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => { game.trains.open(null); look(19, 1); }); await settle(page); await page.mouse.click(...await on(17)); await frames(page); expect(/92% worn/.test(await text()), 'by mouse'); await settle(page); await shot('-desk');
  await page.keyboard.press('Escape'); await frames(page); expect(await page.isHidden('#trains .panel'), 'Esc closes it');
  await page.evaluate(() => { game.hour = 22; }); await page.mouse.click(...await on(12)); await settle(page); await shot('-desknight');
}
