// A line that winds up a hill (R2, PLAN §83): built on a phone by touch with "Land" and "Up", curves and slanting pieces
// climbing too, a branch and a crossing on the slope, and a train on it. Pictures: the ghost with the slope buttons
// (-ghost), the line at 1x, 2x and 4x (-1x, -2x, -4x), the switch and the crossing on the slope (-joint).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=11';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await page.waitForTimeout(400); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { setUnlimited } = await import('./sim/testing.js'), { toScreen, pointWorld } = await import('./render/ghost.js'), w = game.world, m = w.map, W = 40; let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < W && ok; j++) for (let i = 0; i < W; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && lo > 2 && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, lo };
    }
    const { x, y, lo } = best;                                      // a round hill of 6 levels
    for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, lo + Math.round(Math.max(0, Math.min(6, 8.5 - Math.hypot(i - 22, j - 16) / 1.7))));
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) m.setFlags(x + i, y + j, m.flagsAt(x + i, y + j) & ~(i > 3 && j > 3 ? 0x3f00 : 0));
    setUnlimited(w, true); const cam = game.view.cam;
    window.look = (i, j, z = 1, h = 0) => { cam.lookAtTile(i, j, z); cam.y -= h * 2; cam.clamp(); cam.moved = true; };
    window.headSpot = h => toScreen(cam, ...pointWorld(h.x, h.y, h.side, h.z)).map(v => v * innerWidth / cam.W);
    return { x, y, lo };
  });
  const press = async sel => { await page.tap(sel); await frames(page); }, state = () => page.evaluate(() => { const s = game.build.state; return { head: s.plan?.head, status: s.check?.status, why: s.check?.reasons.map(r => r.code), n: s.steps.length, text: document.querySelector('#build .status').textContent }; });
  const { x, y } = at; await press('[data-tool="pieces"]');
  await page.evaluate(([x, y]) => look(x + 8, y + 33), [x, y]); await frames(page); await frames(page);
  await page.touchscreen.tap(...await page.evaluate(([x, y, z]) => headSpot({ x: x + 4, y: y + 33, side: 0, z }), [x, y, at.lo * 4])); await frames(page);
  let h = (await state()).head; for (let i = 0; i < 8 && h.h !== 0; i++) { await press('[data-act="rotR"]'); h = (await state()).head; }
  expect(h.h === 0, `the start looks along the hill's foot (${JSON.stringify(h)})`);
  const go = async (word, slope) => { await press(`[data-grade="${slope}"]`); for (const e of word) { await press(`[data-piece="${{ s: 'straight', l: 'left', r: 'right', L: 'tightLeft', R: 'tightRight' }[e]}"]`); const s = await state(); if (s.status === 'red') { expect(false, `${e} at ${JSON.stringify(s)}`); return; } } };
  await go('sssssss', 'auto'); await go('sssssslsssslsssssslsssslssss', '+'); await settle(page);
  const s = await state(); expect(s.status !== 'red' && s.head.z - at.lo * 4 >= 20, `curves and slants climb (${JSON.stringify(s)})`); await shot('-ghost');
  await press('[data-act="build"]');
  const made = await page.evaluate(() => { const p = game.world.builder.undoList.at(-1).pieces; return { slant: p.filter(q => q.p > 1 && q.za !== q.zb).length, n: p.length, p: p.map(q => [q.x, q.y, q.p, q.za, q.zb]) }; });
  expect(made.slant >= 10, `slanting pieces on a slope (${made.slant} of ${made.n})`);
  // a train on it, and a branch and a crossing on the slope (the same planner the buttons use)
  const more = await page.evaluate(async ([x, y, p]) => {
    const { RailPlayer } = await import('./tests/sim/railplayer.js'), w = game.world, out = {}, ax = p.filter(q => q[2] === 0 && q[3] !== q[4]), q = ax[1];
    const b = new RailPlayer(w).branch(q[0], q[1], 1); b.press('right', 'auto'); b.press('straight', 'auto'); b.press('straight', 'auto'); b.press('left', 'auto'); b.press('straight', 'auto'); out.branch = b.build().status;
    const c = ax[4], k = new RailPlayer(w).ground(c[0], c[1] + 4, 6); k.head.z = c[3]; for (let i = 0; i < 7; i++) k.press('straight'); out.cross = k.build().status; out.at = [c[0], c[1], c[3]];
    const d = w.stations.addDepot(p[0][0], p[0][1]), st = w.stations.add(x + 5, y + 33, 4, 'halt', true); out.why = [d.why, st.why]; const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach', 'coach']); out.train = tr.id || tr.why;
    let n = 0; const top = Math.max(...p.map(q => q[4])); while (n++ < 4000) { w.step(); const e = tr.path.at(-1); if (e.p > 1 && w.track.sideZ(e.x, e.y, e.s) > top - 12) break; } const e = tr.path.at(-1); out.e = [e.x, e.y, w.track.sideZ(e.x, e.y, e.s), n];
    return out;
  }, [x, y, made.p]);
  expect(more.branch !== 'red' && more.cross !== 'red' && typeof more.train === 'number' && more.e[3] < 4000, `a branch, a crossing and a train on the slope (${JSON.stringify(more)})`);
  await press('[data-act="cancel"]'); await press('[data-act="cancel"]'); if (await page.evaluate(() => !!game.build.state.tool)) await press('[data-act="cancel"]');
  for (const [z, n] of [[1, '1x'], [0, '2x'], [-1, '4x']]) { await page.evaluate(([e, z, x, y]) => (z === 1 ? look(x + 15, y + 29, 1, 40) : look(e[0], e[1], z, e[2])), [more.e, z, x, y]); await settle(page); await shot(`-${n}`); }
  await page.evaluate(([i, j, z]) => look(i + 0.5, j + 1, -1, z), more.at); await settle(page); await shot('-joint');
}
