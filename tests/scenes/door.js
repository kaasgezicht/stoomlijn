// Trains that roll in and out of a depot (PLAN §122.5): eight depots, one for each way it can face, at 1x, 2x and 4x (the rows; 1/2 is checked too). A long train backing in with a wagon
// in the door (main), its engine last (-engine), one coming out engine first (-out), one coming in from the line engine first (-front). For each the picture with and
// without the train is compared: nothing of it shows behind or through the building. Then the player's own way: buy, it rolls out (-bought), Go to depot, it rolls in.
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 1600, height: 700 }, deviceScaleFactor: 1 };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(), a = window.finest?.() ?? 0; return i.missing === 0 && i.queued === 0 && i.busy === 0 && !a; }, null, { timeout: 30000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000);
  const why = await page.evaluate(async () => {
    const [{ layPath }, { planeOf, before }, { depotPart, railSprites }] = await Promise.all([import('./sim/track/lay.js'), import('./render/doorcut.js'), import('./render/trains.js')]), w = game.world, m = w.map; w.lesson.stop(); m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 20; y <= 220; y++) for (let x = 20; x <= 220; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 9000, wood: 9000, coal: 9000 }); window.D = [];
    for (let h = 0; h < 8; h++) {
      const x = 60 + (h % 4) * 40, y = 70 + (h >> 2) * 70; layPath(w.track, { x, y, side: 2, h: 0, z: 20 }, `4S ${h > 4 ? 'L '.repeat(8 - h) : 'R '.repeat(h)} 26S`);
      const e = w.stations.depotEnds().map(q => q.from).filter(q => Math.hypot(q[0] - x, q[1] - y) > 12 && ![...w.stations.depots.values()].some(d => Math.hypot(d.x - q[0], d.y - q[1]) < 9)).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0], d = w.stations.addDepot(e[0], e[1]); if (!d.id) return `${h}: ${d.why}`; D.push(d);
    }
    if (new Set(D.map(d => Math.round(depotPart(w, d).th * 4 / Math.PI) & 7)).size !== 8) return 'not all eight ways';
    w.stations.addShed?.(D[1].id); w.stations.addShed?.(D[4].id); window.steps = (n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; };
    window.finest = () => { const c = game.atlas?.close; return c ? c.want.size + c.busy.size : 0; };
    window.look = (d, z) => { const c = game.view.cam, o = depotPart(w, d); c.lookAtTile(d.x, d.y, z); c.x = o.X - o.Y; c.y = (o.X + o.Y) / 2 - o.Z - 6; c.clamp(); c.moved = true; };
    // what of train t is in the picture behind the far wall, and how much of it is before it
    window.stray = t => {
      const v = game.view, p = planeOf(w, t, depotPart), draw = () => { v.extra = railSprites(w, game.atlas, v.cam, 1); v.dirty = true; v.draw(); const { out, m } = v.shown, r = v.rect; return { FB: out.frame.FB.slice(), FD: out.frame.FD.slice(), W: out.frame.W, m, r }; };
      const a = draw(); w.trains.list.delete(t.id); const b = draw(); w.trains.list.set(t.id, t); const again = draw(), at = []; let bad = 0, n = 0; const u = 2 ** a.r.level / a.m;
      for (let k = 0; k < a.FB.length; k++) if (a.FB[k] !== b.FB[k] && a.FB[k] === again.FB[k]) {            // what moves by itself is no part of the train
        const x = k % a.W, y = (k - x) / a.W, sx = (x + 0.5 + a.r.ox * a.m) * u, sy = (y + 0.5 + a.r.oy * a.m) * u, Z = (a.FD[k] - 2 * sy) / 3, h = sy + Z; if (p && before(p, h + sx / 2, h - sx / 2) < -1.2) { bad++; if (at.length < 6) at.push([x, y, h + sx / 2 - p.X, h - sx / 2 - p.Y, Z].map(v => Math.round(v * 10) / 10)); } else n++; }
      return { bad, n, at };
    };
    const sheet = Object.assign(document.createElement('canvas'), { width: 1600, height: 700 }); sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;display:none'; document.body.append(sheet); window.sheet = sheet;
    window.grab = (i, row) => { const g = document.getElementById('game'), s = g.width / g.getBoundingClientRect().width, W = 200, H = 233; sheet.getContext('2d').drawImage(g, g.width / 2 - W / 2 * s, g.height / 2 - H / 2 * s, W * s, H * s, i * W, row * H, W, H); };
    return '';
  });
  expect(!why, `eight depots (${why})`);
  const pictures = async (name, what) => {
    const all = [];
    for (const [row, z] of [1, 0, -1, 2].entries()) for (let i = 0; i < 8; i++) { await page.evaluate(([i, z]) => look(D[i], z), [i, z]); await settle(page); all.push({ i, z, ...(await page.evaluate(i => stray(T[i]), i)) }); await frames(page); if (row < 3) await page.evaluate(([i, row]) => grab(i, row), [i, row]); }
    // the second depot turns its back: from there little or nothing is seen of a train inside
    expect(all.every(q => q.bad === 0 && (q.n > 20 || q.i === 1)), `${what}: nothing behind or through the building (${JSON.stringify(all.filter(q => q.bad || (q.n <= 20 && q.i !== 1)))})`);
    await page.evaluate(() => { sheet.style.display = 'block'; }); await shot(name); await page.evaluate(() => { sheet.style.display = 'none'; });
  };
  const till = f => page.evaluate(f => { const w = game.world; for (const t of T) { const ok = new Function('t', `return ${f}`); let n = 0; for (; n < 400 && !ok(t); n++) w.storage.roll(t); if (n === 400) throw new Error(`never ${f}`); } w.trains.refreshOcc(); }, f);
  await page.evaluate(() => { const w = game.world; window.T = D.map((d, i) => { const t = w.trains.buy(d.id, 'mixed', ['coach', 'longTimber', 'bigHopper']); if (t.why) throw new Error(t.why); w.orders.toDepot(t); return t; }); });
  await till('t.inside > 2.6'); await pictures('', 'a wagon in the door');
  await till('t.len - t.inside < 1.8'); await pictures('-engine', 'the engine in the door');
  await page.evaluate(() => { const w = game.world; steps(200, () => !w.trains.list.size); T.forEach(t => w.storage.send(t)); for (const t of T) { let n = 0; while (!w.trains.list.has(t.id) && n++ < 3000) steps(1); } T = T.map(t => w.trains.list.get(t.id)); if (T.some(t => !t)) throw new Error('they stay in'); }); await till('t.len + t.inside > 1.3'); await pictures('-out', 'coming out, the engine first');
  // from the line, engine first
  await page.evaluate(() => { const w = game.world; for (const t of T) { while (t.inside) w.storage.roll(t); } steps(20); T.forEach(t => w.trains.turnRound(t.id)); T.forEach(t => { t.flip = false; w.orders.toDepot(t); }); }); await till('t.inside > 0.7'); await pictures('-front', 'coming in, the engine first');
  await page.evaluate(() => steps(300, () => !game.world.trains.list.size)); expect(await page.evaluate(() => game.world.trains.stored.size === 8 && game.world.trains.occ.size === 0), 'all in storage, the track free');

  // the player's own way
  await page.evaluate(() => { look(D[2], 1); game.trains.open('store', D[2].id); }); await settle(page); await page.click('#trains [data-act="buy"]'); const n = await page.evaluate(() => { const t = [...game.world.trains.list.values()][0]; return { inside: t.inside, len: t.len }; });
  expect(n.inside === -n.len, `bought: it is in there still (${JSON.stringify(n)})`); await page.evaluate(() => steps(25)); await settle(page); expect(/Comes out of the depot/.test(await page.innerText('#trains .panel')), 'its panel says so'); await shot('-bought');
  await page.evaluate(() => steps(200)); await page.waitForTimeout(300); await page.click('#trains [data-act="toDepot"]'); await page.evaluate(() => steps(20)); await page.waitForTimeout(300);
  expect(/Rolls into the depot/.test(await page.innerText('#trains .panel')) && await page.isDisabled('#trains [data-act="toDepot"]') && await page.isDisabled('#trains [data-act="drive"]'), `rolling in (${(await page.innerText('#trains .panel')).slice(0, 200)})`);
  await page.evaluate(() => steps(200)); await page.waitForTimeout(300); expect(/Stored/.test(await page.innerText('#trains .panel')), 'then it is stored, its panel open still');
}
