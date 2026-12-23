// Rails seen through trees and buildings while building (R4, PLAN §82.3), by touch on a phone: a line through a wood and one
// behind the houses of a village. Pictures: with the Track tool in hand at 1x, 2x and 4x (default: 2x; -1x, -4x, -half, -quarter),
// the tool put away (-away), the switch (-setting) and it off (-off), a town (-town, -town4), by night (-night), and with the
// improved lighting (-sun, -sunnight).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.view.last.waiting; }, null, { timeout: 30000 }); await page.waitForTimeout(250); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { setUnlimited } = await import('./sim/testing.js'), { planPieces, headOnGround } = await import('./sim/build/pieces.js');
    const w = game.world, m = w.map; setUnlimited(w, true); game.settings.unlimited = true; game.view.anyGL = true; game.view.when = 0; game.view.clock = () => 0; game.view.waterClock = () => 0;
    const plan = (x, y, n) => { const p = planPieces(w.track, headOnGround(m, x, y, 0), Array(n).fill(['1S'])); return p.error || w.builder.check(p.pieces, p.spans).status === 'red' ? null : p; };
    const trees = (x, y) => (m.flagsAt(x, y) & 0x300 ? 1 : 0), house = (x, y) => (m.flagsAt(x, y) & 0x8000 ? 1 : 0);
    const best = (f, x0, y0, x1, y1, n) => { const all = []; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { let s = 0; for (let i = 0; i < n; i++) s += f(x + i + 1, y + 1) * 3 + f(x + i + 1, y + 2) - 2 * (m.corner(x + i, y) !== m.corner(x, y)) - 2 * (m.corner(x + i, y + 1) !== m.corner(x, y)); all.push([s, x, y]); } for (const [s, x, y] of all.sort((a, b) => b[0] - a[0]).slice(0, 400)) { const p = s && plan(x, y, n); if (p) { w.builder.build(p.pieces, p.spans); return { x: x + (n >> 1), y, s }; } } return null; };
    for (const v of m.sites.villages) for (let l = 1; l <= 3; l++) w.villages.grow(v, l);
    const wood = best(trees, 120, 120, 300, 300, 22); let town = null; for (const v of [...m.sites.villages].sort((a, b) => b.w * b.h - a.w * a.h)) { town = best(house, v.x - 8, v.y - 4, v.x + v.w - 5, v.y + v.h, 14); if (town?.s > 4) break; }
    const cam = game.view.cam; window.look = ({ x, y }, z) => { cam.lookAtTile(x, y, z); cam.y -= m.corner(x, y) * 8; cam.clamp(); cam.moved = true; };
    window.pixels = () => { const f = game.view.shown.out.frame; let n = 0; for (const c of f.FB) if ((c & 0xffffff) === 0xc8f2ff) n++; return n; };
    return { wood, town };
  });
  expect(at.wood?.s > 20 && at.town?.s > 4, `a line in a wood and one behind houses (${JSON.stringify(at)})`);
  const see = async (where, z) => { await page.evaluate(([p, z]) => look(p, z), [where, z]); await settle(page); }, n = () => page.evaluate(() => pixels());
  await see(at.wood, 0); expect(await n() === 0, 'no lines without a tool'); await shot('-away');
  await page.tap('[data-tool="pieces"]'); await settle(page); expect(await n() > 300, `lines with the Track tool (${await n()})`); await shot();
  for (const [z, name] of [[1, '-1x'], [-1, '-4x'], [2, '-half'], [3, '-quarter']]) { await see(at.wood, z); expect(await n() > 20, `${name}: ${await n()}`); await shot(name); }
  await page.tap('[data-tool="terraform"]'); await see(at.wood, 0); expect(await n() === 0, 'not with the Land tool'); await page.tap('[data-tool="signals"]'); await settle(page); expect(await n() > 300, 'with Signals');
  // the switch, by touch
  await page.evaluate(() => game.menu.open('pause')); await page.tap('[data-act="settings"]'); await page.locator('[data-set="railLines"]').scrollIntoViewIfNeeded(); expect(await page.isChecked('[data-set="railLines"]'), 'on from the start'); await shot('-setting');
  await page.tap('[data-set="railLines"]'); await page.evaluate(() => game.menu.close()); await settle(page); expect(await n() === 0 && await page.evaluate(() => JSON.parse(localStorage.getItem('stoomlijn.settings')).railLines) === false, 'switched off, and kept'); await shot('-off');
  await page.tap('[data-tool="pieces"]'); await page.evaluate(() => { game.settings.railLines = true; }); await see(at.town, 0); expect(await n() > 50, `behind houses (${await n()})`); await shot('-town'); await see(at.town, -1); await shot('-town4');
  await page.evaluate(() => { game.hour = 22; }); await see(at.wood, 0); expect(await n() > 300, 'by night as clear'); await shot('-night'); await see(at.town, 0); await shot('-townnight');
  await page.evaluate(() => { game.settings.sunlight = true; }); await settle(page); expect(await page.evaluate(() => game.view.sunny), 'the improved lighting'); await see(at.wood, 0); await shot('-sunnight'); await page.evaluate(() => { game.hour = 15; }); await settle(page); await shot('-sun'); await page.evaluate(() => { game.settings.sunlight = false; game.hour = 12; }); await settle(page);
  // what a frame costs, without and with lines, taking turns
  const cost = await page.evaluate(async where => {
    const v = game.view, out = {}, mid = a => +a.sort((p, q) => p - q)[a.length >> 1].toFixed(2);
    for (const z of [1, 0, -1, 2, 3]) { look(where, z); await new Promise(r => setTimeout(r, 900)); const t = [[], []]; for (let i = 0; i < 160; i++) { const on = i & 1; v.setLines(!!on); v.draw(); v.dirty = false; v.cam.moved = true; v.cam.x += i % 4 < 2 ? 4 : -4; const a = performance.now(); v.draw(); t[on].push(performance.now() - a); } const own = []; v.setLines(true); v.draw(); for (let i = 0; i < 200; i++) { const L = v.lines, f = v.shown.out.frame, r = v.cam.frameRect(), S = r.scale > 1 ? r.scale : 1 / (1 << r.level), u = r.scale > 1 ? 1 : 1 << r.level, m = r.scale > 1 ? r.scale : 1, a = performance.now(); L.find(f, S, r.ox * m, r.oy * m, v.chunks.visible(r.ox * u, r.oy * u, (r.ox + r.fw) * u, (r.oy + r.fh) * u)); L.paint(f); own.push(performance.now() - a); } out[z] = [...t.map(mid), +(own.reduce((a, b) => a + b) / 200).toFixed(3)]; }
    return out;
  }, at.wood); console.log(`a frame, ms, without and with lines, and the lines alone, by zoom: ${JSON.stringify(cost)}`);
}
