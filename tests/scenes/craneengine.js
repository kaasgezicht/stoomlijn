// The repair engine, how it looks (S2, PLAN §118.5), beside the tank engine: both at eight headings at 2x (main, -2x2 to -2x4), 1x (-1x), ½ and ¼ (-half, -quarter), close by at 4x
// (-4x), at night at 4x and 1x (-night, -night1x), its crane turned all the way round, reached out and let down (-turn1, -turn2, -turn1x), and as the store draws it (-store).
// It isn't sold before step S3: here data/stock.json is served with it in. Says what the crane costs to draw.
import { readFileSync } from 'node:fs';
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000);
  await page.route('**/data/stock.json*', r => { const d = JSON.parse(readFileSync(new URL('../../data/stock.json', import.meta.url), 'utf8')); d.locos.crane = { ...d.locos.tank, parts: [{ model: 'loco.crane', len: 1.7 }], wheel: 2.35, chimney: 9.8 }; return r.fulfill({ json: d }); });
  await page.reload(); await page.waitForFunction(() => window.game?.world && game.view);
  const at = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { SIDE_FOR } = await import('./sim/build/pieces.js'), w = game.world, m = w.map; w.orders.constructor.prototype.idle = () => false; w.money.cash = 9e6;      // they run without stops (`wander`, lost by loading again)
    Object.assign(w.stores.have, { iron: 9000, coal: 9000 }); m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 20; y <= 150; y++) for (let x = 20; x <= 150; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    const put = (x, y, h, k) => { layPath(w.track, { x, y, side: SIDE_FOR[h], h, z: 20 }, '5S'); const d = w.stations.addDepot(x, y), b = w.trains.buy(d.id, k, []), t = w.trains.list.get(b.id); if (!t) return { why: b.why || d.why }; for (let i = 0; i < 2000 && t.odo < 3.4; i++) w.step(); t.v = 0; t.hold = true; w.stations.depots.delete(d.id); return { id: t.id, ...t.path.at(-1) }; };
    // eight headings in two rows of four on the screen, the tank engine below its crane engine; each track ends where the engine should stand
    const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1]; window.all = [];
    for (let h = 0; h < 8; h++) for (const [i, k] of ['crane', 'tank'].entries()) { const up = h % 4 === 1, u = (h % 4 - 1.5) * 12 + (up ? i * 5 - 2.5 : 0), v = 170 + ((h >> 2) - 0.5) * 24 + (up ? 0 : i * 7 - 3.5), x = Math.round((v + u) / 2), y = Math.round((v - u) / 2), n = 2; all.push(put(x - DX[h] * n, y - DY[h] * n, h, k)); }
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.clamp(); c.moved = true; };
    const J = await import('./render/jib.js'), C = await import('./models/locos/cranetank.js'); window.J = J; window.C = C; return all;
  });
  expect(at.every(q => q.id), `sixteen engines (${JSON.stringify(at.filter(q => q.why))})`);
  await page.addStyleTag({ content: '#note, #toasts, #build, #zoom, #hud, #trains { display: none !important; }' });
  const mid = [at.reduce((s, p) => s + p.x, 0) / 16, at.reduce((s, p) => s + p.y, 0) / 16];
  const view = async (p, z) => { await page.evaluate(([x, y, k]) => look(x, y, k), [...p, z]); await settle(page); await page.waitForTimeout(z < 0 ? 1200 : 100); await settle(page); };
  /** At 2x and 4x four of them fit at a time: quarter q of the eight pairs. */
  const quarter = q => { const l = [0, 1, 2, 3].map(i => at[(q >> 1) * 8 + (q % 2) * 4 + i]); return [l.reduce((s, p) => s + p.x, 0) / 4, l.reduce((s, p) => s + p.y, 0) / 4]; };
  for (const q of [0, 1, 2, 3]) { await view(quarter(q), 0); const n = await page.evaluate(() => [game.view.shown.m, game.view.extra.filter(s => s.live).length]); expect(n[0] === 2 && n[1] >= 2, `at 2x its crane is drawn live (${n})`); await shot(q ? `-2x${q + 1}` : ''); }
  await view(mid, 1); await shot('-1x'); await view(mid, 2); await shot('-half'); await view(mid, 3); await shot('-quarter');
  // close by: side on (heading 7) with the tank engine beside it
  const side = [(at[14].x + at[15].x) / 2 - 2, (at[14].y + at[15].y) / 2 - 2]; await view(side, -1); await shot('-4x'); await page.evaluate(() => { game.hour = 22; }); await view(side, -1); await shot('-night'); await view(mid, 1); await shot('-night1x'); await page.evaluate(() => { game.hour = 12; });
  // turned: each a sixth further, further out and down
  await page.evaluate(() => { const ids = all.map(q => q.id); J.cranes.pose = (w, t) => { const i = ids.indexOf(t.id) / 2; return { turn: i * Math.PI / 4 + 0.3, out: i / 7, down: i / 7, wound: i / 5 }; }; }); for (const q of [1, 2]) { await view(quarter(q), 0); await shot(`-turn${q}`); } await view(mid, 1); await shot('-turn1x');
  // the pose alone says how it stands: the same one gives the same picture, a small turn a little different, a large one more
  const off = await page.evaluate(async () => {
    const { Frame } = await import('./render/frame.js'), pic = turn => { const f = new Frame(520, 440); f.clear(0); J.drawJib(f, 'loco.crane', { turn, out: 1, down: 0.5, wound: 0 }, 0, 260, 264, 0, 4); return f.FB.slice(); }, diff = (a, b) => a.reduce((n, v, i) => n + (v !== b[i]), 0), a = pic(0.5);
    return [diff(a, pic(0.5)), diff(a, pic(0.51)), diff(a, pic(1.5))];
  }); expect(off[0] === 0 && off[1] > 0 && off[1] < off[2] / 2, `it turns smoothly (${off})`);
  const cost = await page.evaluate(async () => {
    const { Frame } = await import('./render/frame.js'), out = {}; for (const S of [4, 2]) { const f = new Frame(130 * S, 110 * S); let t = 0; for (let i = 0; i < 300; i++) { f.clear(0); const a = performance.now(); J.drawJib(f, 'loco.crane', { turn: i / 10, out: 1, down: 1, wound: i / 9 }, 0, 65 * S, 66 * S, 0, S); if (i >= 100) t += performance.now() - a; } out[S] = t / 200; } return out;
  }); console.log(`craneengine: the crane ${cost[4].toFixed(2)} ms at 4x, ${cost[2].toFixed(2)} at 2x`); expect(cost[4] < 4, `cheap enough (${cost[4]})`);
  // as the store draws it
  await page.evaluate(async () => { J.cranes.pose = () => C.REST; const P = await import('./ui/portrait.js'), kinds = ['crane', 'tank']; for (let i = 0; i < 80 && !kinds.every(k => P.fineParts(P.stockParts(k))); i++) await new Promise(r => setTimeout(r, 100)); const d = document.createElement('div'); d.id = 'shop'; d.style.cssText = 'position:fixed;left:40px;top:40px;padding:24px;background:#3a2416;display:flex;gap:40px;align-items:flex-end;z-index:99'; d.innerHTML = kinds.map(k => P.stockArt(k)).join(''); document.body.append(d); });
  const wide = await page.evaluate(() => [...document.querySelectorAll('#shop .art')].map(e => e.getBoundingClientRect().width)); expect(wide.length === 2 && wide.every(v => v > 40), `both in the store (${wide})`); await shot('-store');
}
