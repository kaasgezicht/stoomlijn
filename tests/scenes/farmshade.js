// A farm in the shadow of a hill (PLAN §98): its dirt tracks and rough corners are as dark as the grass beside them, at 4x (main), 2x (-2) and
// 1x (-1); light again once the hill is gone (-gone).
export const query = '?seed=7&map=256&speed=0&hour=12';
export const device = { viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted && !game.atlas.close.info().fineWanted; }, null, { timeout: 30000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000); await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  const lanes = await page.evaluate(async () => {
    await game.atlasReady; const V = game.view, m = game.world.map, F = V.farms, best = m.sites.farms.map(f => ({ f, n: F.get(f).lanes.length })).sort((a, b) => b.n - a.n)[0].f; window.A = best; window.was = m.heights.slice();
    V.when = 900; V.clock = () => 10; V.waterClock = () => 0;
    const x0 = best.x, y1 = best.y + best.h; window.hill = up => { for (let y = best.y - 2; y <= y1 + 14; y++) for (let x = x0 - 10; x <= x0 - 2; x++) if (x > 0 && y > 0 && x < m.w && y < m.h) m.setCorner(x, y, up ? Math.min(31, m.corner(x0, best.y) + 9) : was[y * m.vw + x]); };
    hill(true); window.look = z => { const c = V.cam; const P = F.get(best).lanes, p = P[P.length >> 1]; c.lookAtTile(p.tx + 0.5, p.ty + 0.5, z); c.y -= m.corner(p.tx, p.ty) * 8; c.clamp(); c.moved = true; }; look(-1); return F.get(best).lanes.length;
  });
  expect(lanes > 5, `a farm with tracks (${lanes})`); await settle(page);
  const dark = () => page.evaluate(() => { const l = game.view.farms.get(A).lanes; return l.filter(p => p.dark?.some(Boolean)).length / l.length; });
  const some = await dark(); expect(some > 0.3, `the hill's shadow lies on them (${some})`); await shot();
  await page.evaluate(() => look(0)); await settle(page); await shot('-2'); await page.evaluate(() => look(1)); await settle(page); await shot('-1');
  await page.evaluate(() => { hill(false); look(0); }); await settle(page); const none = await dark(); expect(none < some, `it is gone with the hill (${none})`); await shot('-gone');
}
