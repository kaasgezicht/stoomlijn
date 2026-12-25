// No horizontal stripes in the rain (P5, PLAN §110): at every zoom between 1/4 and 4x, in rain, snow and a dull sky, with and without the improved lighting, by day and night, what the
// weather does to the picture is measured row by row: how far a row's brightness lies from that of the rows round it, against the same for columns. A phone, then a desktop.
// Picture: the worst zooms of the shadows of clouds, enlarged contrast (rainrows), and the game in the rain there (rainrows-rain).
import { setup, settle } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const ZOOMS = [4, 3.6, 3.1, 2.7, 2.45, 2.2, 2.05, 2, 1.8, 1.5, 1.3, 1.22, 1.1, 1.03, 1, 0.9, 0.77, 0.66, 0.6, 0.55, 0.5, 0.45, 0.4, 0.33, 0.29, 0.25];

export async function run(page, { shot, expect }) {
  const why = await setup(page); expect(why === '', `a town (${why})`); page.setDefaultTimeout(40000);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<canvas id="sheet" width="824" height="1230" style="position:fixed;left:0;top:0;width:412px;height:615px;z-index:99;display:none;background:#fff"></canvas>');
    const V = game.view, c = V.cam, W = 400, H = 800, cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
    window.zoomAt = v => { c.vis = v; c.zoom = c.renderStep(); c.free = Math.abs(v - c.z.scale) > 1e-9; c.anim = null; c.moved = true; };
    // stripes: the mean of each row (column) against the mean of the four on either side, as rms, in steps of 0..255. Lumps wider than a few rows don't count.
    window.stripes = d => { const rows = new Float64Array(H), cols = new Float64Array(W); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; rows[y] += l / W; cols[x] += l / H; }
      const rms = a => { let s = 0, n = 0; for (let i = 4; i < a.length - 4; i++) { let m = 0; for (let k = 1; k <= 4; k++) m += a[i - k] + a[i + k]; s += (a[i] - m / 8) ** 2; n++; } return Math.sqrt(s / n); }; return [rms(rows), rms(cols)].map(v => +v.toFixed(3)); };
    // the clouds' shadows by themselves over an even ground, at a zoom
    window.clouds = (v, tick) => { g.globalAlpha = 1; g.fillStyle = '#7aa050'; g.fillRect(0, 0, W, H); game.skyfall.shadows(g, { x: c.x, y: c.y, vis: v, W, H }, 1, tick); return stripes(g.getImageData(0, 0, W, H).data); };
    // the middle of the game's picture as it is on the screen
    window.whole = () => { const s = document.getElementById('game'); g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.drawImage(s, (s.width - W) / 2, (s.height - H) / 2, W, H, 0, 0, W, H); return stripes(g.getImageData(0, 0, W, H).data); };
    window.pick = (i, on) => { const q = document.getElementById('sheet').getContext('2d'); q.imageSmoothingEnabled = false; if (on) q.drawImage(document.getElementById('game'), 100, 300, 200, 200, i % 2 * 413, (i >> 1) * 410, 409, 406); else { q.filter = 'contrast(2)'; q.drawImage(cv, 100, 300, 200, 200, i % 2 * 413, (i >> 1) * 410, 409, 406); q.filter = 'none'; } };
  });
  const show = async (to, on) => { await page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, true); await shot(to); await page.evaluate(() => { document.getElementById('sheet').style.display = 'none'; }); };
  const look = await page.evaluate(zs => zs.map(v => [v, ...clouds(v, 3000)]), ZOOMS), worst = look.slice().sort((a, b) => b[1] - a[1]);
  console.log(`     shadows of clouds, rows/columns: ${look.map(q => `${q[0]}x ${q[1]}/${q[2]}`).join(', ')}`);
  for (const [i, v] of [0.5, 0.77, 1.3, 0.25, 2.7, 1].entries()) await page.evaluate(([i, v]) => { clouds(v, 3000); pick(i, false); }, [i, v]); await show('');
  // the whole picture: weather against no weather, the same zoom and place. The land's own rows are in both.
  const dull = []; await page.evaluate(() => { const [x, y] = SPOT.station; look(x, y, 1); game.hour = 12; }); await settle(page);
  for (const [sun, kind, wide] of [[false, 'rain'], [true, 'rain'], [false, 'fog'], [false, 'dull', 1]]) {
    if (wide) await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(on => { game.settings.sunlight = on; }, sun); await page.waitForTimeout(500);
    for (const v of ZOOMS.filter((q, i) => i % 3 === 0 || [0.55, 1.1].includes(q))) {
      const r = {}; for (const k of ['fair', kind]) { await page.evaluate(([v, k]) => { game.weather = k; zoomAt(v); }, [v, k]); await settle(page); await page.waitForTimeout(120); r[k] = await page.evaluate(() => whole()); }
      dull.push([`${kind}${sun ? ' lit' : ''}${wide ? ', desktop' : ''}`, v, r[kind][0], r.fair[0]]);
      if (kind === 'rain' && !sun && [0.5, 1.1, 0.77, 1.3, 2.7, 1].includes(v)) await page.evaluate(i => pick(i, true), [0.5, 1.1, 0.77, 1.3, 2.7, 1].indexOf(v));
    }
    if (kind === 'rain' && !sun) await show('-rain');
  }
  for (const k of new Set(dull.map(q => q[0]))) console.log(`     ${k}, rows with/without: ${dull.filter(q => q[0] === k).map(q => `${q[1]}x ${q[2]}/${q[3]}`).join(', ')}`);
  expect(look.filter(q => q[0] >= 0.5).every(q => q[1] < 0.22), 'from 1/2 on in the rows of the shadows are even: before 0.28 to 0.49');
  expect(worst[0][1] < 0.6, `the shadows of clouds have no stripes at any zoom (worst ${worst[0]})`);
  for (const [k, v, a, b] of dull) expect(a < b * 1.35 + 0.5, `${k} at ${v}x: rows as even as without the weather (${a}, ${b})`);
}
