// The weather (L2a, PLAN §94): six kinds over a village with a station at 1x (weather.png); at 2x, 4x and 1/2 (-close); by night and in the morning (-night); with the improved lighting (-sunlight);
// a phone in the rain (-phone). Measures what each kind costs a frame. VIEWS=all,close: only those.
import { setup, settle } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const only = process.env.VIEWS?.split(','), KINDS = ['fair', 'dull', 'rain', 'snow', 'fog'], want = n => !only || only.includes(n);

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(40000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const why = await setup(page); await page.evaluate(() => { window.ALL = true; }); expect(why === '', `the town is there (${why})`);
  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none'; document.body.append(c); const { map } = game.view, s = [...game.world.stations.list.values()][0]; window.SPOT = [s.x + 3, s.y - 3]; game.view.when = 4.5 * 3000; let n = 10; game.view.clock = () => n; window.beat = d => { n += d; }; });
  const cell = async (x, y, w, h) => { await settle(page); await page.waitForTimeout(350); await page.evaluate(([x, y, w, h]) => { const s = document.getElementById('game'), W = w - 4, H = h - 4; document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - W) / 2, (s.height - H) / 2, W, H, x, y, W, H); }, [x, y, w, h]); };
  const sheet = async name => { const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on); await show(1); await shot(name); await show(0); };
  const go = (kind, z, hour = 12, month = kind === 'snow' ? 10.2 : 4.5) => page.evaluate(([k, z, h, m]) => { game.weather = k; game.hour = h; game.view.when = m * 3000; look(...SPOT, z); }, [kind, z, hour, month]);
  if (want('all')) { for (const [k, [kind, h, m]] of [['fair', 12], ['dull', 12], ['rain', 12], ['snow', 12, 9.6], ['fog', 7.2], ['rain', 22]].entries()) { await go(kind, 1, h, m); await cell((k % 3) * 420, (k / 3 | 0) * 400, 420, 400); } await sheet(''); }
  if (want('close')) { for (const [j, kind] of ['rain', 'snow'].entries()) for (const [i, z] of [0, -1, 2].entries()) { await go(kind, z); await cell(i * 420, j * 400, 420, 400); } await sheet('-close'); }
  if (want('fog')) { for (const [j, h] of [7.2, 22].entries()) for (const [i, z] of [0, -1, 2].entries()) { await go('fog', z, h, 7.2); await cell(i * 420, j * 400, 420, 400); } await sheet('-fog'); }
  if (want('sunlight')) {
    await page.evaluate(() => { game.settings.sunlight = true; }); await page.waitForTimeout(400);
    for (const [k, [kind, h, z]] of [['fair', 12, 1], ['dull', 12, 1], ['rain', 12, 0], ['snow', 12, 0], ['fog', 7.2, 1], ['fog', 7.2, 0]].entries()) { await go(kind, z, h); await page.waitForTimeout(500); await cell((k % 3) * 420, (k / 3 | 0) * 400, 420, 400); } await sheet('-sunlight');
    await page.evaluate(() => { game.settings.sunlight = false; }); await page.waitForTimeout(300);
  }
  if (only) return;
  // what falls, what it costs, and that switching it off brings the old picture back
  const cost = {}; for (const [name, z] of [['one', 1], ['two', 0], ['half', 2]]) for (const kind of ['off', ...KINDS]) {
    await page.evaluate(k => { game.settings.weather = k !== 'off'; }, kind); await go(kind === 'off' ? 'fair' : kind, z, kind === 'fog' ? 7.2 : 12, 4.5); await settle(page);
    cost[`${name} ${kind}`] = await page.evaluate(async () => { const v = game.view, s = game.skyfall, t = [], sky = []; const d = s.draw.bind(s); s.draw = (...a) => { const q = performance.now(); d(...a); sky.push(performance.now() - q); }; for (let i = 0; i < 24; i++) { await new Promise(r => requestAnimationFrame(r)); v.dirty = true; const q = performance.now(); v.draw(); t.push(performance.now() - q); } delete s.draw; const mid = a => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1); return [mid(t), mid(sky), s.drops]; });
    const [, , drops] = cost[`${name} ${kind}`]; expect((drops > 0) === (kind === 'rain' || kind === 'snow'), `drops only in rain and snow (${name} ${kind}: ${drops})`);
  }
  console.log('weather (ms a frame, of which over it, drops):', JSON.stringify(cost)); await page.evaluate(() => { game.settings.weather = true; });
  await page.setViewportSize({ width: 390, height: 780 }); await go('rain', 0); await settle(page); await page.waitForTimeout(400); await shot('-phone');
  await go('fog', 0, 9); await page.evaluate(() => { game.view.fog.flat = true; game.view.dirty = true; }); await page.waitForTimeout(300); await shot('-veil');
  await page.evaluate(() => game.menu.open('settings')); const box = page.locator('[data-set=weather]'); await box.scrollIntoViewIfNeeded(); await box.tap(); await page.waitForTimeout(150);
  expect(await page.evaluate(() => !game.settings.weather && game.view.weather.fog === 0), 'a tap in Settings turns the weather off'); await box.tap(); expect(await page.evaluate(() => game.settings.weather), 'and on again');
}
