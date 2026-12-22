// Orders scene (PLAN §26.5.7) on a phone: in a train's Route a via point is tapped onto the far track of
// a passing loop, a stop gets a platform of its own, a station is passed without stopping, and a train
// with more wagons than a platform holds is warned about; the train then runs that way. Pictures: the
// panel and the round (-panel), the wagon editor's warning (-short).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await page.waitForTimeout(300); await frames(page); };

export async function run(page, { shot, expect }) {
  const ids = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 100; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 24 && ok; j++) for (let i = 0; i < 52; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    if (!best) return { why: 'no flat place' };
    const { x, y, hi } = best, z = hi * 4;
    for (let j = 0; j <= 24; j++) for (let i = 0; i <= 52; i++) m.setCorner(x + i, y + j, hi);
    for (let j = 0; j < 24; j++) for (let i = 0; i < 52; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000, coal: 1000 });
    layPath(w.track, { x: x + 1, y: y + 8, side: 2, h: 0, z }, '50S'); layPath(w.track, { x: x + 14, y: y + 8, side: 2, h: 0, z }, 'R 7S L 6S L 7S R'); layPath(w.track, { x: x + 34, y: y + 8, side: 2, h: 0, z }, 'R S L 10S');
    const ys = [...w.graph.pieceEdge.keys()].map(k => [Math.floor(k / 12) % m.w, Math.floor(k / 12 / m.w)]), y2 = ys.find(([a, b]) => a === x + 42 && b > y + 8)[1], y3 = ys.find(([a, b]) => a === x + 21 && b > y + 8)[1];
    const d = w.stations.addDepot(x + 1, y + 8), a = w.stations.add(x + 5, y + 8, 4), h = w.stations.add(x + 29, y + 8, 2, 'halt', true), b = w.stations.add(x + 40, y + 8, 4), b2 = w.stations.add(x + 40, y2, 4), t = w.trains.buy(d.id, 'tank', ['coach', 'coach', 'coach']);
    const cam = game.view.cam; cam.lookAtTile(x + 28, y + 8, 1); cam.y -= hi * 8; cam.clamp(); cam.moved = true;
    window.pieceSpot = async (i, j) => { const { viaMid } = await import('./ui/orders.js'), { toScreen } = await import('./render/ghost.js'), c = game.view.cam; return toScreen(c, ...viaMid(w, [i, j, 0])).map(v => v * innerWidth / c.W); };
    window.stationSpot = async id => { const { stationMid } = await import('./ui/orders.js'), { toScreen } = await import('./render/ghost.js'), c = game.view.cam; return toScreen(c, ...stationMid(w, w.stations.list.get(id))).map(v => v * innerWidth / c.W); };
    return { why: d.why || a.why || h.why || b.why || b2.why || t.why, joined: b.id === b2.id, d: d.id, a: a.id, h: h.id, b: b.id, t: t.id, x, y: y + 8, y2, y3 };
  });
  expect(!ids.why && ids.joined, `a loop, a halt, a station with two platforms (${JSON.stringify(ids)})`);
  await settle(page);
  const tapStation = async id => { await page.touchscreen.tap(...await page.evaluate(id => stationSpot(id), id)); await frames(page); }, list = () => page.evaluate(t => game.world.trains.list.get(t).orders, ids.t);
  await page.evaluate(id => game.trains.open('train', id), ids.t); await page.tap('#trains [data-act="orders"]');
  await tapStation(ids.a);
  await page.tap('#trains [data-act="via"]'); expect(/tap the track/.test(await page.textContent('#trains .panel')), 'it asks for the track');
  await page.touchscreen.tap(...await page.evaluate(i => pieceSpot(i.x + 21, i.y3), ids)); await frames(page);
  let o = await list(); expect(o.length === 2 && o[1].via?.[1] === ids.y3, `a via point on the loop's far track (${JSON.stringify(o)})`);
  await tapStation(ids.h); await tapStation(ids.b);
  const press = async (sel, n) => { for (let i = 0; i < n; i++) { await page.tap(sel); await frames(page); } };
  await press('#trains [data-mode="2"]', 4); await press('#trains [data-lane="3"]', 2); o = await list();
  expect(o[2].mode === 'pass' && o[3].lane === ids.y2, `the halt is passed, the last stop has its platform (${JSON.stringify(o)})`);
  await settle(page); const text = await page.textContent('#trains .panel');
  expect(/Via this track/.test(text) && /Drive through/.test(text) && /Platform 2/.test(text) && /More wagons than the platform holds/.test(text), `the panel says it all (${text.replace(/\s+/g, ' ')})`);
  await shot('-panel');
  const went = await page.evaluate(({ t, x, h, b }) => {
    const w = game.world, tr = w.trains.list.get(t), out = { loop: 0, halt: false, y: 0 };
    for (let i = 0; i < 6000 && !(tr.station === b && tr.calling); i++) { w.step(); const q = tr.path.at(-1); if (q.x === x + 21) out.loop = q.y; if (tr.station === h) out.halt = true; }
    out.y = tr.path.at(-1).y; out.wait = tr.wait; return out;
  }, ids);
  expect(went.loop === ids.y3 && !went.halt && went.y === ids.y2 && went.wait > 80, `over the far track, through the halt, to platform 2, and stands longer (${JSON.stringify(went)})`);
  await page.evaluate(d => game.trains.open('store', d), ids.d); for (let i = 0; i < 3; i++) await page.tap('#trains [data-add="coach"]');
  await settle(page); expect(/More wagons/.test(await page.textContent('#trains .panel')), 'the wagon editor warns'); await shot('-short');
}
