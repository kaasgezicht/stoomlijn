// The Route tool and other track (N2, PLAN §102), on a desk: the track a tap would mean lights up under the mouse;
// taps two tiles beside a line join it, at both ends; back to its own line makes a loop; Join track off ends on the
// ground. Then a depot opens by a click on its roof. On a phone by touch: joinsphone.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 25000 }); await frames(page); };

export async function run(page, { shot, expect }, touch = false) {
  const spot = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, S = 34; let best = null;
    for (let y = 20; y < m.h - 60; y += 3) for (let x = 20; x < m.w - 60; x += 3) {
      let ok = true, lo = 99, hi = 0;
      for (let j = 0; j < S && ok; j++) for (let i = 0; i < S; i++) { if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, L: m.corner(x + 6, y + 20) };
    }
    game.world.money.cash = 1e6; Object.assign(game.world.stores.have, { wood: 1000, iron: 1000 });
    game.track.lay(best.x + 6, best.y + 20, 0, '20S', best.L * 4); return best;
  });
  const { x: X, y: Y } = spot, look = async (x, y, z = 2) => { await page.evaluate(([x, y, z, L]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= L * 8; c.clamp(); c.moved = true; }, [x, y, z, spot.L]); await settle(page); };
  const at = (x, y, up = 0) => page.evaluate(([x, y, up]) => { const c = game.view.cam, m = game.world.map, r = document.getElementById('game').getBoundingClientRect(), a = (x + 0.5) * 16, b = (y + 0.5) * 16, z = m.corner(x, y) * 8 + up; return [r.left + (c.W / 2 + (a - b - c.x) * c.vis) * r.width / c.W, r.top + (c.H / 2 + ((a + b) / 2 - z - c.y) * c.vis) * r.height / c.H]; }, [x, y, up]);
  const tap = async (...p) => { const q = await at(...p); await (touch ? page.touchscreen.tap(...q) : page.mouse.click(...q)); await frames(page); }, press = async s => { await (touch ? page.tap(s) : page.click(s)); await frames(page); };
  const done = async () => { await page.waitForFunction(() => !game.build.route.busy, null, { timeout: 30000 }); await settle(page); };
  const state = () => page.evaluate(() => { const s = game.build.state; return { ok: s.check?.status, joins: s.joins, start: game.build.route.start, lit: !!game.build.route.lit, text: document.querySelector('#build .status').innerText, ends: [...game.world.graph.nodes.values()].filter(n => n.kind === 'end').length }; });
  const zoom = touch ? 1 : 2;

  await look(X + 16, Y + 15, zoom); await press('[data-tool="route"]');
  if (!touch) { await page.mouse.move(...await at(X + 16, Y + 18)); await frames(page); expect((await state()).lit, 'the line lights up under the mouse'); await shot('-lit'); }
  await tap(X + 14, Y + 6); await tap(X + 18, Y + 18); if (touch) await shot('-tap'); await done();
  let s = await state(); expect(s.joins?.joined && !s.joins.apart && s.ok !== 'red' && /Joins the line/.test(s.text), `two tiles beside the line: joined (${JSON.stringify(s)})`); await shot('-joined');
  await press('[data-act="join"]'); await done(); s = await state(); expect(s.joins && !s.joins.joined && /Ends on open ground/.test(s.text), `Join track off: it ends where tapped (${s.text})`); if (!touch) await shot('-off');
  await press('[data-act="join"]'); await done(); await press('[data-act="build"]'); await settle(page); s = await state(); expect(s.ends === 3, `one more end only (${s.ends})`);

  if (touch) await look(X + 18, Y + 32, 1); await tap(X + 12, Y + 22); s = await state(); expect(s.start?.line, 'a start beside the line leaves the line'); await shot('-start');
  await tap(X + 24, Y + 30); await done(); s = await state(); expect(s.joins && s.ok !== 'red', s.text); await press('[data-act="build"]'); await settle(page); s = await state(); expect(s.ends === 4, `branched off it (${s.ends})`);

  await look(X + 22, Y + (touch ? 22 : 18), 1); await tap(X + 26, Y + 20); await tap(X + 20, Y + 19); await done(); s = await state(); expect(s.joins?.joined && s.ok !== 'red', `back to its own line (${s.text})`); await shot('-loop');
  await press('[data-act="build"]'); await settle(page); s = await state(); expect(s.ends === 3, `the end is a loop now (${s.ends})`);

  // the depot: a tap on its roof, at every zoom
  await page.evaluate(() => { while (game.build.state.tool) game.build.cancel(); }); const d = await page.evaluate(([x, y]) => { const r = game.world.builder.depot(x, y); return { id: r.id, why: r.why, x, y }; }, [X + 6, Y + 20]); expect(d.id, d.why);
  for (const z of [0, 1, 2, 3]) {
    await look(d.x, d.y, z); await tap(d.x, d.y, 17); const open = await page.evaluate(() => (document.querySelector('#trains .panel').hidden ? '' : document.querySelector('#trains .panel').innerText)); expect(/depot|engine/i.test(open), `a tap on the roof opens the depot at zoom ${z} (${open.slice(0, 60)})`);
    if (z === 1) await shot('-depot'); await page.keyboard.press('Escape'); await frames(page); expect(await page.evaluate(() => document.querySelector('#trains .panel').hidden), 'closed again');
  }
}
