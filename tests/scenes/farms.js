// The farms at work (PLAN §79): one farm through its year at 1x (-year01...), a field worked from start to end at 2x (-field1..6), every machine at
// 4x (-sow, -mow, -hay, -reap, -straw, -plough), at rest at night (-night), 50 farms in view (measured) and a phone zoomed in by a pinch (-phone).
export const query = '?seed=7&map=256&speed=0&hour=12';
export const device = { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted && !game.atlas.close.info().fineWanted; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  const set = await page.evaluate(async () => {
    await game.atlasReady; const { planFarm, tripsOf } = await import('./render/farms/plan.js'), w = game.world, m = w.map; window.PF = planFarm; game.view.farms.posing = true; game.view.clock = () => 10; game.view.waterClock = () => 0;
    const all = m.sites.farms.map(f => ({ f, p: planFarm(m, f) })).filter(q => q.p?.fields.length === 2 && q.p.stands.length === 2); window.A = all.find(q => q.f.id === window.FARM) || all[0];
    window.day = (kind, part) => { const r = tripsOf(A.p, A.p.id & 1).filter(t => t.job.kind === kind); let d = r.reduce((n, t) => n + t.t2 - t.t1, 0) * part; for (const t of r) { if (d <= t.t2 - t.t1) return t.t1 + d; d -= t.t2 - t.t1; } return r.at(-1).t2; };
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    window.at = tick => { game.view.when = tick; }; window.spot = () => { const c = game.view.farms.farms.get(A.f.id)?.crew?.find(c => c.crew.trip); return c ? [c.X / 16, c.Y / 16] : [A.f.x + 4.5, A.f.y + 4]; };
    return { n: all.length, farm: [A.f.x + 4.5, A.f.y + 4] };
  });
  expect(set.n > 0, 'farms with two fields'); const mid = set.farm;
  const show = async (tick, where, z, name) => { await page.evaluate(([t, w, z]) => { at(t); look(...w, z); }, [tick, where, z]); await settle(page); if (where === mid && z < 0) { await page.evaluate(z => look(...spot(), z), z); await settle(page); } await shot(name); };
  for (let k = 0; k < 12; k += 1) if (k % 2 === 0) await show(k * 3000 + 900, mid, 0, `-year${String(k + 1).padStart(2, '0')}`);
  for (const k of ['sow', 'mow', 'hay', 'reap', 'straw', 'plough']) await show(await page.evaluate(k => day(k, 0.45), k), mid, -1, `-${k}`);
  // one field from start to end, at 2x
  for (let k = 0; k < 6; k++) await show(await page.evaluate(q => day('reap', q), k / 5), mid, 0, `-field${k + 1}`);
  expect(await page.evaluate(() => game.view.farms.running().length) > 0, 'an engine at work can be heard');
  // home at night
  await page.evaluate(() => { game.hour = 23; }); await show(await page.evaluate(() => Math.floor(day('reap', 0.5) / 3000) * 3000 + 1875), mid, 0, '-night');
  const home = await page.evaluate(() => game.view.farms.farms.get(A.f.id).crew.every(c => !c.crew.moving)); expect(home, 'all machines stand still at night'); expect(await page.evaluate(() => game.view.farms.running().length) === 0, 'and are not heard');
  await page.evaluate(() => { game.hour = 12; }); await show(await page.evaluate(() => day('reap', 0.6)), mid, 2, '-far');
  // a phone, zoomed in by a pinch
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => { at(day('reap', 0.45)); look(...spot(), 0); }); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[170, 380], [220, 400]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[170 - i * 9, 380 - i * 9], [220 + i * 9, 400 + i * 9]]); await frames(page); } await touch('touchEnd', []); await page.waitForTimeout(400); await page.evaluate(() => look(...spot(), -1)); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone'); await page.setViewportSize(device.viewport);
  // 50 farms in one picture, all in the harvest: this map's own, taken ten times over (in place, so nothing is spared by lying outside)
  const many = await page.evaluate(async () => {
    const F = game.view.farms, m = game.world.map, own = F.inView, all = m.sites.farms.map(f => ({ f })).filter(q => PF(m, q.f)?.stands.length).map(q => q.f), fifty = [], next = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 50; i++) { const o = all[i % all.length]; F.farms.delete(o.id); const f = F.get(o); f.farm = { ...o, id: 1000 + i }; F.farms.delete(o.id); F.farms.set(1000 + i, f); fifty.push(f.farm); }
    F.inView = () => fifty; const c = game.view.cam, t0 = day('reap', 0.2), out = {};
    for (const [name, z] of [['1x', 1], ['2x', 0], ['1/2', 2]]) {
      look(A.f.x + 4.5, A.f.y + 4, z); at(t0); let n = 0; do await next(); while ((F.waiting || F.shown.length < 50) && ++n < 900);
      const S = F.S, ms = [], draw = [], view = game.view, D = view.draw; view.draw = function () { const a = performance.now(); D.call(this); draw.push(performance.now() - a); }; let busy = 0;
      for (let i = 0; i < 80; i++) { const t = t0 + 1 + i * 0.67; const a = performance.now(); F.update(t, [0, 0, 1, 1], S); F.sprites(game.atlas, c.res); ms.push(performance.now() - a); at(t); busy = Math.max(busy, F.shown.reduce((k, f) => k + f.crew.filter(q => q.crew.working).length, 0)); await next(); }
      view.draw = D; ms.sort((a, b) => a - b); draw.sort((a, b) => a - b); F.now = 29; F.update(t0 + 60, [0, 0, 1, 1], S); out[name] = { shown: F.shown.length, busy, p50: ms[40], p95: ms[75], draw: draw[draw.length >> 1], draw95: draw[Math.floor(draw.length * 0.95)], MB: F.bytes / 1048576, wait: n };
    }
    F.inView = own; F.farms.clear(); return out;
  });
  console.log('     50 farms: ' + JSON.stringify(many, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
  for (const q of Object.values(many)) expect(q.shown === 50 && q.p50 < 6, `50 farms: ${q.shown} shown, ${q.p50} ms a frame`);
}
