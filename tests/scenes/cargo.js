// Goods wagons and their stations (H1, PLAN §41). Main picture: every load stage side by side: timber wagons (empty, one bundle
// to four), coal hoppers and iron hoppers (empty, a quarter, half, three quarters, heaped). Then a sawmill in its woods on a phone, its
// panel opened by a tap (-woods), and after the woods are felled and nobody came for a long time (-felled).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0';
export const device = { viewport: { width: 900, height: 640 }, deviceScaleFactor: 2, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= game.world.map.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; }, [x, y, zoom]);

export async function run(page, { shot, expect }) {
  const row = await page.evaluate(async () => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js'), w = game.world, m = w.map, W = 26, H = 12; let best = null;
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900 }); w.passengers.carried = 200; w.industries.wood = 200;
    for (let y = 30; y < m.h - 40; y += 3) for (let x = 30; x < m.w - 50; x += 3) {
      let lo = 99, hi = 0, ok = true; for (let j = 0; j < H && ok; j++) for (let i = 0; i < W; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo };
    }
    for (let j = -4; j < H + 8; j++) for (let i = -4; i < W + 8; i++) m.setFlags(best.x + i, best.y + j, m.flagsAt(best.x + i, best.y + j) & ~0x3300);
    const all = [['longTimber', 'wood', 5], ['bigHopper', 'coal', 5], ['bigHopper', 'iron', 5]].map(([wagon, k, n], r) => {
      const y = best.y + 3 + r * 3, p = planPieces(w.track, headOnGround(m, best.x + 1, y, 0), [['24S']]), b = w.builder.build(p.pieces, p.spans), d = w.stations.addDepot(best.x + 1, y), tr = d.id && w.trains.buy(d.id, 'tank', Array(n).fill(wagon)); if (!tr?.id) return `${b.status} ${d.why} ${tr?.why}`;
      return [tr, k, n];
    });
    for (let i = 0; i < 4000 && all.some(q => q[0].path?.at(-1).x < best.x + 17); i++) { w.step(); for (const [tr] of all) if (tr.path.at(-1).x >= best.x + 17) { tr.hold = true; tr.v = 0; } }
    for (const [tr, k, n] of all) w.gantry.loads.set(tr.id, Array.from({ length: n }, (_, i) => ({ t: 40 * i / (n - 1), from: 0, tick: 0, k: i ? k : '' })));
    return { ...best, all: all.map(q => (Array.isArray(q) ? w.gantry.onBoard(q[0]) : q)) };
  });
  expect(row.all.join() === '100,100,100', `three trains with every stage (${JSON.stringify(row)})`);
  await page.addStyleTag({ content: '#note { display: none !important; }' }); await look(page, row.x + 12, row.y + 7, 0); await settle(page); await shot();

  await page.setViewportSize({ width: 390, height: 780 });
  const mill = await page.evaluate(async () => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js'), w = game.world, s = w.map.sites.industries.find(i => i.type === 'sawmill'), [x0, y0, x1, y1] = s.track, axis = x0 === x1 ? 1 : 0, hd = headOnGround(w.map, x0, y0, axis ? 2 : 0);
    const p = planPieces(w.track, hd, [[`${Math.max(x1 - x0, y1 - y0) + 1}S`]]), b = w.builder.build(p.pieces, p.spans), st = w.stations.add(x0, y0, 0, 'wood'); return { id: st.id, why: `${b.status} ${st.why}`, x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, ind: s.id, box: [s.x, s.y, s.w, s.h] };
  });
  expect(mill.id, `a station at the sawmill (${JSON.stringify(mill)})`); await look(page, mill.x, mill.y, 1); await settle(page);
  await page.touchscreen.tap(195, 390); await page.waitForTimeout(300); const text = () => page.evaluate(() => document.querySelector('#trains .panel').innerText);
  let t = await text(); expect(/Cuts [\d.]+ t a day/.test(t) && /[\d,]+ trees within 12 tiles/.test(t), `the tap opens its panel (${t})`); await shot('-woods');
  const f0 = await page.evaluate(i => game.world.industries.rate(game.world.industries.get(i)), mill.ind);
  await page.evaluate(([x, y, w, h]) => { const m = game.world.map; for (let j = y - 12; j < y + h + 12; j++) for (let i = x - 12; i < x + w + 12; i++) m.setFlags(i, j, m.flagsAt(i, j) & ~0x300); for (let k = 0; k < 34 * 300; k++) game.world.step(); }, mill.box);
  await settle(page); await page.waitForTimeout(400); t = await text(); const f1 = await page.evaluate(i => game.world.industries.rate(game.world.industries.get(i)), mill.ind);
  expect(f1 < f0 / 2 && /hardly any woods left/.test(t) && /No train has collected here for 3\d days/.test(t), `felled and forgotten (${f0} → ${f1}; ${t})`);
  expect(await page.evaluate(() => { const p = document.querySelector('#trains .panel').getBoundingClientRect(); return p.left >= 0 && p.right <= innerWidth && p.bottom <= innerHeight; }), 'the panel fits'); await shot('-felled');
}
