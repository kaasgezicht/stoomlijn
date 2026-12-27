// Every panel of the railway in the interface's own style (PLAN §53), opened one after another on a phone by finger and
// on a wide screen by mouse: nothing left in the old look, everything inside the screen, the build bar free, the title
// and the × in view after scrolling, buttons big enough. Selling asks in the panel; Clone is dull when money is short.
// Every build tool's options and status too. Pictures: -<panel> of each on the phone, the wide screen (main).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000); let asked = 0; page.on('dialog', d => { asked++; d.dismiss(); });
  await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let j = 40; j <= 110; j++) for (let i = 20; i <= 110; i++) { m.setCorner(i, j, 6); m.setGround(i, j, 0); m.setFlags(i, j, 0); }
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900, coal: 900 });
    [[46, 'Ashby'], [78, 'Fenton']].forEach(([x, name], id) => m.sites.villages.push({ id, x, y: 72, w: 3, h: 3, cx: x + 1, cy: 73, built: 40, name, level: 2 }));
    layPath(w.track, { x: 34, y: 70, side: 2, h: 0, z: 24 }, '52S'); const a = w.stations.add(46, 70, 4), b = w.stations.add(78, 70, 4), d = w.stations.addDepot(34, 70);
    const t = (await import('./tests/sim/oldworks.js')).oldTrain(w, d.id, 'mixed', ['coach', 'coach', 'works']); for (let i = 0; i < 4000; i++) w.step(); for (let i = 58; i < 66; i++) w.wear.set(w.trains.key(i, 70, 0), 0.8 * TRACK.life);
    const r = w.trains.buy(d.id, 'tank', ['coach']); w.trains.list.get(r.id).hold = true;
    w.signals.add(70, 70, 0, 0, 'block'); w.lineside.build(w.lineside.plan('coal', 56, 71)); w.office.built = true; w.news.add('grew', 'Ashby', [46, 72], 2);
    if (!w.signals.size || !w.lineside.list.size) throw new Error('no signal or coal stage'); window.S = { a: a.id, b: b.id, d: d.id, t: t.id, r: r.id, g: [...w.signals.list.values()][0], p: [...w.lineside.list.keys()][0] };
    const c = game.view.cam; c.lookAtTile(58, 70, 1); c.y -= 48; c.clamp(); c.moved = true;
  });
  await settle(page);
  const look = sel => page.evaluate(sel => {
    const out = [], all = [...document.querySelectorAll(`${sel}, ${sel} *`)].filter(e => !e.closest('svg') && e.offsetParent);
    for (const e of all) { const c = getComputedStyle(e); if (parseFloat(c.borderTopLeftRadius) > 0 || (parseFloat(c.borderTopWidth) === 1 && c.borderTopStyle !== 'none') || [...e.childNodes].some(n => n.nodeType === 3 && /[\u{1F000}-\u{1FFFF}✕✓×▲▼◀▶]/u.test(n.data.replace(/\d×/g, '')))) out.push(`${e.tagName}.${e.className}`); }
    return out.slice(0, 5);
  }, sel);
  const check = async (what, phone) => {
    const o = await look('#trains'); expect(!o.length, `${what}: nothing in the old look (${o})`);
    const f = await page.evaluate(() => {
      const p = document.querySelector('#trains .panel'), r = p.getBoundingClientRect(), dock = document.querySelector('#build .dock').getBoundingClientRect(); p.scrollTop = 9999; const x = p.querySelector('.close').getBoundingClientRect(), hit = document.elementFromPoint(x.x + x.width / 2, x.y + x.height / 2)?.closest('.close'); p.scrollTop = 0;
      const small = [...p.querySelectorAll('button')].filter(b => b.offsetParent && b.offsetHeight < 40).map(b => b.dataset.act || b.className);
      return { fits: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && p.scrollWidth <= p.clientWidth, free: p.classList.contains('shop') || r.bottom <= dock.top + 1,        // the store fills a phone (§51)
         close: !!hit, small };
    });
    expect(f.fits && f.close && (!phone || (f.free && !f.small.length)), `${what}: it fits, its × stays (${JSON.stringify(f)})`);
  };
  const press = async (sel, phone) => { await (phone ? page.tap(sel) : page.click(sel)); await frames(page); };
  const panels = { list: ['list'], train: ['train', 't'], orders: ['orders', 't'], repair: ['repair', 't'], station: ['station', 'a'], village: ['village', 0], news: ['news'], signal: ['signal', 'g'], place: ['place', 'p'], depot: ['depot', 'd'], store: ['store', 'd'], office: ['office', 'd'], edit: ['train', 'r'] };
  for (const phone of [true, false]) {
    if (!phone) { await page.setViewportSize({ width: 1280, height: 800 }); await settle(page); }
    for (const [name, [mode, k = 0]] of Object.entries(panels)) {
      await page.evaluate(([m, k]) => game.trains.open(m, typeof k === 'string' ? S[k] : k), [mode, k]); await frames(page);
      if (name === 'edit') await press('#trains [data-act="change"]', phone);
      if (name === 'station') { await press('#trains [data-act="rating"]', phone); await page.waitForTimeout(120); }
      expect(await page.isVisible('#trains .panel'), `${name} opens`); await check(`${name}, ${phone ? 'phone' : 'wide'}`, phone); if (phone) await shot(`-${name}`);
      await press('#trains .close', phone); expect(!(await page.isVisible('#trains .panel')), `${name} closes`);
    }
    // selling asks in the panel, and keeps the train on "Keep it"
    await page.evaluate(() => game.trains.open('train', S.r)); await press('#trains [data-act="sell"]', phone); expect(await page.evaluate(() => { const p = document.querySelector('#trains .panel'), top = p.scrollTop; p.scrollTop = 0; const q = document.querySelector('#trains .sure').getBoundingClientRect(), r = p.getBoundingClientRect(); p.scrollTop = top; return q.bottom <= r.bottom && q.top > r.top; }), 'it asks, in view'); if (phone) { await check('selling', phone); await shot('-sell'); }
    await press('#trains [data-act="sellNo"]', phone); expect(await page.evaluate(() => game.world.trains.list.has(S.r) && !document.querySelector('#trains .sure')), 'kept'); 
    // the options and status of every tool
    for (const t of await page.evaluate(() => [...document.querySelectorAll('#build .dock [data-tool]')].map(b => b.dataset.tool))) {
      await press(`#build [data-tool="${t}"]`, phone); const o = await look('#build'); expect(!o.length, `tool ${t}: nothing in the old look (${o})`); await press(`#build [data-tool="${t}"]`, phone);
    }
  }
  await page.evaluate(() => { game.world.money.cash = 500; game.trains.open('train', S.r); }); await frames(page);
  expect(await page.evaluate(() => { const b = document.querySelector('#trains [data-act="clone"]'); return b.disabled && b.classList.contains('dear') && /short/.test(b.title); }), 'Clone is dull and says what is short'); await shot();
  await press('#trains [data-act="sell"]', false); await press('#trains [data-act="sellYes"]', false); expect(await page.evaluate(() => !game.world.trains.list.has(S.r) && game.world.money.cash > 500) && !asked, 'sold, without the browser asking');
}
