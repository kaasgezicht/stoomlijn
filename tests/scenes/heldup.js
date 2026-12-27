// The engine in front, also among other trains (W3, PLAN §126), on a phone: a line with a passing place in the middle and a turning loop at each end, two trains.
// One waits in the passing place while the other comes towards it (heldup), lets it by and goes on, its engine in front as before (-after). Then a train too
// long for the loops runs with its engine at the back: its panel says why the loop is of no use to it (-short), and Show brings the loop into sight (-show).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 60000 }); await frames(page); };

/** Level land with the line on it. Runs in the page. */
const make = page => page.evaluate(async () => {
  const { layPath } = await import('./sim/track/lay.js'), { planLoop } = await import('./sim/build/turnloop.js'), { openEnds } = await import('./sim/build/pieces.js');
  const w = game.world, m = w.map, W = 168, H = 25; let best = null;
  for (let y = 20; y < m.h - 50; y += 4) for (let x = 10; x < m.w - W - 10; x += 4) {
    let lo = 99, hi = 0, ok = true, wet = 0;
    for (let j = 0; j < H && ok; j += 2) for (let i = 0; i < W; i += 2) { if (m.flagsAt(x + i, y + j) & (0x8000 | 0x4000)) { ok = false; break; } wet += m.flagsAt(x + i, y + j) & 1; const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
    if (ok && (!best || hi - lo + wet < best.r)) best = { x, y, r: hi - lo + wet, hi };
  }
  if (!best) return { why: 'no place' };
  const { x, y, hi } = best, z = hi * 4, Y = y + 12, at = (i, moves) => layPath(w.track, { x: x + i, y: Y, side: 2, h: 0, z }, moves);
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, hi);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m.setFlags(x + i, y + j, 0);
  w.money.cash = 1e6; w.lesson.over = true; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 });
  at(24, '120S'); at(72, 'R 3S L 20S L 3S R');
  for (const east of [true, false]) { const e = openEnds(w.track, w.graph).filter(q => q.y === Y).sort((a, b) => (east ? b.x - a.x : a.x - b.x))[0], p = planLoop(w.track, e, 'small', !east), r = p.error ? p : w.builder.loop(p); if (r.status !== 'green') return { why: `loop ${p.error || JSON.stringify(r.reasons)}` }; }
  const a = w.stations.add(x + 32, Y, 4), b = w.stations.add(x + 132, Y, 4), ds = [];
  for (const [i, mv] of [[42, 'L 3S'], [112, 'L 3S']]) { at(i, mv); const e = openEnds(w.track, w.graph).find(q => q.y < Y && Math.abs(q.x - x - i) < 6); let d = null; for (const [p, q] of [[0, 0], [1, 0], [0, -1], [1, -1], [-1, 0], [0, 1]]) if (!d?.id) d = w.stations.addDepot(e.x + p, e.y + q); ds.push(d); }
  const up = w.trains.buy(ds[0].id, 'mixed', ['coach', 'coach']); w.orders.set(up, [{ id: b.id }, { id: a.id }]); up.hold = true;
  const down = w.trains.buy(ds[1].id, 'mixed', ['coach', 'coach']); if (!a.id || !b.id || !up.id || !down.id) return { why: `${a.why} ${b.why} ${up.why} ${down.why}` };
  w.orders.set(down, [{ id: a.id }, { id: b.id }]);
  const pos = t => { const q = t.path.at(-1); return { x: q.x - x, y: q.y - Y, flip: t.flip, v: Math.round(t.v * 10) / 10, turns: t.turns || 0 }; };
  for (const t of [up, down]) { t.turns = 0; t.side = t.flip; }
  window.go = (n, until) => { let k = 0; for (; k < n; k++) { w.step(); for (const t of [up, down]) if (t.flip !== t.side) { t.side = t.flip; t.turns++; } if (until && until(pos(up), pos(down))) break; } return { k, up: pos(up), down: pos(down) }; };
  window.look = (i, zoom) => { const c = game.view.cam; c.lookAtTile(x + i, Y, zoom); c.y -= hi * 8; c.clamp(); c.moved = true; };
  Object.assign(window, { up, down, lineX: x }); return { ok: true };
});

export async function run(page, { shot, expect }) {
  const made = await make(page); expect(!made.why, `a place for it (${made.why})`);
  const wait = await page.evaluate(() => { go(9000, u => false || down.path.at(-1).x - lineX < 40); go(600); up.hold = false; const inside = p => p.x > 70 && p.x < 100; return go(9000, (u, d) => (inside(u) && u.v === 0 && d.x - u.x < 45 && d.x > u.x && d.v > 5) || (inside(d) && d.v === 0 && d.x - u.x < 45 && d.x > u.x && u.v > 5)); });
  await page.evaluate(() => look(84, 2)); await settle(page); await shot('');
  expect(wait.k < 9000, `one waits in the passing place while the other comes (${JSON.stringify(wait)})`);
  const after = await page.evaluate(() => { const r = go(1500, (u, d) => u.x > d.x + 14 && u.v > 6 && d.v > 6); look(84, 2); return r; });
  await settle(page); await shot('-after');
  expect(after.up.x > after.down.x && !after.up.flip && !after.down.flip, `both have gone by, engine in front (${JSON.stringify(after)})`);
  const later = await page.evaluate(() => { up.turns = down.turns = 0; const c = [0, 0], st = [up.station, down.station]; for (let i = 0; i < 9000; i++) { go(1); [up, down].forEach((t, k) => { if (t.station && t.station !== st[k]) c[k]++; st[k] = t.station; }); } return { c, up: up.turns, down: down.turns, flip: [up.flip, down.flip] }; });
  expect(later.up + later.down <= 1 && Math.min(...later.c) >= 8 && !later.flip[0] && !later.flip[1], `a quarter of an hour on neither has turned to and fro (${JSON.stringify(later)})`);
  // too long for the loops
  await page.evaluate(async () => {
    const { lengthOf, partsOf } = await import('./sim/rail/trains.js'), w = game.world; down.hold = true; go(400); go(6000, u => u.x > 45 && u.x < 60 && !u.flip && up.station === 0);
    w.trains.list.delete(down.id); w.claims.release(down); w.trains.refreshOcc(); up.wagons = Array(10).fill('longTimber'); up.len = lengthOf(partsOf(up.loco, up.wagons)); w.orders.replan(up); go(9000, u => u.flip && u.v > 5 && u.x > 50 && u.x < 120);
    look(up.path.at(-1).x - lineX, 1); game.trains.open('train', up.id);
  });
  await page.waitForSelector('#trains .turns.short', { timeout: 5000 }); await settle(page); await shot('-short');
  const text = await page.evaluate(() => document.querySelector('#trains .turns').textContent);
  expect(/^The turning loop near .+ is too short for it: \d+ m round, and the train is \d+ m long\. Show$/.test(text), `why the loop is of no use (${text})`);
  const cam = () => page.evaluate(() => { const c = game.view.cam; return [c.x, c.y]; }), was = await cam();
  await page.click('#trains .turns button'); await page.waitForTimeout(600); await settle(page); await shot('-show'); const now = await cam();
  const seen = await page.evaluate(async () => {
    const { outlook } = await import('./sim/rail/outlook.js'), { toScreen, pointWorld } = await import('./render/ghost.js'), c = game.view.cam, [i, j] = outlook(game.world, up).at, k = c.W / document.getElementById('game').clientWidth, [px, py] = toScreen(c, ...pointWorld(i, j, 0, game.world.map.corner(i, j) * 4)), p = document.getElementById('trains').getBoundingClientRect();
    return { x: px / k, y: py / k, under: px / k > p.left && py / k < p.bottom, w: innerWidth, h: document.getElementById('build').getBoundingClientRect().top };
  });
  expect(!seen.under && seen.x > 0 && seen.x < seen.w && seen.y < seen.h, `beside the panel, not under it (${JSON.stringify(seen)})`);
  expect(Math.hypot(now[0] - was[0], now[1] - was[1]) > 100, `Show brings the loop into sight (${was} -> ${now})`);
}
