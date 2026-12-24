// No jump in size when zooming (PLAN §87): an engine with its train, a farm machine, a station and a house, looked at through a slow zoom
// from 4x to 1/4. How large each is on the screen, over the scale, must stay the same; by pinch, by wheel, and before the finer
// sprites are there. -engine, -machine, -station, -house: the series; -pinch: two fingers on a phone.
import { setup, settle } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const SERIES = [4, 3.6, 3, 2.5, 2.05, 2, 1.7, 1.3, 1, 0.8, 0.5, 0.25];
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  const why = await setup(page); expect(why === '', `a town with a station and a train (${why})`);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  await page.evaluate(async () => {
    const { planFarm, tripsOf } = await import('./render/farms/plan.js'), w = game.world, m = w.map, V = game.view, A = m.sites.farms.map(f => ({ f, p: planFarm(m, f) })).find(q => q.p?.fields.length === 2 && q.p.stands.length === 2);
    const r = tripsOf(A.p, A.p.id & 1).filter(t => t.job.kind === 'reap'); V.when = Math.round(r[0].t1 + (r[0].t2 - r[0].t1) * 0.45); SPOT.machine = [A.f.x + 4.5, A.f.y + 4, 0]; look(...SPOT.machine); window.FARM = A.f.id;
    document.body.insertAdjacentHTML('beforeend', '<canvas id="sheet" width="1280" height="800" style="position:fixed;left:0;top:0;z-index:99;display:none;background:#000"></canvas>');
    // what is measured: only these sprites in an empty frame, its size on the screen over the scale (in world units)
    const KIND = { engine: s => /^loco/.test(s.name), machine: s => /^farm/.test(s.name), station: s => s.part && !s.glass && s.name.includes(window.PART) };
    window.sizeOfAll = kind => {
      const c = V.cam, r = c.frameRect(), f = r.scale > 1 ? r.scale : 1, k = 1 << r.level; const P = window.AT, d = s => Math.hypot(s.X / 16 - P[0], s.Y / 16 - P[1]), list = V.extra.filter(KIND[kind]).sort((a, b) => d(a) - d(b)).slice(0, 1);
      const old = [V.extra, V.chunks.compose, V.built.draw, V.green.draw, V.farms.lay, V.lines, V.ghost, V.sprites, V.better]; V.extra = list; V.animals.draw = () => 0; V.chunks.compose = fr => { fr.FD.fill(-Infinity); fr.FB.fill(0); return { visible: 0, missing: 0, bare: new Map() }; };
      V.built.draw = V.green.draw = V.farms.lay = () => {}; V.track.draw = () => 0; V.better = false; V.still = null; V.dirty = true; V.draw(); const { out } = V.shown, { W, H, FD } = out.frame; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
      for (let q = 0; q < W * H; q++) if (FD[q] > -Infinity) { const x = q % W, y = (q / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      [V.extra, V.chunks.compose, V.built.draw, V.green.draw, V.farms.lay, V.lines, V.ghost, V.sprites, V.better] = old; delete V.animals.draw; delete V.chunks.compose; delete V.track.draw; delete V.built.draw; delete V.green.draw; delete V.farms.lay; V.still = null; V.dirty = true;
      const u = k / f; return { n: list.length, w: (x1 - x0 + 1) * u, h: (y1 - y0 + 1) * u, x: (x0 + r.ox * f) * u, foot: (y1 + 1 + r.oy * f) * u };
    };
    window.zoomAt = v => { const c = V.cam; c.vis = v; c.zoom = c.renderStep(); c.free = Math.abs(v - c.z.scale) > 1e-9; c.anim = null; c.moved = true; };
  });
  await settle(page);
  const cell = (i, j, label) => page.evaluate(([i, j, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'); g.drawImage(src, (src.width - 212) / 2, (src.height - 396) / 2, 212, 396, i * 213, j * 400, 212, 396);
    g.fillStyle = '#000a'; g.fillRect(i * 213, j * 400 + 378, 54, 18); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, i * 213 + 5, j * 400 + 391);
  }, [i, j, label]);
  const show = async on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const worst = l => Object.fromEntries(['w', 'h', 'x', 'foot'].map(k => [k, +(Math.max(...l.map(q => q[k])) - Math.min(...l.map(q => q[k]))).toFixed(2)]));
  for (const kind of ['engine', 'machine', 'station', 'house']) {
    await page.evaluate(k => look(...SPOT[k === 'house' ? 'town' : k].slice(0, 2), 1), kind); await settle(page);
    await page.evaluate(k => {                                          // in the middle: the thing itself
      const c = game.view.farms.farms.get(FARM)?.crew?.find(c => c.crew.trip), big = game.view.extra.filter(s => s.part && !s.glass).sort((a, b) => b.spr.w * b.spr.h - a.spr.w * a.spr.h)[0], s = k === 'machine' ? c : k === 'engine' ? game.view.extra.find(s => /^loco/.test(s.name)) : k === 'station' ? big : null;
      window.PART = big?.name; if (s) { window.AT = [s.X / 16, s.Y / 16]; look(...AT, -1); } else look(...SPOT.town.slice(0, 2), -1);
    }, kind); await settle(page);
    const l = [];
    for (const [i, v] of SERIES.entries()) { await page.evaluate(v => zoomAt(v), v); await settle(page); await cell(i % 6, i < 6 ? 0 : 1, `${v}x`); if (kind !== 'house') { await frames(page); l.push({ v, ...await page.evaluate(k => sizeOfAll(k), kind) }); } }
    await show(true); await shot(`-${kind}`); await show(false); if (kind === 'house') continue;
    console.log(`     ${kind}: ${l.map(q => `${q.v}x ${q.w}x${q.h}`).join(', ')}`);
    const near = worst(l.filter(q => q.v >= 1)), all = worst(l);
    expect(l.every(q => q.n > 0) && Math.max(...Object.values(near)) <= 2, `${kind}: from 4x to 1x its size and place differ by ${JSON.stringify(near)} units`);
    expect(Math.max(...Object.values(all)) <= 9, `${kind}: down to 1/4 by ${JSON.stringify(all)} units (a pixel is 4)`);
  }
  // every picture of a real zoom, the finer sprites not there yet at the start: by the wheel, then with two fingers on a phone
  const watch = async (what, act) => {
    await page.evaluate(() => { game.atlas.close.made.clear(); window.SEEN = []; const go = () => { if (!window.SEEN) return; SEEN.push({ v: +game.view.cam.vis.toFixed(3), ...sizeOfAll('engine') }); window.TICK = requestAnimationFrame(go); }; go(); });
    await act(); const l = await page.evaluate(() => { cancelAnimationFrame(TICK); const l = SEEN; window.SEEN = null; return l; }), seen = l.filter(q => q.n && q.v >= 1), off = worst(seen), vs = l.map(q => q.v);
    const between = vs.filter(v => v % 1 && v > 1).length; console.log(`     ${what}: ${l.length} pictures, ${between} between two steps, ${Math.min(...vs)}x to ${Math.max(...vs)}x, off by ${JSON.stringify(off)}`);
    expect(between > 2 && Math.max(...vs) === 4 && Math.max(...Object.values(off)) <= 2, `${what}: the engine stays as large: ${JSON.stringify(off)}, ${between} between`);
    for (let i = 1; i < vs.length; i++) if (vs[i] < vs[i - 1] - 1e-6) { expect(false, `${what}: it goes back from ${vs[i - 1]} to ${vs[i]}`); break; }
  };
  const home = () => page.evaluate(() => { const s = game.view.extra.find(s => /^loco/.test(s.name)); window.AT = [s.X / 16, s.Y / 16]; look(...AT, 1); });
  await page.evaluate(() => look(...SPOT.engine.slice(0, 2), 1)); await frames(page); await home(); await settle(page);
  await watch('wheel', async () => { await page.mouse.move(640, 400); for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -120); await page.waitForFunction(z => game.view.cam.zoom === z && !game.view.cam.anim, -i, { timeout: 9000 }); } await frames(page); });
  await page.setViewportSize({ width: 390, height: 780 }); await frames(page); await home(); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), pair = d => [[195 - d, 390 - d], [195 + d, 390 + d]];
  await watch('pinch', async () => { await touch('touchStart', pair(30)); for (let i = 1; i <= 24; i++) { await touch('touchMove', pair(30 + i * 4.5)); await frames(page); } await touch('touchEnd', []); await frames(page); });
  await page.evaluate(() => zoomAt(3)); await settle(page); await shot('-pinch');
}
