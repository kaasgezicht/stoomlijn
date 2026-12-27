// The wood workshop at work (H3, PLAN §43). Main picture: a strip of the yard filling up as a train is unloaded, with the two sawyers
// at the pit and the day's boards. Then the pit close up (-pit), a workshop turned the other way (-turned), and on a phone by
// touch the panel of a workshop without logs (-empty).
export const wander = true;
export const query = '?seed=f6&map=1024&speed=0';
export const device = { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= game.world.map.corner(Math.floor(x), Math.floor(y)) * 8 + 14; c.clamp(); c.moved = true; }, [x, y, zoom]);

export async function run(page, { shot, expect }) {
  const shops = await page.evaluate(async () => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js'), w = game.world, out = []; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900 }); w.passengers.carried = 200;
    for (const s of w.map.sites.industries.filter(i => i.type === 'workshop')) {
      for (let y = s.y - 3; y < s.y + s.h + 9; y++) for (let x = s.x - 3; x < s.x + s.w + 9; x++) w.map.setFlags(x, y, w.map.flagsAt(x, y) & ~0x3300);
      const [x0, y0, x1, y1] = s.track, axis = x0 === x1 ? 1 : 0, n = Math.abs(axis ? y1 - y0 : x1 - x0) + 1, sx = axis ? x0 : Math.min(x0, x1) - 8, sy = axis ? Math.min(y0, y1) - 8 : y0;
      const p = planPieces(w.track, { ...headOnGround(w.map, x0, y0, axis ? 2 : 0), ...(axis ? { y: sy, side: 3 } : { x: sx }) }, [[`${n + 10}S`]]), b = w.builder.build(p.pieces, p.spans), d = w.stations.addDepot(sx, sy), st = w.stations.add(x0, y0, 0, 'wood');
      out.push({ ind: s.id, rot: s.rot, x: s.x + s.w / 2, y: s.y + s.h / 2, tx: (x0 + x1 + 1) / 2, ty: (y0 + y1 + 1) / 2, d: d.id, s: st.id, why: `${b.status} ${d.why} ${st.why}` });
    }
    return out;
  });
  const a = shops.find(m => m.s && m.d && !m.rot) || shops.find(m => m.s && m.d); expect(a, `a station at a workshop (${JSON.stringify(shops)})`);
  await page.addStyleTag({ content: '#note { display: none !important; }' });
  await page.evaluate(([d]) => { const w = game.world, t = w.trains.buy(d, 'tank', ['timber', 'timber', 'timber']); w.gantry.loads.set(t.id, t.wagons.map(() => ({ t: 20, from: 0, tick: w.tick }))); for (let k = 0; k < 9000 && !t.load; k++) w.step(); }, [a.d]);
  await look(page, a.x, a.y, 0); await settle(page);
  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'strip'; c.width = 1200; c.height = 800; c.style.cssText = 'position:fixed;inset:0;z-index:99;display:none'; document.body.append(c); });
  const got = [];
  for (let k = 0; k < 4; k++) {
    got.push(await page.evaluate(([i, want]) => { const w = game.world, q = w.industries.get(i), t = [...w.trains.list.values()][0], t0 = w.tick; while (w.industries.wood < want && w.tick < t0 + 3000) w.step(); while (w.tick % 50 < 15 || w.tick % 50 > 40) w.step(); game.view.cam.moved = true; w.money.popups.length = 0; return [w.industries.wood, w.industries.bundles(q), w.gantry.onBoard(t)]; }, [a.ind, [10, 20, 40, 60][k]]));
    await settle(page);
    await page.evaluate(k => { const g = document.querySelector('canvas:not(#strip)'), f = g.width / innerWidth, x = document.getElementById('strip').getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(g, (innerWidth / 2 - 300) * f, (innerHeight / 2 - 215) * f, 600 * f, 400 * f, (k % 2) * 600, Math.floor(k / 2) * 400, 599, 399); }, k);
  }
  expect(got.every(([, n], k) => k === 0 || n >= got[k - 1][1]) && got[3][1] > got[0][1] && got[3][2] === 0, `the yard fills as the train empties (${JSON.stringify(got)})`);
  await page.evaluate(() => { document.getElementById('strip').style.display = 'block'; }); await shot(); await page.evaluate(() => document.getElementById('strip').remove());

  // close up, without the panels: sawing, smoke from the chimney
  const saw = i => page.evaluate(i => { const w = game.world; w.trains.list.clear(); const q = w.industries.get(i); q.level = 2; q.stock = 110; while (w.tick % 300 !== 299) w.step(); q.stock = 110; for (let k = 0; k < 224; k++) w.step(); game.view.cam.moved = true; return w.industries.busy(q); }, i);
  await page.setViewportSize({ width: 420, height: 300 }); const bare = await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' });
  for (const [m, name] of [[a, '-pit'], [shops.find(m => m.rot !== a.rot), '-turned']]) if (m) { await look(page, m.x, m.y, 0); expect(await saw(m.ind) === 2, 'well stocked'); await settle(page); await page.waitForTimeout(900); await shot(name); }

  await bare.evaluate(e => e.remove()); await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(i => { const w = game.world; w.industries.get(i).stock = 0; for (let k = 0; k < 101; k++) w.step(); }, a.ind);
  await look(page, a.tx, a.ty, 1); await settle(page); await page.touchscreen.tap(195, 404); await page.waitForTimeout(300);
  const t = await page.evaluate(() => document.querySelector('#trains .panel').innerText); expect(/the workshop stands still/.test(t) && /village/.test(t), `the panel says why (${t})`); await shot('-empty');
}
