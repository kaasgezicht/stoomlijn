// Build tools scene (D5, PLAN §29.1), by touch: the Route tool goes over another line or, with Cross
// lines off, round it; a waypoint is dragged in and tapped away; a station placed with its tool and one
// demolished are undone; a via point is tapped onto a bridge in the world and one on the map view.
// Pictures: crossing (-cross), going round (-round), the via points (-via) and the map view (-map).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await page.waitForTimeout(300); await frames(page); };

export async function run(page, { shot, expect }) {
  const ids = await page.evaluate(async () => {
    const { planPieces } = await import('./sim/build/pieces.js'), w = game.world, m = w.map, W = 56, H = 34;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 100; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < H && ok; j++) for (let i = 0; i < W; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    if (!best) return { why: 'no flat place' };
    const { x, y, hi } = best, row = y + 16;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, i >= 21 && i <= 24 ? hi - 2 : hi);         // a ditch across
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000, coal: 1000 });
    const p = planPieces(w.track, { x: x + 2, y: row, side: 2, h: 0, z: hi * 4 }, [Array(18).fill('S'), { span: 'bridge' }, Array(22).fill('S')]), r = w.builder.build(p.pieces, p.spans);
    const d = w.stations.addDepot(x + 2, row), a = w.stations.add(x + 9, row, 4), t = w.trains.buy(d.id, 'tank', ['coach', 'coach']), q = p.pieces.filter(q => q.p >= 6);
    const cam = game.view.cam; window.look = z => { cam.lookAtTile(x + 28, row, z); cam.y -= hi * 8; cam.clamp(); cam.moved = true; }; look(1);
    const { toScreen } = await import('./render/ghost.js'), { viaMid } = await import('./ui/orders.js');
    window.spotOf = (i, j) => toScreen(cam, (i + 0.5) * 16, (j + 0.5) * 16, m.corner(i, j) * 8).map(v => v * innerWidth / cam.W);
    window.viaSpot = v => toScreen(cam, ...viaMid(w, v)).map(n => n * innerWidth / cam.W);
    return { why: r.status === 'red' ? JSON.stringify(r.reasons) : p.error || d.why || a.why || t.why, a: a.id, t: t.id, x, row, deck: q.length && [q[1].x, q[1].y, q[1].p] };
  });
  expect(!ids.why && ids.deck, `a line with a bridge, a station and a train (${JSON.stringify(ids)})`);
  const { x, row } = ids, tap = async (i, j) => { await page.touchscreen.tap(...await page.evaluate(([i, j]) => spotOf(i, j), [i, j])); await frames(page); };
  const press = async sel => { await page.tap(sel); await frames(page); }, done = async () => { await page.waitForFunction(() => !game.build.route.busy, null, { timeout: 30000 }); await frames(page); };
  const plan = () => page.evaluate(() => { const s = game.build.state, t = game.world.track; return { status: s.check?.status, err: s.drawErr, why: s.check?.reasons.map(r => r.code), n: s.plan?.pieces.length || 0, over: !!s.plan?.pieces.some(q => t.bitsAt(q.x, q.y)), via: game.build.route.via.length }; });
  await settle(page);

  // the route: across the line, then round it
  await press('[data-tool="route"]'); await tap(x + 36, row - 10); await tap(x + 36, row + 10); await done();
  const over = await plan(); expect(over.status && over.status !== 'red' && over.over, `it crosses the line (${JSON.stringify(over)})`); await settle(page); await shot('-cross');
  await press('[data-act="cross"]'); await done();
  const round = await plan(); expect(round.status && round.status !== 'red' && !round.over && round.n > over.n, `Cross lines off: round its end (${JSON.stringify(round)})`); await settle(page); await shot('-round');
  await press('[data-act="cross"]'); await done(); expect((await plan()).over, 'and on again');

  // a waypoint: dragged in with a finger, tapped away
  const cdp = await page.context().newCDPSession(page), touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  const from = await page.evaluate(() => { const r = game.build.route, p = r.piecePoints(), c = game.view.cam, k = Math.floor(p.length / 4); return p[k].map(v => v * innerWidth / c.W); }), to = await page.evaluate(([i, j]) => spotOf(i, j), [x + 31, row - 5]);
  await touch('touchStart', from); for (let k = 1; k <= 6; k++) await touch('touchMove', [from[0] + (to[0] - from[0]) * k / 6, from[1] + (to[1] - from[1]) * k / 6]); await touch('touchEnd'); await done();
  expect((await plan()).via === 1, `a waypoint (${JSON.stringify(await plan())})`);
  await page.touchscreen.tap(...to); await done(); const gone = await plan();
  expect(gone.via === 0 && gone.n === over.n, `tapped away, the line is as before (${JSON.stringify(gone)})`);
  await press('[data-act="cancel"]');

  // a station with its tool, undone and placed again; demolished and undone
  const st = () => page.evaluate(() => ({ n: game.world.stations.list.size, cash: game.world.money.cash })), was = await st();
  await press('[data-tool="station"]'); await tap(x + 38, row); await press('[data-act="build"]'); const put = await st();
  expect(put.n === was.n + 1 && put.cash < was.cash, `a station (${JSON.stringify([was, put])})`);
  await press('[data-act="undo"]'); expect(JSON.stringify(await st()) === JSON.stringify(was), `undone, the money is back (${JSON.stringify(await st())})`);
  await tap(x + 38, row); await press('[data-act="build"]');
  await press('[data-tool="demolish"]'); await tap(x + 10, row); expect((await st()).n === 1, 'one demolished'); await press('[data-act="undo"]');
  const back = await page.evaluate(a => ({ n: game.world.stations.list.size, same: game.world.stations.list.has(a) }), ids.a); expect(back.n === 2 && back.same, 'and back with undo');
  await press('[data-tool="demolish"]');

  // via points: on the bridge in the world, on the line in the map view
  const other = await page.evaluate(a => [...game.world.stations.list.keys()].find(k => k !== a), ids.a), orders = () => page.evaluate(t => game.world.trains.list.get(t).orders, ids.t);
  await page.evaluate(({ t, a, other }) => { game.world.orders.set(game.world.trains.list.get(t), [{ id: a }, { id: other }]); game.trains.open('orders', t); }, { ...ids, other });
  await press('#trains [data-act="via"]'); await page.touchscreen.tap(...await page.evaluate(v => viaSpot(v), ids.deck)); await frames(page);
  let o = await orders(); expect(o[2]?.via?.join() === ids.deck.join(), `a via point on the bridge (${JSON.stringify([o, ids.deck])})`);
  await settle(page); await shot('-via');
  await page.evaluate(() => { const c = game.view.cam; c.step(99); }); await settle(page); await page.evaluate(() => look(game.view.cam.zoom)); await settle(page);
  await press('#trains [data-act="via"]'); await page.touchscreen.tap(...await page.evaluate(v => viaSpot(v), [x + 31, row, 0])); await frames(page); o = await orders();
  expect(o[3]?.via && o[3].via[1] === row && Math.abs(o[3].via[0] - x - 31) <= 2 && await page.evaluate(() => game.view.cam.isMap), `one on the map view (${JSON.stringify(o)})`);
  await settle(page); await shot('-map');
}
