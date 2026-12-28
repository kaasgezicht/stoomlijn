// A train without stops (PLAN §119), on a phone: it waits, a message says so, the list of trains shows it with a Route button (-list); there "All
// suitable stations" gives it its stops (allstops) and it sets out, by its own way over the switches, which lie the other way.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 30000 }); await frames(page); await page.waitForTimeout(400); };

export async function run(page, { shot, expect }) {
  const made = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, W = 70, H = 16; let best = null;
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
    layPath(w.track, { x: x + 2, y: Y, side: 2, h: 0, z }, '64S'); layPath(w.track, { x: x + 24, y: Y, side: 2, h: 0, z }, 'R 5S L 24S');
    const y2 = Math.max(...[...w.graph.at.keys()].map(k => Math.floor(k / 12 / m.w))), st = [w.stations.add(x + 10, Y, 4), w.stations.add(x + 58, Y, 4), w.stations.add(x + 46, y2, 4)], d = w.stations.addDepot(x + 2, Y);
    const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']); if (!tr.id || st.some(s => !s.id)) return { why: `${tr.why} ${st.map(s => s.why)}` };
    for (let i = 0; i < 200; i++) w.step(); const c = game.view.cam; c.lookAtTile(x + 14, Y + 6, 1); c.y -= hi * 8; c.clamp(); c.moved = true;
    return { id: tr.id, alerts: w.stuck.list.map(a => a.kind), stood: tr.path.at(-1).x - x };
  });
  expect(!made.why, `a place for it (${made.why})`); expect(made.alerts?.join() === 'nostops', `it is an alert (${JSON.stringify(made)})`);
  await page.waitForFunction(() => /has no stops/.test(document.body.innerText), null, { timeout: 5000 });
  await page.evaluate(() => game.trains.open('list')); await settle(page); await shot('-list');
  await page.tap('#trains [data-route]'); await frames(page); expect(/All suitable stations/.test(await page.textContent('#trains .panel')), 'its Route opens');
  await page.tap('#trains [data-act="allStops"]'); await settle(page); await shot('');
  // nobody lives beside these three: after a month without a fare it may say so (PLAN §124), and nothing else
  const r = await page.evaluate(id => { const w = game.world, tr = w.trains.list.get(id), seen = new Set(); const n = tr.orders.length; for (let i = 0; i < 4000; i++) { w.step(); if (tr.station) seen.add(tr.station); } return { n, seen: seen.size, alerts: w.stuck.list }; }, made.id);
  expect(r.n >= 3 && r.seen === 3 && r.alerts.every(a => a.kind === 'unpaid' && a.reason === 'people'), `it calls at all three (${JSON.stringify(r)})`);
}
