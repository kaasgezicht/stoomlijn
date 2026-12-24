// The machines once more (PLAN §78, tests/scenes/machines.js): the water towers and coal stages beside the track at work at 4x (-water,
// -stage; …t: turned) and 2x (-…2), all of it at night (main at 4x, -nightmine, -night2) and on a phone zoomed in by a pinch (-phone).
import { works, frames, settle } from './machines.js';
export { query, device } from './machines.js';

export async function run(page, { shot, expect }) {
  const { at, hour, empty } = await works(page, { shot, expect });
  // the places beside the track: the arm and the chute out, water and coal running
  for (const [k, type, f] of [['water', 'water', 'water'], ['stage', 'coal', 'coal']]) for (const t of ['', 't']) {
    const ok = await page.evaluate(([k, type, f, t]) => { const w = game.world, q = T['sawmill' + t].tr, [x, y] = W[k + t].map(Math.floor), o = w.lineside.at(x, y); q[f] = 1; q.served = 0; if (k === 'stage') q.water = 14; for (let i = 0; i < 9000; i++) { w.step(); if (q.work === type && o.by === q.id && w.tick - o.from > 26) return true; if (!q.work) q[f] = Math.min(q[f], 1); } return false; }, [k, type, f, t]);
    if (ok) { await at(k + t, -1, `-${k}${t}`); if (!t) await at(k, 0, `-${k}2`); } expect(ok, `a train at the ${k}${t}`);
  }
  await empty();
  await hour(21); await at('factory1', -1, ''); await at('coalmine', -1, '-nightmine'); await at('sawmill', 0, '-night2'); await hour(12);
  await page.setViewportSize({ width: 390, height: 780 }); await at('ironmine', 0); await frames(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
