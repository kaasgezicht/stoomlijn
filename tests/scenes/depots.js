// Depots scene: with the Depot tool on, a gold ring marks every line end; a tap on the ring puts the
// depot there, on lines in all eight directions (four straight on screen, four diagonal), each with
// a train that has just left. Pictures: the rings, the depots, the trains coming out.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  // the flattest dry patch; a star of eight lines around its middle, each starting 4 tiles out
  await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, S = 26;
    let best = null;
    for (let y = 20; y < m.h - 50; y += 3) for (let x = 20; x < m.w - 50; x += 3) {
      let ok = true, lo = 99, hi = 0;
      for (let j = 0; j < S && ok; j++) for (let i = 0; i < S; i++) { if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, L: hi };
    }
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], cx = best.x + 13, cy = best.y + 13;
    D.forEach(([dx, dy], h) => game.track.lay(cx + dx * 4, cy + dy * 4, h, dx && dy ? '12S' : '8S', best.L * 4));
    const c = game.view.cam; c.lookAtTile(cx, cy, 1); c.y -= best.L * 8; c.clamp(); c.moved = true;
    game.world.money.cash = 1e6; Object.assign(game.world.stores.have, { wood: 1000, iron: 1000 });
  });
  await settle(page);
  await page.click('#build [data-tool="depot"]'); await settle(page);
  const rings = await page.evaluate(() => game.build.state.rings.length);
  expect(rings === 16, `a ring at both ends of eight lines (${rings})`);
  await shot('-rings');
  // tap the inner ring of each line
  for (let k = 0; k < 8; k++) {
    const p = await page.evaluate(() => {
      const cam = game.view.cam, r = document.getElementById('game').getBoundingClientRect();
      const [x, y] = [...game.build.state.rings].sort((a, b) => Math.hypot(a[0] - cam.W / 2, (a[1] - cam.H / 2) * 2) - Math.hypot(b[0] - cam.W / 2, (b[1] - cam.H / 2) * 2))[0];
      return [r.left + x * r.width / cam.W, r.top + y * r.height / cam.H];
    });
    await page.mouse.click(...p); await frames(page);
  }
  const got = await page.evaluate(() => [game.world.stations.depots.size, new Set([...game.world.stations.depots.values()].map(d => d.p)).size, game.build.state.rings.length]);
  expect(got[0] === 8 && got[1] === 6 && got[2] === 8, `eight depots on all kinds of piece, eight rings left (${got})`);
  await page.click('#build [data-tool="depot"]');
  await settle(page); await shot('-built');
  const why = await page.evaluate(() => [...game.world.stations.depots.keys()].map(id => game.world.trains.buy(id, 'tank', []).why).filter(Boolean));
  expect(!why.length, `a train in each (${why})`);
  await settle(page); await shot('-inside');
  await page.evaluate(() => { for (let i = 0; i < 45; i++) game.world.step(); }); await settle(page); await shot('-leaving');
}
