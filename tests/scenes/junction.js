// Junction scene (PLAN §27.1): two lines crossing on the level and a switch, on a touch screen. One
// train stands on the crossing, the other waits before it and its panel says for whom (-wait); the
// selected train's claimed track is drawn; a claimed switch is red and can't be tapped over, a free
// one can (-switch). The trains never touch.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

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
    w.money.cash = 1e6; w.stores.have.iron = 1000;
    layPath(w.track, { x: x + 1, y: y + 20, side: 2, h: 0, z }, '42S'); layPath(w.track, { x: x + 20, y: y + 1, side: 3, h: 2, z }, '38S');
    layPath(w.track, { x: x + 26, y: y + 20, side: 2, h: 0, z }, 'R 7S L 8S');
    const a = w.trains.buy(w.stations.addDepot(x + 1, y + 20).id, 'tank', ['coach', 'coach']), b = w.trains.buy(w.stations.addDepot(x + 20, y + 1).id, 'tank', ['coach', 'timber', 'timber']);
    const cam = game.view.cam; cam.lookAtTile(x + 21, y + 20, 1); cam.y -= hi * 8; cam.clamp(); cam.moved = true;
    a.hold = true; for (let i = 0; i < 3000 && b.path.at(-1).y < y + 22; i++) w.step();
    b.hold = true; a.hold = false; for (let i = 0; i < 1200 && !(a.behind && a.v === 0); i++) w.step();
    return { x, y: y + 20, a: a.id, b: b.id, behind: a.behind, ax: a.path.at(-1).x - x, why: a.why || b.why };
  });
  expect(!at.why && at.behind === at.b && at.ax === 19, `the train waits right before the crossing (${JSON.stringify(at)})`);
  await page.evaluate(id => game.trains.open('train', id), at.a); await settle(page);
  expect(/Waiting for train 2/.test(await page.textContent('#trains .panel')), 'and says for which train'); await shot('-wait');
  const go = await page.evaluate(({ a, b, x }) => {
    const w = game.world, A = w.trains.list.get(a); w.trains.list.get(b).hold = false;
    let i = 0; for (; i < 1500 && !(A.path.at(-1).x >= x + 21 && A.res.some(k => w.graph.nodes.size && Math.floor(k / 12) % w.map.w >= x + 26)); i++) w.step();
    return { i, head: A.path.at(-1).x - x };
  }, at);
  expect(go.head < 26, `it goes on, and has claimed the switch before it is there (${JSON.stringify(go)})`);
  await settle(page); await shot('-switch');
  const spot = () => page.evaluate(async () => { const { switchSpots } = await import('./render/trains.js'), c = game.view.cam, s = switchSpots(game.world, c)[0]; return { x: s.x * innerWidth / c.W, y: s.y * innerHeight / c.H, k: s.s.k }; });
  let s = await spot(); await page.touchscreen.tap(s.x, s.y); await frames(page);
  expect((await spot()).k === s.k, 'a claimed switch stays as it is');
  await page.evaluate(({ a, x }) => { const w = game.world, A = w.trains.list.get(a); for (let i = 0; i < 900 && A.path[0].x < x + 30; i++) w.step(); }, at); await frames(page);
  s = await spot(); await page.touchscreen.tap(s.x, s.y); await frames(page);
  expect((await spot()).k !== s.k, 'a free one is set by a tap');
}
