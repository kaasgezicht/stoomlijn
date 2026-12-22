// The factory station (I3, PLAN §46). Main picture: a strip of unloading: a wagon's doors open over the pit, coal and iron run out, the
// conveyor carries them to their piles, the piles grow, the furnace works. The same train emptied in view and out of view: the
// same tonnes at the same moment. On a phone, by touch: the station's panel saying what both kinds bring (-panel).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= game.world.map.corner(Math.floor(x), Math.floor(y)) * 8 + 20; c.clamp(); c.moved = true; }, [x, y, zoom]);

export async function run(page, { shot, expect }) {
  const a = await page.evaluate(async () => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js'), w = game.world, out = []; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900, coal: 300 }); w.industries.wood = 200;
    for (const s of w.map.sites.industries.filter(i => i.type === 'factory')) {
      for (let y = s.y - 4; y < s.y + s.h + 12; y++) for (let x = s.x - 4; x < s.x + s.w + 14; x++) w.map.setFlags(x, y, w.map.flagsAt(x, y) & ~0x3300);
      const [x0, y0, x1, y1] = s.track, axis = x0 === x1 ? 1 : 0, n = Math.abs(axis ? y1 - y0 : x1 - x0) + 1;
      for (const back of [14, 12]) { const sx = axis ? x0 : Math.min(x0, x1) - back, sy = axis ? Math.min(y0, y1) - back : y0;
        const p = planPieces(w.track, { ...headOnGround(w.map, x0, y0, axis ? 2 : 0), ...(axis ? { y: sy, side: 3 } : { x: sx }) }, [[`${n + back + 10}S`]]), b = !p.error && w.builder.build(p.pieces, p.spans); if (!b || b.status === 'red') { out.push(p.error || b.status); continue; }
        const d = w.stations.addDepot(sx, sy), st = w.stations.add(x0, y0, 0, 'bulk'), t = w.trains.buy(d.id, 'tank', Array(3).fill('hopper')); w.gantry.loads.set(t.id, ['coal', 'iron', 'coal'].map(k => ({ t: 20, from: 99, tick: 0, k })));
        for (let i = 0; i < 9000 && !t.load; i++) w.step();   return { ind: s.id, axis, x: s.x + s.w / 2, y: s.y + s.h / 2, tx: (x0 + x1 + 1) / 2, ty: (y0 + y1 + 1) / 2, s: st.id, t: t.id, held: t.load, why: `${d.why} ${st.why} ${t.why}` }; }
    }
    return { why: String(out) };
  });
  expect(a.held === a.s && a.s, `a train held at a factory (${JSON.stringify(a)})`); await page.addStyleTag({ content: '#note { display: none !important; }' });
  const save = await page.evaluate(() => JSON.stringify(game.world.toSave()));
  await look(page, a.tx + (a.axis ? 0 : 0.5), a.ty - 0.5, 0); await settle(page);
  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'strip'; c.width = 1200; c.height = 1200; c.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:800px;z-index:99;display:none;background:#111'; document.body.append(c); });
  const got = [];
  for (let k = 0; k < 6; k++) {
    got.push(await page.evaluate(([id, s, k]) => {
      const w = game.world, t = w.trains.list.get(id), m = w.bulk.machines.get(s), l = () => w.gantry.loadsOf(t)[m.wi]?.t || 0, t0 = w.tick;
      const on = () => w.gantry.onBoard(t);
      const there = [() => m.ph === 'lower' && m.z > 0.4, () => m.ph === 'pour' && l() < 14, () => m.ph === 'pour' && w.gantry.loadsOf(t)[m.wi].k === 'iron' && l() < 12, () => on() < 21 && m.ph === 'pour', () => on() < 8, () => !t.load][k];
      do w.step(); while (!there() && w.tick < t0 + 6000); game.view.cam.moved = true; return { ph: m.ph, load: t.load, pull: t.pull, on: Math.round(w.gantry.onBoard(t)), after: w.tick - t0 };
    }, [a.t, a.s, k])); await settle(page);
    await page.evaluate(k => { const g = document.querySelector('canvas:not(#strip)'), f = g.width / innerWidth, x = document.getElementById('strip').getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(g, (innerWidth / 2 - 300) * f, (innerHeight / 2 - 200) * f, 600 * f, 400 * f, (k % 2) * 600, Math.floor(k / 2) * 400, 599, 399); }, k);
  }
  expect(got.every(p => p.after < 6000) && got[5].on === 0, `one after another, then empty (${JSON.stringify(got)})`);
  await page.setViewportSize({ width: 800, height: 800 }); await page.evaluate(() => { document.getElementById('strip').style.display = 'block'; }); await shot(); await page.evaluate(() => document.getElementById('strip').remove()); await page.setViewportSize({ width: 1200, height: 800 });

  const load = async seen => {
    await page.evaluate(s => game.session.start(game.world.constructor.fromSave(JSON.parse(s))), save); await look(page, ...(seen ? [a.tx, a.ty] : [500, 20]), 0); await frames(page);
    for (let k = 0; k < 40; k++) { await page.evaluate(() => { for (let i = 0; i < 30; i++) game.world.step(); game.view.cam.moved = true; }); await frames(page); }
    return page.evaluate(id => { const w = game.world; return `${w.gantry.onBoard(w.trains.list.get(id)).toFixed(1)} t at ${w.tick}, ${w.hash()}`; }, a.t);
  };
  const seen = await load(true), hid = await load(false); expect(seen === hid && /^0.0/.test(seen), `on and off the screen (${seen}; ${hid})`);

  await page.evaluate(s => game.session.start(game.world.constructor.fromSave(JSON.parse(s))), save); await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => { for (let i = 0; i < 150; i++) game.world.step(); });
  await look(page, a.tx, a.ty, 1); await settle(page); await page.evaluate(id => game.trains.open('station', id), a.s); await page.waitForTimeout(300);
  await page.touchscreen.tap(...await page.evaluate(() => { const r = [...document.querySelectorAll('#trains .panel button')].find(b => b.textContent.trim() === '×').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })); await page.waitForTimeout(200);
  expect(await page.evaluate(() => !document.querySelector('#trains .panel')?.offsetParent), 'a touch closes the panel'); await page.evaluate(id => game.trains.open('station', id), a.s); await page.waitForTimeout(300);
  const text = await page.evaluate(() => document.querySelector('#trains .panel').innerText); await shot('-panel'); expect(/pays 20% more/.test(text) && /Unloading Train/.test(text), `the panel (${text})`);
}
