// The top of the screen (PLAN §62.8, §64) at four sizes, by touch: what the bar and what hangs under it take of the height, with
// short and long amounts, a message that can be tapped, an alert on the Trains button, a train's panel and the guide's card.
// Pictures: at the start (left) and in a rich company with a message and a panel (right), a sheet for each size.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SIZES = [[390, 844, 114], [844, 390, 64], [768, 1024, 114], [1440, 900, 64], [360, 740, 114]];          // and the bar's height before
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 40; y <= 90; y++) for (let x = 10; x <= 230; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 40, y: 60, side: 2, h: 0, z: 20 }, '60S'); const d = w.stations.addDepot(40, 60); w.stations.add(60, 60, 4); window.T = w.trains.buy(d.id, 'tank', ['coach', 'coach']).id; for (let i = 0; i < 60; i++) w.step();
    game.view.cam.lookAtTile(46, 60, 1);
  });
  const boxes = () => page.evaluate(() => {
    const seen = q => [...document.querySelectorAll(q)].filter(e => e.getClientRects().length), b = e => { const r = e.getBoundingClientRect(); return { n: e.title || e.id || e.className, l: r.left, t: r.top, r: r.right, b: r.bottom, cut: e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('[data-good]')].some(q => q.getBoundingClientRect().right > r.right - 3) }; };
    return { bar: [...seen('#hud > button, #hud .speeds button'), ...seen('#trains .toggle')].map(b), tap: seen('#hud button, #trains .toggle').map(b), hung: seen('#note, #trains .panel, #build').map(b), hud: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud')) };
  });
  const over = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5, clash = L => L.flatMap((a, i) => L.slice(i + 1).filter(b => over(a, b)).map(b => `${a.n} over ${b.n}`));
  const sound = (B, W, H, was, what) => {
    const bad = [...clash(B.bar), ...clash(B.hung), ...[...B.bar, ...B.hung].filter(q => q.l < 0 || q.r > W || q.t < 0 || q.b > H).map(q => `${q.n} off the screen`), ...B.bar.filter(q => q.cut || q.b > B.hud).map(q => `${q.n} cut off`), ...B.tap.filter(q => q.r - q.l < 40 || q.b - q.t < 40).map(q => `${q.n} too small`), ...B.hung.filter(q => q.t < B.hud).map(q => `${q.n} under the bar`)];
    expect(!bad.length, `${W}x${H} ${what}: nothing overlaps, is cut off or too small (${bad.join('; ')})`); expect(B.hud <= was * 0.82, `${W}x${H}: the bar takes ${B.hud} px, it was ${was}`);
  };
  for (const [W, H, was] of SIZES) {
    await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(250);
    await page.evaluate(() => { const w = game.world; w.money.cash = 98000; Object.assign(w.stores.have, { wood: 380, iron: 260, coal: 90 }); game.trains.open(null); document.getElementById('note').hidden = true; }); await page.waitForTimeout(400); await frames(page);
    sound(await boxes(), W, H, was, 'small amounts'); await shot(`-${W}`);
    await page.evaluate(() => { const w = game.world; w.money.cash = 98765432; Object.assign(w.stores.have, { wood: 12345, iron: 23456, coal: 34567 }); game.trains.open('train', T); game.hud.notice('Trains 1 and 3 wait on each other and can\'t go on. Send train 3 to a depot.', 60000, () => {}); }); await page.waitForTimeout(400); await frames(page);
    const B = await boxes(); sound(B, W, H, was, 'large amounts, a message and a panel');
    if (H === 390) expect(await page.evaluate(() => { const p = document.querySelector('#trains .panel').getBoundingClientRect(); return ['orders', 'toDepot', 'hold', 'turn'].every(a => document.querySelector(`#trains [data-act="${a}"]`).getBoundingClientRect().bottom <= p.bottom); }), 'on its side the train\'s first four buttons show without scrolling');
    await shot(`-${W}-full`);
  }
  // by touch at 390: two buttons for the speeds, the amounts open their panels, the Trains button its list
  await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => { game.trains.open(null); document.getElementById('note').hidden = true; }); await page.waitForTimeout(300);
  const speed = () => page.evaluate(() => game.loop.speed), seq = []; for (const b of ['play', 'pace', 'pace', 'pace', 'pace', 'play', 'play', 'play']) { await page.tap(`#hud [data-${b}]`); seq.push(await speed()); }
  expect(seq.join() === '1,2,4,1,2,0,2,0', `play, faster and pause by touch (${seq})`);
  await page.tap('#cash'); await frames(page); expect(/98,765,432/.test(await page.textContent('#money')), 'a tap on the brief amount shows all of it'); await page.tap('#money .close');
  await page.tap('#hud [data-menu]'); await page.waitForSelector('#menu [data-act="news"]'); await page.tap('#menu [data-act="news"]'); await frames(page); expect(await page.evaluate(() => game.trains.state.mode === 'news'), 'the menu opens the news'); await page.tap('#trains .toggle'); await frames(page); expect(await page.evaluate(() => game.trains.state.mode === 'list'), 'the Trains button its list');
  await shot();
}
