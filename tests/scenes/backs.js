// Trains back up for each other (Y1, PLAN §132.1), on a phone, in the player's save of 2 January 2027: four trains nose to nose at a place with three tracks (before), one goes back
// over the switch and onto the free track, the player is told (-told), and all run on (-after). Where it keeps happening a gold mark stands, and the list of trains says what helps (-often).
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  await page.evaluate(async () => {
    const f = await (await fetch('./tests/sim/players/under.stoom')).arrayBuffer(), s = JSON.parse(await new Response(new Blob([f]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    game.session.start(game.world.constructor.fromSave(s)); game.setSpeed(0); await game.atlasReady; game.world.stores.have.coal = 5000;
    window.see = zoom => { const c = game.view.cam; c.lookAtTile(655, 450, zoom); c.moved = true; }; window.go = n => { for (let i = 0; i < n; i++) game.world.step(); }; see(0);
  });
  await settle(page); const before = await page.evaluate(() => [6, 7, 8, 10].map(i => game.world.trains.list.get(i).v)); expect(before.every(v => v === 0), `all four stand (${before})`); await shot('');
  await page.evaluate(() => { for (let i = 0; i < 600 && !game.world.stuck.backs.places.length; i++) game.world.step(); go(60); });
  const said = await page.waitForFunction(() => { const t = document.querySelector('#note')?.innerText || ''; return /backed up/.test(t) && t; }, null, { timeout: 15000 }).then(h => h.jsonValue()).catch(() => '');
  expect(/Train \d+ backed up to let train \d+ pass near \w+/.test(said), `the player is told (${said})`); await settle(page); await shot('-told');
  const ran = await page.evaluate(() => { const T = [6, 7, 8, 10].map(i => game.world.trains.list.get(i)), run = T.map(() => 0); for (let i = 0; i < 2400; i++) { game.world.step(); T.forEach((t, k) => { run[k] += t.lastMove; }); } return run.map(Math.round); });
  expect(ran.filter(r => r > 60).length >= 3, `they run again (${ran} tiles)`); await settle(page); await shot('-after');
  await page.evaluate(() => { const B = game.world.stuck.backs, p = B.places[0], tr = game.world.trains.list.get(6); while (B.count(p) < 3) p.times.push(game.world.tick); game.view.cam.lookAtTile(p.x, p.y, 0); game.view.cam.moved = true; }); await settle(page);
  expect(await page.evaluate(() => game.world.stuck.backs.often.length === 1), 'it keeps happening there'); await shot('-often');
  await page.evaluate(() => game.trains.open('list')); await page.waitForTimeout(400); const list = await page.innerText('#trains .panel'); expect(/Trains keep backing up near \w+: 3 times/.test(list), 'the list of trains says so'); await shot('-list');
}
