// From one level of detail to the next (P3, PLAN §108): a slow pinch out from 4x to 1/4 on a phone, every picture kept small and laid over the one before at the same place:
// how much changes from one to the next. A jump at a step stands out. Then the wheel on a desktop, by day and night. Pictures: the zooms around each step side by side
// (zoomfade), -night. FILM=1: prints every picture's change.
import { setup, settle } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const SERIES = [4, 3.8, 2.6, 2.4, 2, 1.9, 1.3, 1.2, 1, 0.95, 0.65, 0.6, 0.5, 0.45, 0.35, 0.25];

export async function run(page, { shot, expect }) {
  const why = await setup(page); expect(why === '', `a town (${why})`);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<canvas id="sheet" width="1648" height="1830" style="position:fixed;left:0;top:0;width:412px;height:457px;z-index:99;display:none;background:#000"></canvas>');
    const V = game.view, c = V.cam, src = document.getElementById('game');
    window.zoomAt = v => { c.vis = v; c.zoom = c.renderStep(); c.free = Math.abs(v - c.z.scale) > 1e-9; c.anim = null; c.moved = true; };
    // a pinch by hand: every picture 1.5 % further out, at the pace of the screen
    window.film = async (from, to, by) => {
      const A = new OffscreenCanvas(200, 200), B = new OffscreenCanvas(200, 200), a = A.getContext('2d', { willReadFrequently: true }), b = B.getContext('2d', { willReadFrequently: true }), out = []; let was = null, t0 = 0;
      zoomAt(from); await new Promise(r => setTimeout(r, 1200)); c.pinchStart(c.W / 2, c.H / 2);
      for (let k = 0, v = from; v > to; k++, v *= by) {
        c.pinchMove(v / from, c.W / 2, c.H / 2); await new Promise(r => requestAnimationFrame(r)); const now = performance.now();
        // the middle 200 x 200 of now, and that of the picture before at the scale of now
        const s = c.vis, side = 150; b.imageSmoothingEnabled = true; b.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, 200, 200); const d = b.getImageData(0, 0, 200, 200).data;
        if (was) { let n = 0; for (let i = 0; i < d.length; i += 4) n += Math.abs(d[i] - was.d[i]) + Math.abs(d[i + 1] - was.d[i + 1]) + Math.abs(d[i + 2] - was.d[i + 2]); out.push([+s.toFixed(3), +(n / 120000).toFixed(2), +(now - t0).toFixed(1), V.last.missing]); }
        // the same place in the next picture, which is `by` as large
        const w = side / by; a.imageSmoothingEnabled = true; a.drawImage(src, (src.width - w) / 2, (src.height - w) / 2, w, w, 0, 0, 200, 200); was = { d: a.getImageData(0, 0, 200, 200).data }; t0 = now;
      }
      c.pinchEnd(); return out;
    };
  });
  const at = async (name, h) => { await page.evaluate(([n, h]) => { game.hour = h; const [x, y] = SPOT[n]; look(x, y, -1); }, [name, h]); await settle(page); };
  const sheet = async (h, to) => {
    await at('station', h); await page.evaluate(() => document.getElementById('sheet').getContext('2d').clearRect(0, 0, 1648, 1830));
    for (const [i, v] of SERIES.entries()) {
      await page.evaluate(v => zoomAt(v), v); await settle(page); await page.waitForTimeout(320);
      await page.evaluate(([i, v]) => { const s = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), w = 200, x = i % 4 * 412, y = (i >> 2) * 457; g.imageSmoothingEnabled = false; g.drawImage(s, (s.width - w) / 2, (s.height - w * 1.1) / 2, w, w * 1.1, x, y, 408, 453); g.fillStyle = '#000'; g.fillRect(x, y, 70, 24); g.fillStyle = '#fff'; g.font = '18px sans-serif'; g.fillText(`${v}x`, x + 6, y + 18); }, [i, v]);
    }
    await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; }); await shot(to); await page.evaluate(() => { document.getElementById('sheet').style.display = 'none'; });
  };
  const judge = async (what, h, by) => {
    await at('station', h); await page.evaluate(() => { window.zoomAt(4); }); for (const v of [2, 1, 0.5, 0.25]) { await page.evaluate(v => zoomAt(v), v); await settle(page); }      // all is there: the jump is what is measured
    const l = await page.evaluate(by => film(4, 0.26, by), by); if (process.env.FILM) console.log(l.map(q => q.join('/')).join(' '));
    const d = l.map(q => q[1]).sort((a, b) => a - b), t = l.map(q => q[2]).sort((a, b) => a - b), mid = d[d.length >> 1], top = l.slice().sort((a, b) => b[1] - a[1]).slice(0, 3);
    console.log(`     ${what}: ${l.length} pictures, change usual ${mid}, most ${top.map(q => `${q[1]} at ${q[0]}x`).join(', ')}; ms a picture ${t[t.length >> 1]}, 95 of 100 within ${t[Math.floor(t.length * 0.95)]}`);
    return { mid, top: top[0][1] };
  };
  if (process.env.FILM !== 'only') { await sheet(12, ''); await sheet(21.9, '-night'); }
  const a = await judge('phone, day', 12, 0.985), b = await judge('phone, night', 21.9, 0.985);
  {
    await page.setViewportSize({ width: 1280, height: 800 }); const c = await judge('desktop, day', 12, 0.97);
    for (const [n, q, most] of [['phone', a, 14], ['night', b, 9.5], ['desktop', c, 14]]) expect(q.top <= most && q.mid <= most / 2, `${n}: from one picture to the next no more changes than ${most} (${JSON.stringify(q)})`);      // before: 19.8, 13.5 and 18.9
  }
}
