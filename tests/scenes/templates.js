// Junction templates scene (C6): every layout placed with the Junctions tool on a line on flat
// ground, on a line across sloping ground (cut and fill under the line first) and on a diagonal line. Each one is
// tapped on, built, pictured, and undone again. The picture sheet has a cell per layout and ground.
// Before the first tap the mouse shows the layout on the track under it; one is placed by touch.
export const query = '?seed=c6&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 1420 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const NAMES = ['crossover', 'scissors', 'loop', 'junction', 'throat', 'flying', 'wye'];
const CW = 320, CH = 230, COLS = 4;

export async function run(page, { expect }) {
  // two dry, free places 34 by 22 tiles: one flat, one sloping by 2 to 5 levels
  const spots = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, W = 34, H = 22, out = {};
    const D = 34, free = (x0, y0) => { for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + W; x++) if (m.flagsAt(x, y) & bad) return false; return true; };
    for (let y = 40; y < m.h - 40 && !(out.flat && out.slope && out.diagonal); y += 6) for (let x = 40; x < m.w - 40; x += 6) {
      let lo = 99, hi = 0;
      for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      const kind = hi === lo ? 'flat' : hi - lo >= 2 && hi - lo <= 5 ? 'slope' : null;
      let a = 99, b = 0; for (let j = 0; j <= D && !out.diagonal; j++) for (let i = 0; i <= D; i++) { const c = m.corner(x + i, y + j); a = Math.min(a, c); b = Math.max(b, c); if (i < D && j < D && m.flagsAt(x + i, y + j) & bad) b = 99; }
      if (!out.diagonal && b - a <= 1) out.diagonal = [x, y];
      if (kind && !out[kind] && free(x, y)) out[kind] = [x, y];
    }
    return out;
  });
  expect(spots.flat && spots.slope && spots.diagonal, `a flat, a sloping and a big flat place (${JSON.stringify(spots)})`);

  await page.evaluate(([CW, CH, COLS]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * COLS; c.height = CH * 6;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH, COLS]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, COLS, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % COLS, row = Math.floor(i / COLS);
    const f = Math.max(CW / src.width, CH / src.height), sw = CW / f, sh = CH / f;
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, CW, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, COLS, label]);
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, m = game.world.map, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = m.corner(x, y) * 8;
    const px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y]);
  const click = async sel => { await page.click(sel); await frames(page); };

  await click('[data-tool="template"]');
  const hint = await page.evaluate(() => document.querySelector('#build .status').innerText);
  expect(/Pick a layout/.test(hint), `the Junctions tool starts with its hint (${hint})`);
  let k = 0;
  for (const ground of ['flat', 'slope', 'diagonal']) {
    const dg = ground === 'diagonal', [x0, y0] = spots[ground], line = dg ? y0 + 2 : y0 + 7, ax = x0 + (dg ? 6 : 4), ay = dg ? line + 4 : line;
    for (const name of NAMES) {
      // the line (and the other track of a double line) through the builder, level, with its earthworks
      const base = await page.evaluate(async ([x0, line, name, dg]) => {
        const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
        const w = game.world, count0 = w.track.count, rows = ['loop', 'wye'].includes(name) ? [line] : [line, line + 1];
        const z = Math.max(...rows.map(y => headOnGround(w.map, x0, y, 0).z));
        const ok = rows.map(y => { const p = planPieces(w.track, dg ? { x: x0 + 2, y, side: 3, h: 1, z } : { x: x0, y, side: 2, h: 0, z }, [[dg ? '54S' : '32S']]); return w.builder.build(p.pieces, p.spans).status; });
        return { ok, count0, builds: rows.length };
      }, [x0, line, name, dg]);
      expect(base.ok.every(s => s !== 'red'), `${name} on ${ground}: the line under it can be built (${base.ok})`);
      await page.evaluate(([x, y, z]) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(x, y, z); c.y -= m.corner(x, y) * 8; c.clamp(); c.moved = true; }, name === 'flying' ? (dg ? [x0 + 13, line + 13, 1] : [x0 + 11, line + 3, 1]) : dg ? [ax + 4, ay + 4, 0] : [ax + 5, line + 2, 0]);
      await settle(page);
      await click(`[data-tpl="${name}"]`);
      const spot = await at(ax, ay), ghost = () => page.evaluate(() => ({ n: game.build.state.plan?.pieces.length || 0, go: !document.querySelector('#build [data-act="build"]').hidden }));
      if (dg && name === 'junction') await page.touchscreen.tap(...spot);
      else {
        await page.mouse.move(...spot); await frames(page); const g = await ghost();
        expect(g.n > 0 && !g.go, `${name} on ${ground}: the mouse shows it before the tap (${JSON.stringify(g)})`);
        await page.mouse.click(...spot);
      }
      await frames(page);
      const s = await page.evaluate(() => { const s = game.build.state; return { status: s.check?.status, reasons: (s.check?.reasons || []).map(r => r.code), pieces: s.plan?.pieces.length || 0, cost: s.check?.cost.total }; });
      expect(s.pieces > 0 && s.status && s.status !== 'red', `${name} on ${ground}: the ghost can be built (${JSON.stringify(s)})`);
      const before = await page.evaluate(() => game.world.track.count);
      await click('[data-act="build"]'); await settle(page);
      const g = await page.evaluate(() => { const gr = game.world.graph; let sw = 0, dia = 0; for (const n of gr.nodes.values()) { if (n.kind === 'switch') sw++; if (n.kind === 'junction') dia++; } return { count: game.world.track.count, sw, dia }; });
      expect(g.count > before, `${name} on ${ground}: built (${before} -> ${g.count})`);
      await cell(k++, `${name} · ${ground} · ${s.status} · ${s.cost} · ${g.sw} switches${g.dia ? ` · ${g.dia} crossings` : ''}`);
      await page.evaluate(n => { for (let i = 0; i < n; i++) game.world.builder.undo(); }, base.builds + 1);
      const left = await page.evaluate(() => game.world.track.count);
      expect(left === base.count0, `${name} on ${ground}: undone (${left} pieces left, ${base.count0} before)`);
    }
  }
  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/templates.png', clip: { x: 0, y: 0, width: CW * COLS, height: CH * 6 } });
}
