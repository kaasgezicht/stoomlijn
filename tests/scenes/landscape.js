// Landscape scene (B2): a canyon, a mountain, a lake and a river with a waterfall, each at
// 1x, 1/2 and 1/4, on one check picture; water animates (and nothing else does); a dummy
// sprite behind a mountain shows its outline through the land.
export const query = '?seed=7&map=512&speed=0&preset=alpine';
export const device = { viewport: { width: 1280, height: 1120 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 400, CH = 250;                       // one cell of the sheet

export async function run(page, { shot, expect }) {
  const spots = await page.evaluate(() => {
    const m = game.world.map, best = { canyon: [0, 0, -1], mountain: [0, 0, -1], lake: [0, 0, -1], waterfall: [0, 0, -1] };
    for (let y = 10; y < m.h - 10; y++) for (let x = 10; x < m.w - 10; x++) {
      const f = m.flagsAt(x, y), [lo, hi] = m.tileRange(x, y);
      if ((f & 2) && hi - lo > best.waterfall[2]) best.waterfall = [x, y, hi - lo];   // the steepest river tile
      if ((x & 3) === 0 && (y & 3) === 0) {       // mountain = most relief within 8 tiles; lake = most lake around
        let a = 99, b = 0, wet = 0;
        for (let dy = -8; dy <= 8; dy += 2) for (let dx = -8; dx <= 8; dx += 2) {
          const h = m.corner(x + dx, y + dy); a = Math.min(a, h); b = Math.max(b, h);
          if (m.flagsAt(x + dx, y + dy) & 4) wet++;
        }
        if (b - a >= 10 && m.corner(x, y) > best.mountain[2]) best.mountain = [x, y, m.corner(x, y)];   // a high, steep place
        if ((f & 4) && wet > best.lake[2]) best.lake = [x, y, wet];
      }
    }
    const [wx, wy] = best.waterfall;                // canyon: river with the most relief nearby, away from the waterfall
    for (let y = 10; y < m.h - 10; y++) for (let x = 10; x < m.w - 10; x++) {
      if (!(m.flagsAt(x, y) & 2) || Math.hypot(x - wx, y - wy) < 40) continue;
      let top = 0; for (let d = -6; d <= 6; d += 3) top = Math.max(top, m.corner(x + d, y), m.corner(x, y + d));
      const r = top - m.corner(x, y); if (r > best.canyon[2]) best.canyon = [x, y, r];
    }
    return best;
  });
  for (const [k, s] of Object.entries(spots)) expect(s[2] > (k === 'waterfall' ? 1 : 0), `found a ${k} (${s})`);

  // centre on the land itself (lookAtTile centres on level 0)
  const look = (x, y, z) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= game.world.map.corner(x, y) * 8; c.clamp(); c.moved = true; }, [x, y, z]);
  // the sheet: rows = places, columns = zoom levels; cells are copied from the middle of the screen
  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 3; c.height = CH * 4;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  const names = ['canyon', 'mountain', 'lake', 'waterfall'];
  for (let row = 0; row < 4; row++) for (const [col, zoom] of [[0, 1], [1, 2], [2, 3]]) {
    const [x, y] = spots[names[row]];
    await look(x, y, zoom); await settle(page);
    await page.evaluate(([row, col, CW, CH, label]) => {
      const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d');
      g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
      g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 120, 18);
      g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
      g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
    }, [row, col, CW, CH, `${names[row]} · ${['1×', '½', '¼'][col]}`]);
  }

  // water animates: at the lake, pixels change over time, but only water ones
  await look(spots.lake[0], spots.lake[1], 1); await settle(page);
  const [changed, wetChanged] = await page.evaluate(async () => {
    const c = document.getElementById('game'), g = c.getContext('2d');
    const raf = () => new Promise(r => requestAnimationFrame(r));
    const a = g.getImageData(0, 0, c.width, c.height).data;
    await new Promise(r => setTimeout(r, 400)); await raf(); await raf();   // a few water frames on (not a whole cycle)
    const b = g.getImageData(0, 0, c.width, c.height).data;
    const wet = (d, i) => d[i + 2] > d[i] || Math.min(d[i], d[i + 1], d[i + 2]) > 185;   // water blue or foam white
    let n = 0, w = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) { n++; if (wet(a, i) && wet(b, i)) w++; }
    return [n, w];
  });
  expect(changed > 500, `water animates (${changed} px changed)`);
  expect(wetChanged / Math.max(1, changed) > 0.95, `only water pixels change (${wetChanged} of ${changed})`);

  // a dummy sprite (the tank loco) on a tile with land well above it just in front (towards the
  // viewer = larger x + y): its hidden edges show as an outline through that land
  const spot = await page.evaluate(async () => {
    const { build, render } = await import('./render/voxel.js');
    const { PALETTE } = await import('./models/palette.js');
    const { tankLoco } = await import('./models/locos/tank.js');
    const m = game.world.map, spr = render(build(tankLoco(), PALETTE), 0.8, PALETTE);
    let best = [0, 0, 0];
    for (let y = 10; y < m.h - 10; y++) for (let x = 10; x < m.w - 10; x++) {
      if (m.flagsAt(x, y) & 1) continue;
      const h = Math.max(...m.tileCorners(x, y));
      const front = Math.max(m.corner(x + 2, y + 2), m.corner(x + 3, y + 3), m.corner(x + 2, y + 3), m.corner(x + 3, y + 2));
      if (front - h > best[2]) best = [x, y, front - h, h];
    }
    const [x, y] = best;
    game.view.sprites = [{ spr, X: (x + 0.5) * 16, Y: (y + 0.5) * 16, Z: Math.max(...m.tileCorners(x, y)) * 8, xray: true }];
    return best;
  });
  expect(spot[2] >= 5, `found land to hide behind (${spot})`);
  await look(spot[0], spot[1], 1);
  await settle(page); await page.waitForTimeout(100);
  await page.evaluate(() => { game.settings.weather = false; }); await page.waitForTimeout(200);      // a cloud's shadow would tint the colour that is counted
  const outline = await page.evaluate(() => {
    const c = document.getElementById('game'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0xff && d[i + 1] === 0xea && d[i + 2] === 0xa8) n++;
    return n;
  });
  await page.evaluate(() => { game.settings.weather = true; });
  expect(outline > 40, `the hidden sprite shows an outline through the mountain (${outline} px, ${spot[2]} levels of land in front)`);
  await shot('-xray');
  await page.evaluate(() => { game.view.sprites = []; });

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/landscape.png', clip: { x: 0, y: 0, width: CW * 3, height: CH * 4 } });
}
