// Bridges scene (C3b): on a flattened patch the scene shapes a canyon, a valley with a line in it,
// a gully and a mountain, then builds across each with the Pieces tool by keys (T, W, B, U, V,
// Enter): a brick viaduct over the canyon, a girder bridge over the line, a timber trestle over
// the gully, a tunnel through the mountain. A dummy train stands on the girder bridge and one
// under it: depth must put the deck over the lower one and the upper one over everything.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 30000 }); await frames(page); };
const CW = 420, CH = 300;
const W = 36, H = 48;                                       // the patch (tiles)

export async function run(page, { expect }) {
  const P = await page.evaluate(([W, H]) => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000;
    let best = null;
    for (let y = 20; y < m.h - H - 20; y += 4) for (let x = 20; x < m.w - W - 20; x += 4) {
      let ok = true, lo = 99, hi = 0;
      for (let j = 0; j < H && ok; j += 1) for (let i = 0; i < W; i += 1) {
        if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; }
        const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c);
      }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, lo };
    }
    if (!best) return null;
    const L = Math.max(2, best.lo), ox = best.x, oy = best.y;
    // shape: rows 0-9 plateau L+8 with a canyon (x 12-17) down to L; rows 12-21 plateau L+3, valley x 12-17 at L;
    // rows 24-33 flat L with a mountain x 12-22 at L+10; rows 36-45 plateau L+3 with a gully x 13-16 at L+1
    const lvl = (i, j) => {
      if (j <= 9) return i >= 12 && i <= 17 ? L : L + 8;
      if (j >= 12 && j <= 21) return i >= 12 && i <= 17 ? L : L + 3;
      if (j >= 24 && j <= 33) return i >= 12 && i <= 22 ? L + 10 : L;
      if (j >= 36 && j <= 45) return i >= 13 && i <= 16 ? L + 1 : L + 3;
      return L;
    };
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) m.setCorner(ox + i, oy + j, lvl(i, j));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = (oy + j) * m.w + ox + i; m.setFlags(ox + i, oy + j, m.flags[t] & ~0x3300); }
    // the line along the valley floor
    game.track.lay(ox + 14, oy + 12, 2, '10S', L * 4);
    return { ox, oy, L };
  }, [W, H]);
  expect(P, 'a dry patch to shape');
  if (!P) return;

  const look = async (i, j) => {
    await page.evaluate(([x, y]) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(x, y, 1); c.y -= m.corner(x, y) * 8; c.clamp(); c.moved = true; }, [P.ox + i, P.oy + j]);
    await settle(page);
  };
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, m = game.world.map, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = Math.max(...m.tileCorners(x, y)) * 8;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + (cam.W / 2 + (X - Y - cam.x) * cam.vis) * r.width / cam.W, r.top + (cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis) * r.height / cam.H];
  }, [P.ox + x, P.oy + y]);
  const state = () => page.evaluate(() => {
    const s = game.build.state;
    return { status: s.check?.status, reasons: s.check?.reasons?.map(r => r.code), err: s.plan?.error, spans: s.plan?.spans.map(q => `${q.span.kind}:${q.span.type}:${q.span.n}`), text: document.querySelector('#build .status').textContent };
  });
  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 3;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 2, row = Math.floor(i / 2);
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 300, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);

  /** Build from (x, y) heading +x: keys, then Enter. Returns the plan's spans. */
  const lay = async (x, y, keys, want, label, ghostCell = -1) => {
    await look(x + 9, y);
    await page.mouse.click(...await at(x, y)); await frames(page);
    for (const k of keys) await page.keyboard.press(k);
    const s = await state();
    expect(!s.err && s.status && s.status !== 'red', `${label} can be built (${s.status} ${s.reasons} ${s.err || ''}: ${s.text})`);
    expect(s.spans?.[0]?.startsWith(want), `${label} is a ${want} (${s.spans})`);
    if (ghostCell >= 0) { await settle(page); await cell(ghostCell, `ghost · ${s.spans} · ${s.status}`); }
    await page.keyboard.press('Enter'); await frames(page);
    await page.keyboard.press('Escape');
    return s;
  };

  await page.keyboard.press('t');
  await lay(4, 5, ['w', 'w', 'w', 'w', 'w', 'w', 'w', 'b', 'w', 'w'], 'bridge:viaduct', 'the canyon crossing');
  await lay(4, 17, ['w', 'w', 'w', 'w', 'w', 'w', 'w', 'b', 'w', 'w'], 'bridge:girder', 'the bridge over the line');
  await lay(4, 29, ['w', 'w', 'w', 'w', 'w', 'w', 'w', 'u', 'w', 'w'], 'tunnel', 'the tunnel', 3);
  await lay(4, 41, ['w', 'w', 'w', 'w', 'w', 'w', 'w', 'w', 'b', 'w', 'w'], 'bridge:trestle', 'the gully crossing');
  await page.keyboard.press('t');                               // tool off: the plain view
  const spans = await page.evaluate(() => [...game.world.track.spans.values()].map(s => `${s.kind}:${s.type}`).sort());
  expect(spans.join() === 'bridge:girder,bridge:trestle,bridge:viaduct,tunnel:tunnel', `four spans built (${spans})`);

  await look(15, 5); await cell(0, 'brick viaduct over a canyon');
  await look(15, 17); await cell(1, 'girder bridge over track');
  await look(24, 30); await cell(2, 'tunnel through a mountain (its exit)');
  await look(15, 41); await cell(4, 'timber trestle over a gully');

  // depth: a dummy train on the girder deck and one on the line under it
  const depth = await page.evaluate(async ([ox, oy, L]) => {
    const { build, render } = await import('./render/voxel.js');
    const { PALETTE } = await import('./models/palette.js');
    const { tankLoco } = await import('./models/locos/tank.js');
    const spr = render(build(tankLoco(), PALETTE), 0, PALETTE), sp = [...game.world.track.spans.values()].find(s => s.type === 'girder');
    const on = { spr, X: (ox + 14.5) * 16, Y: (oy + 17.5) * 16, Z: sp.z * 2 + 1.5, xray: false };
    const under = { spr, X: (ox + 14.5) * 16, Y: (oy + 17.5) * 16, Z: L * 8 + 1.5, xray: false };
    game.view.sprites = [under, on];
    const c = game.view.cam; c.lookAtTile(ox + 14, oy + 17, 1); c.y -= L * 8 + 12; c.clamp(); c.moved = true;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const f = [...game.view.frames.values()][0].frame, r = c.frameRect();
    const seen = s => {
      let shown = 0, all = 0;
      const bx = Math.round(s.X - s.Y - r.ox) + s.spr.ox, by = Math.round((s.X + s.Y) / 2 - s.Z - r.oy) + s.spr.oy;
      for (let y = 0; y < s.spr.h; y++) for (let x = 0; x < s.spr.w; x++) {
        const d = s.spr.dep[y * s.spr.w + x]; if (d === -Infinity) continue;
        const X = bx + x, Y = by + y; if (X < 0 || Y < 0 || X >= f.W || Y >= f.H) continue;
        all++; if (f.FD[Y * f.W + X] === Math.fround(d + s.X + s.Y + s.Z)) shown++;
      }
      return all ? shown / all : -1;
    };
    return { on: seen(on), under: seen(under) };
  }, [P.ox, P.oy, P.L]);
  // the near truss may hide a little of the train on the bridge, but nothing else does
  expect(depth.on > 0.6 && depth.on > depth.under + 0.2, `the train on the bridge is in front (${(depth.on * 100).toFixed(0)} % seen)`);
  expect(depth.under > 0.05 && depth.under < 0.9, `the deck hides part of the train under it (${(depth.under * 100).toFixed(0)} % seen)`);
  await settle(page); await cell(5, `trains on and under the bridge (${(depth.under * 100).toFixed(0)} % of the lower one seen)`);
  await page.evaluate(() => { game.view.sprites = []; });

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/bridges.png', clip: { x: 0, y: 0, width: CW * 2, height: CH * 3 } });
}
