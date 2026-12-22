// Boarding scene (PLAN §22.6), by touch: a train of three coaches, two of them along the platform; its riders get
// off and the crowd gets on at the doors along the platform, seen on the platform, counted in the
// train panel, and it leaves when all are in. Pictures: getting off (-off), getting on (-on).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await page.waitForTimeout(600); await frames(page); };      // the panel follows a few times a second

export async function run(page, { shot, expect }) {
  const ids = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 10 && ok; j++) for (let i = 0; i < 42; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    const { x, y, hi } = best;
    for (let j = 0; j <= 10; j++) for (let i = 0; i <= 42; i++) m.setCorner(x + i, y + j, hi);
    for (let j = 0; j < 10; j++) for (let i = 0; i < 42; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6;
    layPath(w.track, { x: x + 1, y: y + 5, side: 2, h: 0, z: hi * 4 }, '40S'); layPath(w.track, { x: x + 28, y: y + 4, side: 2, h: 0, z: hi * 4 }, '12S');
    const d = w.stations.addDepot(x + 1, y + 5), a = w.stations.add(x + 11, y + 5, 4), b = w.stations.add(x + 34, y + 5, 6), t = w.trains.buy(d.id, 'tank', ['coach', 'coach', 'first']);
    const b2 = w.stations.add(x + 34, y + 4, 6); { const q = w.stations.list.get(b.id); q.side = -1; w.stations.resite(q); }  // two tracks, the building behind: the front platform in view
    w.orders.set(t, [{ id: a.id }, { id: b.id }]);
    w.passengers.waiting.set(a.id, { n: 82, acc: 0 }); w.passengers.waiting.set(b.id, { n: 82, acc: 0 });
    const cam = game.view.cam; cam.lookAtTile(x + 34, y + 5, 0); cam.y -= hi * 8; cam.clamp(); cam.moved = true;
    for (let i = 0; i < 6000 && !(t.station === b.id); i++) w.step();
    return { why: d.why || a.why || b.why || b2.why || t.why, one: b.id === b2.id, a: a.id, b: b.id, t: t.id, e: w.passengers.exchange(t.id), doors: w.passengers.boarding.get(t.id)?.doors, wait: t.wait };
  });
  expect(!ids.why && ids.one && ids.e?.off === 82 && ids.e.on === 82, `at the second station 82 get off and 82 on (${JSON.stringify(ids)})`);
  expect(ids.doors.length === 2 && ids.wait === 82, `through the two coaches that stand along the platform, in 8.2 s (${JSON.stringify(ids)})`);
  const steps = n => page.evaluate(n => { for (let i = 0; i < n; i++) game.world.step(); }, n), panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText);
  await page.tap('#trains [data-act="list"]'); await page.tap(`#trains [data-train="${ids.t}"]`);
  await steps(20); await settle(page);
  let text = await panel(); expect(/42 getting off/.test(text) && /82 getting on/.test(text) && /42 of 82 seats taken/.test(text), `the panel counts them (${text})`);
  await shot('-off');
  await steps(41); await settle(page);
  text = await panel(); expect(!/getting off/.test(text) && /42 getting on/.test(text) && /40 of 82/.test(text), `all off, half on (${text})`);
  await shot('-on');
  const left = await page.evaluate(({ t }) => { const w = game.world, tr = w.trains.list.get(t); let n = 0; while (tr.wait > 0 && n < 500) { w.step(); n++; } return { n, e: w.passengers.exchange(t), on: w.passengers.inside(t) }; }, ids);
  expect(left.n === 21 && !left.e && left.on === 82, `it leaves when all are in (${JSON.stringify(left)})`);
}
