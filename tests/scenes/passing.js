// A train takes the free track (P1, PLAN §106), on a phone: a passing loop with a train waiting at red on one track.
// The train from below takes the other, whose signal is green, and neither turns back. Pictures: coming (-coming), side by side (passing), from further out (-far).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 30000 }); await frames(page); await page.waitForTimeout(400); };

export async function run(page, { shot, expect }) {
  const made = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, W = 100, H = 14; let best = null;
    for (let y = 30; y < m.h - 50; y += 4) for (let x = 20; x < m.w - W - 20; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < H && ok; j += 2) for (let i = 0; i < W; i += 2) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    if (!best) return { why: 'no place' };
    const { x, y, hi } = best, z = hi * 4, Y = y + 4;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, hi);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 });
    layPath(w.track, { x: x + 2, y: Y, side: 2, h: 0, z }, '94S'); layPath(w.track, { x: x + 40, y: Y, side: 2, h: 0, z }, 'R 3S L 20S L 3S R');
    const y2 = Math.max(...[...w.graph.at.keys()].map(k => Math.floor(k / 12 / m.w)));
    for (const [i, j, s] of [[41, Y, 0], [42, Y, 2], [60, Y, 0], [46, y2, 2], [61, y2, 0]]) w.signals.add(x + i, j, 0, s, 'block');
    const d1 = w.stations.addDepot(x + 2, Y), d2 = w.stations.addDepot(x + 95, Y); if (!d1.id || !d2.id) return { why: `${d1.why} ${d2.why}` };
    const up = w.trains.buy(d1.id, 'tank', ['coach', 'coach']), down = w.trains.buy(d2.id, 'tank', ['coach', 'coach']);
    const a = w.stations.add(x + 8, Y, 4), b = w.stations.add(x + 86, Y, 4); if (!a.id || !b.id) return { why: `${a.why} ${b.why}` };
    const { visitAll } = await import('./sim/rail/allstops.js'); visitAll(w, up); visitAll(w, down);
    window.two = () => [up, down].map(t => { const q = t.path.at(-1); return { x: q.x - x, y: q.y - Y, flip: t.flip, red: !!t.atRed, v: t.v }; });
    window.go = (n, until) => { let k = 0; for (; k < n; k++) { w.step(); if (until && until(...window.two())) break; } return { k, at: window.two() }; };
    window.look = (i, zoom) => { const c = game.view.cam; c.lookAtTile(x + i, Y + 1, zoom); c.y -= hi * 8; c.clamp(); c.moved = true; };
    up.hold = true; const r = window.go(1500, (a, b) => b.red); up.hold = false; window.mine = r.at[1].y ? 0 : y2 - Y; return { ...r, y2: y2 - Y };
  });
  expect(!made.why, `a place for it (${made.why})`);
  expect(made.at?.[1].red && [0, made.y2].includes(made.at[1].y) && made.at[1].x > 40, `the train from above waits at red in the loop (${JSON.stringify(made.at)})`);
  const come = await page.evaluate(() => { look(44, 2); return go(1500, a => a.x >= 34); });
  await settle(page); await shot('-coming');
  expect(come.at[0].x >= 34 && !come.at[0].flip, `the train from below is before the switch (${JSON.stringify(come.at)})`);
  const by = await page.evaluate(() => go(600, a => a.x >= 48 || a.flip));
  await settle(page); await shot('');
  expect(by.at[0].y === await page.evaluate(() => window.mine) && !by.at[0].flip, `it took the free track (${JSON.stringify(by.at)})`);
  await page.evaluate(() => look(50, 1)); await settle(page); await shot('-far');
  const past = await page.evaluate(() => go(1500, (a, b) => (a.x > 75 && b.x < 30) || a.flip || b.flip));
  expect(past.at[0].x > 75 && past.at[1].x < 30 && past.at.every(t => !t.flip), `both went on, neither turned back (${JSON.stringify(past.at)})`);
}
