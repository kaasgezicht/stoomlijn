// The sawmill station at work (H2, PLAN §42). Main picture: a frame strip of one crane cycle (to the pile, down, grab, up, across,
// down on the wagon, let go, up again) with the mill sawing behind it. Then the saw close up (-saw), an industry turned the other way
// (-turned) when the map has one, and on a phone by touch the panel of a mill with a full yard (-full). The same train is loaded once
// in view and once out of view: the same tonnes at the same moment.
export const wander = true;
export const query = '?seed=f1&map=1024&speed=0';
export const device = { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= game.world.map.corner(Math.floor(x), Math.floor(y)) * 8 + 14; c.clamp(); c.moved = true; }, [x, y, zoom]);

export async function run(page, { shot, expect }) {
  const mills = await page.evaluate(async () => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js'), w = game.world, out = []; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900 }); w.passengers.carried = 200;
    for (const s of w.map.sites.industries.filter(i => i.type === 'sawmill')) {
      for (let y = s.y - 3; y < s.y + s.h + 9; y++) for (let x = s.x - 3; x < s.x + s.w + 9; x++) w.map.setFlags(x, y, w.map.flagsAt(x, y) & ~0x3300);
      const [x0, y0, x1, y1] = s.track, axis = x0 === x1 ? 1 : 0, n = Math.abs(axis ? y1 - y0 : x1 - x0) + 1, sx = axis ? x0 : Math.min(x0, x1) - 8, sy = axis ? Math.min(y0, y1) - 8 : y0;
      const p = planPieces(w.track, { ...headOnGround(w.map, x0, y0, axis ? 2 : 0), ...(axis ? { y: sy, side: 3 } : { x: sx }) }, [[`${n + 10}S`]]), b = w.builder.build(p.pieces, p.spans), d = w.stations.addDepot(sx, sy), st = w.stations.add(x0, y0, 0, 'wood');
      out.push({ ind: s.id, rot: s.rot, x: s.x + s.w / 2, y: s.y + s.h / 2, tx: (x0 + x1 + 1) / 2, ty: (y0 + y1 + 1) / 2, d: d.id, s: st.id, why: `${b.status} ${d.why} ${st.why}` });
    }
    return out;
  });
  const a = mills.find(m => m.s && m.d && !m.rot); expect(a, `a station at a sawmill (${JSON.stringify(mills)})`); await page.addStyleTag({ content: '#note { display: none !important; }' });
  const save = await page.evaluate(d => { const w = game.world, t = w.trains.buy(d, 'tank', ['timber', 'timber', 'timber']); for (let i = 0; i < 9000 && !t.load; i++) w.step(); return JSON.stringify(w.toSave()); }, a.d);
  await look(page, a.x, a.y, 0); await settle(page);

  // the strip: a picture each time the crane is halfway a move or changes its grip
  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'strip'; c.width = 1200; c.height = 800; c.style.cssText = 'position:fixed;inset:0;z-index:99;display:none'; document.body.append(c); });
  const poses = [];
  for (let k = 0; k < 8; k++) {
    poses.push(await page.evaluate(k => {
      const w = game.world, c = [...w.gantry.cranes.values()][0], want = [['c', 0], ['z', 0], ['g', 1], ['z', 1], ['c', 1], ['z', 2], ['g', 0, 1], ['z', 3]][k];
      const key = () => { const m = c.moves[c.mi]; return m && m.k === want[0] && c.mt >= Math.floor(m.n * 0.6) && (want[0] !== 'g' || m.to === (k === 2 ? 1 : 0)) && (k < 3 ? true : k < 6 ? !!c.carry : true); };
      const from = c.mi, t0 = w.tick; do w.step(); while (!(key() && (k === 0 || c.mi !== from)) && w.tick < t0 + 600); game.view.cam.moved = true; const p = w.gantry.pose([...w.gantry.cranes.keys()][0]); return { ...p, t: w.tick - t0 };
    }, k)); await frames(page); await settle(page);
    await page.evaluate(k => { const g = document.querySelector('canvas:not(#strip)'), s = document.getElementById('strip'), f = g.width / innerWidth, x = s.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(g, (innerWidth / 2 - 215) * f, (innerHeight / 2 - 235) * f, 300 * f, 400 * f, (k % 4) * 300, Math.floor(k / 4) * 400, 299, 399); }, k);
  }
  expect(poses.some(p => p.carry) && poses[5].carry && !poses[7].carry && poses.every(p => p.t < 600), `one cycle (${JSON.stringify(poses)})`);
  await page.evaluate(() => { document.getElementById('strip').style.display = 'block'; }); await shot(); await page.evaluate(() => document.getElementById('strip').remove());

  // in view and out of view: the same load at the same step
  const load = async seen => {
    await page.evaluate(s => { const o = game.world.constructor.fromSave(JSON.parse(s)); game.session.start(o); }, save); await look(page, ...(seen ? [a.x, a.y] : [100, 100]), 0); await frames(page);
    for (let k = 0; k < 40; k++) { await page.evaluate(() => { for (let i = 0; i < 25; i++) game.world.step(); game.view.cam.moved = true; }); await frames(page); }
    return page.evaluate(() => { const w = game.world, t = [...w.trains.list.values()][0]; return `${w.gantry.onBoard(t)} t at ${w.tick}, ${w.hash()}`; });
  };
  const seen = await load(true), hid = await load(false); expect(seen === hid && /^60 t/.test(seen), `on and off the screen (${seen}; ${hid})`);

  // the saw cutting, sawdust and steam in the air
  const cut = m => page.evaluate(() => { const w = game.world; while (w.tick % 100 !== 38) w.step(); game.view.cam.moved = true; });
  await look(page, a.x, a.y, 0); await page.evaluate(() => game.world.trains.list.clear()); await cut(); await page.setViewportSize({ width: 420, height: 300 });
  const bare = await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' }); await settle(page); await page.waitForTimeout(900);
  const air = await page.evaluate(() => { const w = game.world; return JSON.stringify([...w.industries.list.values()].filter(i => i.type === 'sawmill').map(i => [i.stock, w.industries.sawing(i)])); }); await shot('-saw');
  const b = mills.find(m => m.rot !== a.rot); if (b) { await look(page, b.x, b.y, 0); await cut(); await settle(page); await page.waitForTimeout(900); await shot('-turned'); }

  await bare.evaluate(e => e.remove());
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(i => { const w = game.world, q = w.industries.get(i); w.trains.list.clear(); q.stock = w.industries.cap(q); while (w.tick % 100 !== 38) w.step(); w.step(); for (let k = 0; k < 100; k++) w.step(); }, a.ind);
  await look(page, a.tx, a.ty, 1); await settle(page); await page.touchscreen.tap(195, 404); await page.waitForTimeout(300);
  const t = await page.evaluate(() => document.querySelector('#trains .panel').innerText); expect(/the saws stand still/.test(t), `the panel says why (${t})`); await shot('-full');
}
