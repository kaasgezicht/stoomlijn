// No dark squares while the land is still being drawn (P4, PLAN §109): zooming out as fast as fingers can on an empty store of images, by touch on a phone and by the
// wheel on a desktop, by day and night. Every picture is read back: how much of it has the colour that stands where there is nothing. Picture: the worst one of each.
import { setup, settle } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

export async function run(page, { shot, expect }) {
  const why = await setup(page); expect(why === '', `a town (${why})`);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<canvas id="sheet" width="1200" height="1300" style="position:fixed;left:0;top:0;width:412px;height:446px;z-index:99;display:none;background:#fff"></canvas>');
    const V = game.view, c = V.cam, src = document.getElementById('game'), small = new OffscreenCanvas(160, 160), g = small.getContext('2d', { willReadFrequently: true }), best = {};
    // a pixel of the picture read back: is it on the map (some tiles from its edge, where hills and the picture's age play a part)?
    const onMap = (n, s) => { const px = ((n % 160 + 0.5) / 160 * s + (src.width - s) / 2) * c.W / src.width, py = (((n / 160 | 0) + 0.5) / 160 * s + (src.height - s) / 2) * c.H / src.height, [x, y] = V.mapView.toTile(c, px, py); return x > 12 && y > 12 && x < V.map.w - 12 && y < V.map.h - 12; };
    window.cold = async (name, how, ms, n) => {
      const out = []; best[name] = { bad: -1, cv: new OffscreenCanvas(600, 600) };
      V.chunks.cache.clear(); V.chunks.bytes = 0; V.chunks.queue.clear(); V.dirty = true; if (how === 'pinch') c.pinchStart(c.W / 2, c.H / 2); const t0 = performance.now(), from = c.vis;
      for (let end = false, turned = 0, shown = 0; !end; shown++) {      // on a busy machine in no fewer than 12 pictures, or there is nothing to watch
        const t = Math.min(performance.now() - t0, shown * ms / 12 + (shown > 12 ? 700 : 0)); end = t > ms + 700 && shown > 24 || shown > 200;
        if (how === 'pinch') { if (t <= ms) c.pinchMove(Math.max(0.27 / from, Math.pow(0.27 / from, t / ms)), c.W / 2, c.H / 2); else if (c.pinch) c.pinchEnd(); }
        else while (turned < n && t >= turned * ms / n) { turned++; document.elementFromPoint(innerWidth / 2, innerHeight / 2).dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true, cancelable: true })); }
        await new Promise(r => requestAnimationFrame(r)); if (c.isMap) continue;
        const s = Math.min(src.width, src.height); g.imageSmoothingEnabled = false; g.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 160, 160); const d = g.getImageData(0, 0, 160, 160).data;
        let bad = 0; const sky = window.skyIs; for (let i = 0; i < d.length; i += 4) if (((Math.abs(d[i] - sky[0]) < 5 && Math.abs(d[i + 1] - sky[1]) < 5 && Math.abs(d[i + 2] - sky[2]) < 5) || d[i] + d[i + 1] + d[i + 2] < 6) && onMap(i >> 2, s)) bad++;
        bad /= 25600; out.push(bad); if (bad > best[name].bad || (bad === best[name].bad && V.last.missing > best[name].missing)) { best[name].bad = bad; best[name].missing = V.last.missing; best[name].cv.getContext('2d').drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 600, 600); }
      }
      return { pictures: out.length, dark: out.filter(b => b > 0.01).length, most: +(100 * Math.max(...out)).toFixed(1), missing: best[name].missing };
    };
    window.sheetOf = () => { const s = document.getElementById('sheet'), q = s.getContext('2d'); Object.values(best).forEach((b, i) => q.drawImage(b.cv, i % 2 * 602, (i >> 1) * 602, 598, 598)); s.style.display = 'block'; };
  });
  const go = async (name, how, h, ms, n) => {
    await page.evaluate(h => { game.hour = h; look(...SPOT.station.slice(0, 2), -1); }, h); await settle(page);
    // the colour of nothing at this hour, as it comes on the screen: far outside the map
    await page.evaluate(async () => { const V = game.view, c = V.cam, at = [c.x, c.y]; c.x = 0; c.y = -1500; c.moved = true; V.dirty = true; await new Promise(r => setTimeout(r, 300)); const s = document.getElementById('game'), g = new OffscreenCanvas(1, 1).getContext('2d'); g.drawImage(s, s.width >> 1, 4, 1, 1, 0, 0, 1, 1); window.skyIs = [...g.getImageData(0, 0, 1, 1).data]; [c.x, c.y] = at; const q = c.z; c.vis = 2; c.zoom = c.renderStep(); c.free = Math.abs(c.vis - c.z.scale) > 1e-9; c.moved = true; }); await settle(page);
    const r = await page.evaluate(a => cold(...a), [name, how, ms, n]); console.log(`     ${name}: ${JSON.stringify(r)}, the colour of nothing ${await page.evaluate(() => skyIs.slice(0, 3).join())}`);
    expect(r.pictures > 8 && r.missing > 0, `${name}: land was missing while it was watched`); return [name, r];
  };
  const all = [await go('phone pinch', 'pinch', 12, 260), await go('phone pinch, night', 'pinch', 22, 260)];
  await page.setViewportSize({ width: 1280, height: 800 }); all.push(await go('wheel', 'wheel', 12, 200, 3), await go('wheel, night', 'wheel', 22, 200, 3));
  await page.setViewportSize({ width: 412, height: 915 }); await page.evaluate(() => sheetOf()); await shot('');
  for (const [name, r] of all) expect(r.dark === 0, `${name}: no picture with a dark square (${JSON.stringify(r)})`);
}
