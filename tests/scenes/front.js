// The engine in front, when it can (Q1, PLAN §112), on a phone: a line with a turning loop before each of its two stations. The train comes out of its station
// backwards, runs past the loop, stops, sets back into it (front) and comes out with its engine in front (-round). Then a line without loops: after a few legs
// backwards the player is told once that this is slower, and a tap opens the train with the same in its panel (-hint, -panel).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 60000 }); await frames(page); };

/** Level land with a line of its own; loops: with one before each station. Runs in the page. */
const make = page => page.evaluate(async () => {
  const { layPath } = await import('./sim/track/lay.js'), { anchorAt } = await import('./sim/build/templates.js'), { planLoop, headAt } = await import('./sim/build/turnloop.js'), { openEnds } = await import('./sim/build/pieces.js');
  const w = game.world, m = w.map, W = 168, H = 25; let best = null;
  for (let y = 20; y < m.h - 50; y += 4) for (let x = 10; x < m.w - W - 10; x += 4) {
    let lo = 99, hi = 0, ok = true, wet = 0;
    for (let j = 0; j < H && ok; j += 2) for (let i = 0; i < W; i += 2) { if (m.flagsAt(x + i, y + j) & (0x8000 | 0x4000)) { ok = false; break; } wet += m.flagsAt(x + i, y + j) & 1; const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
    if (ok && (!best || hi - lo + wet < best.r)) best = { x, y, r: hi - lo + wet, hi };
  }
  if (!best) return { why: 'no place' };
  const { x, y, hi } = best, z = hi * 4, Y = y + 20;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, hi);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m.setFlags(x + i, y + j, 0);
  w.money.cash = 1e6; w.lesson.over = true; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 });
  window.line = loops => {
    layPath(w.track, { x: x + 4, y: Y, side: 2, h: 0, z }, '160S');
    if (loops) for (const [i, east] of [[124, true], [42, false]]) { const p = planLoop(w.track, headAt({ ...anchorAt(w.track, x + i, Y), side: east ? 2 : 0, h: east ? 0 : 4 }), 'small', false), r = p.error ? p : w.builder.loop(p); if (r.status !== 'green') return { why: `loop ${p.error || JSON.stringify(r.reasons)}` }; }
    layPath(w.track, { x: x + 21, y: Y, side: 2, h: 0, z }, 'L 3S'); const e = openEnds(w.track, w.graph).find(q => q.y < Y && q.x > x + 18 && q.x < x + 30); let d = null;
    for (const [i, j] of [[0, 0], [1, 0], [0, -1], [1, -1], [-1, 0], [0, 1]]) if (!d?.id) d = w.stations.addDepot(e.x + i, e.y + j);
    const a = w.stations.add(x + 9, Y, 4), b = w.stations.add(x + 158, Y, 4), t = w.trains.buy(d.id, 'mixed', ['coach', 'coach']); if (!a.id || !b.id || !t.id) return { why: `${a.why} ${b.why} ${t.why}` };
    w.orders.set(t, [{ id: a.id }, { id: b.id }]); window.tr = t; return { ok: true };
  };
  window.state = () => { const q = tr.path.at(-1); return { x: q.x - x, y: q.y - Y, flip: tr.flip, v: tr.v, turn: tr.turn, stop: !!tr.plan?.stop }; };
  window.go = (n, until) => { let k = 0; for (; k < n; k++) { w.step(); if (until && until(state())) break; } return { k, ...state() }; };
  window.look = (i, j, zoom) => { const c = game.view.cam; c.lookAtTile(x + i, Y + j, zoom); c.y -= hi * 8; c.clamp(); c.moved = true; };
  return line(true);
});

export async function run(page, { shot, expect }) {
  const made = await make(page); expect(!made.why, `a place for it (${made.why})`);
  const out = await page.evaluate(() => { go(6000, s => s.x > 140 && tr.station && s.v === 0); go(6000, s => s.x < 20 && tr.station && s.v === 0); look(38, -2, 1); return go(2000, s => s.turn && s.x > 30); });
  await settle(page); await shot('-past');
  expect(out.flip && out.turn && out.v === 0 && out.x > 40, `out of the station backwards, it stops past the loop (${JSON.stringify(out)})`);
  const round = await page.evaluate(() => go(2000, s => !s.flip && Math.abs(s.y) > 3));
  await settle(page); await shot('');
  expect(!round.flip && Math.abs(round.y) > 3, `round the loop, engine in front (${JSON.stringify(round)})`);
  const on = await page.evaluate(() => { const r = go(3000, s => s.x > 70 && s.y === 0); look(70, 0, 2); return r; });
  await settle(page); await shot('-round');
  expect(!on.flip && on.x > 70, `and on with its engine in front (${JSON.stringify(on)})`);
  await page.evaluate(() => { const o = game.world.orders, s = tr.orders; tr.legs = [100, 90, 3]; tr.flip = true; tr.v = 11; o.set(tr, s); game.world.facing.called(tr); tr.legs = [0, 0, 4]; });
  await page.waitForFunction(() => /engine at the back/.test(document.querySelector('#note').textContent), null, { timeout: 8000 });
  await settle(page); await shot('-hint');
  await page.click('#note'); await page.waitForSelector('#trains .back', { timeout: 5000 }); await frames(page); await shot('-panel');
  const text = await page.evaluate(() => document.querySelector('#trains .back').textContent);
  expect(/Slower this way: 45 km\/h at most, not \d+/.test(text) && !/loop|Junction/i.test(text), `the panel says how much slower, not what to do (${text})`);
}
