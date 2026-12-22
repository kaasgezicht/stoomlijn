// Villages (G1, PLAN §37): one village at its 4 levels on the same footprint (main picture, and close by:
// -close), then on a touch screen the Pieces tool through its houses: the offer (-raze), what is left (-razed), undo;
// the same with the mouse. A church can't be taken down.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 560, CH = 400, NAMES = ['Hamlet', 'Village', 'Town', 'City'];

export async function run(page, { shot, expect }) {
  await page.evaluate(([CW, CH]) => {
    const m = game.world.map; game.view.clock = () => 10; game.view.waterClock = () => 0;
    window.V = m.sites.villages.find(v => v.layout === 'cross') || m.sites.villages[0];
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 2; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none'; document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), x = i % 2 * CW, y = Math.floor(i / 2) * CH;
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2 - 20, CW, CH, x, y, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(x, y, 210, 18); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, x + 5, y + 13); g.strokeStyle = '#000'; g.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);
  const sheet = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const seen = [];
  for (let l = 0; l < 4; l++) {
    const q = await page.evaluate(l => { if (l) game.world.villages.grow(V, l); look(V.cx, V.cy, 1); const h = game.world.villages.houses(V); return { n: h.length, homes: V.built, out: h.filter(o => o.x < V.x || o.y < V.y || o.x + o.w > V.x + V.w || o.y + o.h > V.y + V.h).length }; }, l);
    seen.push(q); await settle(page); await cell(l, `${NAMES[l]}: ${q.n} buildings, ${q.homes} homes`);
  }
  expect(seen.every((q, l) => !q.out && (!l || (q.n > seen[l - 1].n && q.homes > seen[l - 1].homes))), `denser and taller, not wider (${JSON.stringify(seen)})`);
  await sheet(true); await shot(); await sheet(false);
  await page.evaluate(() => look(V.cx, V.cy, 0)); await settle(page); await shot('-close');

  // the Pieces tool through a village's houses
  const spot = await page.evaluate(() => {
    const w = game.world, m = w.map;
    for (const v of m.sites.villages) {
      if (v === V) continue; w.villages.grow(v, 1);
      for (let y = v.y; y < v.y + v.h; y++) for (let x = v.x; x < v.x + v.w - 4; x++) {
        if (m.flagsAt(x, y) & 0x8001) continue;
        const z = m.tileRange(x, y)[1] * 4, r = w.builder.check([0, 1, 2, 3].map(i => ({ x: x + i, y, p: 0, za: z, zb: z })));
        if (r.status === 'amber' && r.houses.length === 2 && !r.heavy && m.tileRange(x, y)[0] * 4 === z) return { x, y, v: v.id, homes: v.built, cost: r.cost.houses };
      }
    }
    return null;
  });
  expect(spot && spot.cost >= 3000, `a way through two houses (${JSON.stringify(spot)})`);
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, m = game.world.map, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = m.corner(x, y) * 8, r = document.getElementById('game').getBoundingClientRect();
    return [r.left + (cam.W / 2 + (X - Y - cam.x) * cam.vis) * r.width / cam.W, r.top + (cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis) * r.height / cam.H];
  }, [x, y]);
  const now = () => page.evaluate(id => ({ n: game.world.villages.houses(game.world.map.sites.villages[id]).length, cash: game.world.money.cash, head: game.build.state.head, st: game.build.state.check?.status, text: document.querySelector('#build .status').innerText, off: document.querySelector('#build [data-act="build"]').disabled }), spot.v);
  const go = async (press, point) => {
    await press('[data-tool="pieces"]'); await point(...await at(spot.x, spot.y)); await frames(page);
    for (let k = 0; k < 8 && (await now()).head?.h !== 0; k++) { await press('[data-act="rotR"]'); await frames(page); }
    for (let k = 0; k < 4; k++) { await press('[data-piece="straight"]'); await frames(page); }
  };
  for (const [name, press, point] of [['touch', s => page.tap(s), (x, y) => page.touchscreen.tap(x, y)], ['mouse', s => page.click(s), (x, y) => page.mouse.click(x, y)]]) {
    await page.setViewportSize(name === 'touch' ? { width: 390, height: 780 } : { width: 1200, height: 860 });
    await page.evaluate(([x, y]) => look(x + 2, y, 0), [spot.x, spot.y]); await settle(page);
    const a = await now(); await go(press, point); await settle(page); const b = await now();
    expect(b.st === 'amber' && !b.off && /Takes down 2 houses/.test(b.text) && (name === 'touch' || /Houses £/.test(b.text)) && b.n === a.n, `${name}: the offer (${JSON.stringify(b)})`); if (name === 'touch') await shot('-raze');
    await press('[data-act="build"]'); await settle(page); const c = await now(); expect(c.n === a.n - 2 && c.cash < a.cash - 3000, `${name}: two houses gone (${JSON.stringify(c)})`); if (name === 'touch') await shot('-razed');
    await press('[data-act="undo"]'); await settle(page); const d = await now(); expect(d.n === a.n && Math.abs(d.cash - a.cash) < 1, `${name}: undo puts them back (${JSON.stringify(d)})`); await press('[data-act="cancel"]');
  }
  const keep = await page.evaluate(() => { const w = game.world, o = w.villages.houses(V).find(h => h.kind === 'church'); return w.builder.check([{ x: o.x, y: o.y, p: 0, za: o.z * 4, zb: o.z * 4 }]).reasons.map(r => r.code); });
  expect(keep.join() === 'landmark', `a church stays (${keep})`);
}
