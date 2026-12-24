// Tunnel mouths in all kinds of land (M2b, PLAN §99): a gentle hill, a sheer cliff, a hill hardly higher than the tunnel, a line on a narrow ridge, a deep
// cutting, a line on the slant, two lines side by side, and another line crossing right over the mouth; each at 1x, 2x and 4x side by side, two kinds a picture; from behind (-back), by night, in snow and with the improved lighting. VIEWS=gentle,sheer: only those.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1 };
const VIEWS = (process.env.VIEWS || 'gentle,sheer,thin,ridge,cutting,slant,double,over').split(','), frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { for (let k = 0; k < 2; k++) { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted; }, null, { timeout: 60000 }); await page.waitForTimeout(150); } };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const made = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, V = game.view, W = 88, H = 48, L = 10; V.clock = () => 10; V.waterClock = () => 0; V.farms.posing = true; V.anyGL = true;
    let best = [1e9]; for (let y = 20; y < m.h - H - 20; y += 6) for (let x = 20; x < m.w - W - 20; x += 6) { let n = 0; for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) if (m.flagsAt(x + i, y + j) & 0xc001) n++; if (n < best[0]) best = [n, x, y]; }
    const [, x, y] = best, out = [], z = L * 4;
    // eight fields of 22 x 24 corners; in each the tunnel runs along y from j = 5 to 13 (the slant: from corner to corner), so one mouth looks at us
    const hill = (d, up, most) => Math.max(0, Math.min(most, Math.ceil(d * up)));
    const kinds = {
      gentle: (i, j) => hill(Math.min(j - 5, 13 - j), 1, 4), sheer: (i, j) => (j > 5 && j < 13 ? 7 : 0), thin: (i, j) => (j > 5 && j < 13 ? 2 : 0),
      ridge: (i, j) => (j > 5 && j < 13 ? 5 : i < 10 || i > 11 ? -4 : 0), cutting: (i, j) => (j > 5 && j < 13 ? 7 : i < 9 || i > 12 ? 5 : i < 10 || i > 11 ? 2 : 0), slant: (i, j) => (i + j > 16 && i + j < 26 ? 6 : 0),
      double: (i, j) => (j > 5 && j < 13 ? 5 : 0), over: (i, j) => (j > 5 && j < 13 ? 4 : 0) };
    const names = Object.keys(kinds); window.SPOT = {}; window.BACK = {};
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const k = names[Math.min(3, Math.floor(i / 22)) + 4 * Math.min(1, Math.floor(j / 24))], a = i % 22, b = j % 24, edge = a < 2 || a > 19 || b < 1 || b > 22;
      m.setCorner(x + i, y + j, L + (edge ? 0 : kinds[k](a, b))); if (i < W && j < H) { m.setFlags(x + i, y + j, 0); m.setGround(x + i, y + j, GROUND.grass); } }
    m.setSites(m.objects.filter(o => o.x < x - 3 || o.x > x + W + 3 || o.y < y - 3 || o.y > y + H + 3), m.sites);
    names.forEach((k, n) => {
      const X = x + (n % 4) * 22, Y = y + Math.floor(n / 4) * 24, lay = (i, j, side, h, path, up = 0) => layPath(w.track, { x: X + i, y: Y + j, side, h, z: z + up }, path), span = q => w.track.addSpan({ kind: 'tunnel', type: 'tunnel', z, g: 0, ...q });
      try {
        if (k === 'slant') { lay(5, 5, 2, 1, '6S'); const e = [8, 8]; span({ x: X + e[0], y: Y + e[1], side: 2, h: 1, n: 10 }); lay(13, 13, 2, 1, '6S'); SPOT[k] = [X + 13, Y + 13, 6]; BACK[k] = [X + 8, Y + 8, 10]; }
        else { lay(10, 1, 3, 2, '4S'); span({ x: X + 10, y: Y + 5, side: 3, h: 2, n: 8 }); lay(10, 13, 3, 2, '7S'); if (k === 'double') { lay(11, 1, 3, 2, '4S'); span({ x: X + 11, y: Y + 5, side: 3, h: 2, n: 8 }); lay(11, 13, 3, 2, '7S'); } if (k === 'over') lay(3, 11, 2, 0, '16S', 16); SPOT[k] = [X + 10.5, Y + 13.5, 8]; BACK[k] = [X + 10.5, Y + 5, 10]; }
      } catch (e) { out.push(`${k}: ${e.message}`); }
    });
    window.look = (x, y, z, up = 0) => { const c = V.cam; c.lookAtTile(x, y, z); c.y -= L * 8 + up; c.clamp(); c.moved = true; };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#5a8f3f'; document.body.append(c);
    return { out, spans: w.track.spans.size };
  });
  expect(!made.out.length && made.spans === 9, `all nine tunnels are there (${JSON.stringify(made)})`);
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const three = async (name, j, set) => { for (const [i, z] of [1, 0, -1].entries()) {
    await page.evaluate(([n, z, set]) => { const [x, y, up] = window[set][n]; look(x, y, z, up); }, [name, z, set]); await settle(page);
    await page.evaluate(([i, j]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 420) / 2, (s.height - 400) / 2, 420, 400, i * 420, j * 400, 418, 398); }, [i, j]);
  } };
  const pair = async (names, suffix, set = 'SPOT') => { for (const [j, n] of names.entries()) await three(n, j, set); await show(1); await shot(suffix); await show(0); };
  for (let k = 0; k < VIEWS.length; k += 2) await pair(VIEWS.slice(k, k + 2), k ? `-${VIEWS[k]}` : '');
  if (process.env.VIEWS) return;
  await pair(['gentle', 'thin'], '-back', 'BACK');
  await page.evaluate(() => { game.hour = 22; }); await pair(['sheer', 'cutting'], '-night');
  await page.evaluate(() => { game.settings.sunlight = true; game.hour = 17; }); await page.waitForTimeout(400); await pair(['gentle', 'ridge'], '-light');
}
