// Room for the map on a phone (S7, PLAN §118.10), by touch. On its side: with a tool in use the others fold away, its own buttons stand beside it; every
// tool on two sizes of phone leaves enough of the map, and a tap on it, or Cancel, brings the others back; what the guided start points at stays. Upright: what
// is tapped (track, a station, a train) is seen below its panel, which stops short of the tools; dragging the map stops its slide. Pictures: (route on its side), -junctions (a small one), -track, -station, -train.
import { setUp } from './lesson.js';
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12&weather=fair';
export const device = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000); const wait = n => page.waitForTimeout(n), settle = () => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 });
  const why = await setUp(page); expect(!why, why); await page.evaluate(() => { game.world.lesson.stop(); }); await wait(400); await settle();
  const free = () => page.evaluate(() => { const top = Math.min(...[...document.querySelectorAll('#build > *')].filter(e => e.offsetHeight).map(e => e.getBoundingClientRect().top)), right = Math.max(...[...document.querySelectorAll('#build button')].filter(e => e.offsetHeight).map(e => e.getBoundingClientRect().right)); return { map: Math.round(top - document.getElementById('hud').getBoundingClientRect().bottom), beside: right <= document.getElementById('zoom').getBoundingClientRect().left, tools: [...document.querySelectorAll('#build [data-tool]')].filter(e => e.offsetHeight).length }; });
  for (const [width, height, least] of [[844, 390, 160], [667, 375, 140]]) {
    await page.setViewportSize({ width, height }); await wait(300); const all = (await free()).tools, tools = await page.$$eval('#build [data-tool]:not([hidden])', l => l.map(e => e.dataset.tool)); expect(all === tools.length && all > 10, `all tools (${all})`); let lowest = 999;
    for (const t of tools) {
      await page.tap(`#build [data-tool="${t}"]`); await wait(120); const f = await free(); lowest = Math.min(lowest, f.map); expect(f.map >= least && f.beside && f.tools === 1, `${width}: ${t} leaves ${f.map} px of the map (${JSON.stringify(f)})`);
      if (width === 844 ? t === 'route' : t === 'template') { await settle(); await shot(width === 844 ? '' : '-junctions'); }
      await page.tap(t === 'draw' ? '#build [data-act="cancel"]' : `#build [data-tool="${t}"]`); await wait(80); expect((await free()).tools === all, `${t} put away: all tools are back`);
    }
    console.log(`phoneroom: ${width} x ${height}: at least ${lowest} px of the map`);
  }
  await page.tap('#build [data-tool="route"]'); await page.evaluate(() => { document.body.dataset.guide = 'station'; }); expect((await free()).tools > 10, 'with the guided start pointing at another tool all are there'); await page.evaluate(() => { document.body.dataset.guide = ''; }); await page.tap('#build [data-tool="route"]');
  // upright
  await page.setViewportSize({ width: 390, height: 780 }); await wait(300);
  const spot = k => page.evaluate(k => { const w = game.world, s = [...w.stations.list.values()], t = S[0].path.at(-1), [x, y] = k === 'track' ? [Math.round((s[0].x + s[1].x) / 2), s[0].y] : k === 'station' ? (q => [q.x + 2, q.y])(s.find(q => ![0, 1, 2, 3].some(i => w.trains.occupied(q.x + i, q.y)))) : [t.x, t.y]; window.P = [x, y]; return [x, y]; }, k);
  const at = () => page.evaluate(() => { const c = game.view.cam, [x, y] = P, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = game.world.map.corner(x, y) * 8, r = document.getElementById('game').getBoundingClientRect(); return [r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, r.top + (c.H / 2 + ((X + Y) / 2 - Z - c.y) * c.vis) * r.height / c.H]; });
  const bring = up => page.evaluate(up => { const c = game.view.cam; c.lookAtTile(P[0], P[1], 1); c.y -= game.world.map.corner(...P) * 8 - up; c.clamp(); c.moved = true; }, up);
  for (const k of ['track', 'station', 'train']) {
    await page.evaluate(() => game.trains.open(null)); await spot(k); await bring(60); await settle(); const p = await at(); await page.touchscreen.tap(...p); await wait(700); await settle(); const q = await at();
    const b = await page.evaluate(() => { const r = document.querySelector('#trains .panel').getBoundingClientRect(); return { mode: game.trains.state.mode, bottom: r.bottom, low: document.getElementById('build').getBoundingClientRect().top }; });
    expect(b.mode === k, `${k}: its panel (${b.mode})`); expect(q[1] > b.bottom && q[1] < b.low && (k === 'station' || Math.abs(q[0] - p[0]) < 3), `${k}: seen between the panel and the tools (from ${p.map(Math.round)} to ${q.map(Math.round)}, free from ${Math.round(b.bottom)} to ${Math.round(b.low)})`); await shot(`-${k}`);
    const again = await at(); await page.evaluate(() => game.trains.open(null)); await wait(200); expect(Math.abs((await at())[1] - again[1]) < 2, 'closed: the map stays where it is');
  }
  // followed: it runs in the free part
  await page.evaluate(() => { const t = S[0]; game.trains.open('train', t.id); game.trains.follow(t.id); }); await wait(1200); await spot('train'); const f = await at(), low = await page.evaluate(() => document.querySelector('#trains .panel').getBoundingClientRect().bottom); expect(f[1] > low, `followed: below the panel (${Math.round(f[1])}, ${Math.round(low)})`);
}
