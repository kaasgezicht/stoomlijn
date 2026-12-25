// Shadows up to the edge in the improved lighting (P2, PLAN §107): the same place drawn at the edge of the picture and in its middle must be lit the same, at every zoom,
// in the morning, at noon and in the evening, on a phone and a desktop. Counts the pixels that differ in a band along each edge. ONLY=costs: only what it costs. Pictures: a phone in the morning, a town at the edge the sun comes from (sunedge),
// the desktop (-desktop).
import { setup } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const ready = page => page.waitForFunction(() => { const v = game.view, i = v.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !i.beside; }, null, { timeout: 40000 });

export async function run(page, { shot, expect }) {
  const why = await setup(page); expect(why === '', `a town (${why})`);
  await page.evaluate(() => { game.settings.sunlight = true; window.STILL = true; });
  await page.evaluate(() => {
    // draws now, with the view's middle at (x, y) world pixels, and gives the picture as numbers
    window.pic = () => { const v = game.view; v.dirty = true; window.ALL = true; v.draw(); window.ALL = false; const { out, m } = v.shown, { W, H } = out.frame; return { W, H, m, r: { ...v.rect }, d: out.canvas.getContext('2d').getImageData(0, 0, W, H).data }; };
    window.goTo = (x, y, z) => { const c = game.view.cam; c.zoom = z; c.snap(); c.x = x; c.y = y; c.clamp(); c.moved = true; game.view.dirty = true; };
    // the share of pixels in a band along an edge of picture a that are lit otherwise in b; the outermost three are left out: without a neighbour the slope of what they show is not known
    window.differ = (a, b, side) => {
      const u = 1 << a.r.level, band = Math.round(24 / u * a.m), dx = (a.r.ox - b.r.ox) * a.m, dy = (a.r.oy - b.r.oy) * a.m; let n = 0, off = 0;
      for (let y = side === 'top' ? 3 : band * 2; y < (side === 'top' ? band : a.H - 2 * a.m); y++) for (let x = side === 'right' ? a.W - band : 3; x < (side === 'left' ? band : a.W - 3); x++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= b.W || Y >= b.H) continue; const p = (y * a.W + x) * 4, q = (Y * b.W + X) * 4; n++;
        if (Math.abs(a.d[p] - b.d[q]) + Math.abs(a.d[p + 1] - b.d[q + 1]) + Math.abs(a.d[p + 2] - b.d[q + 2]) > 24) off++;
      }
      return n ? off / n * 100 : -1;
    };
  });
  const worst = [], look = async (name, zooms, hours) => {
    for (const z of zooms) for (const h of hours) {
      const base = await page.evaluate(([z, h]) => { const [x, y] = SPOT.station, m = game.view.map, X = x * 16, Y = y * 16; window.AT = [Math.round(X - Y), Math.round((X + Y) / 2 - m.corner(Math.floor(x), Math.floor(y)) * 8)]; game.hour = h; goTo(...AT, z); return true; }, [z, h]);
      expect(base, 'there'); await page.waitForTimeout(80); await ready(page);
      const got = {};
      for (const side of h > 12.5 ? ['left', 'top'] : h < 12 ? ['right', 'top'] : ['left', 'top']) {
        // the second view, moved so that the band lies well inside; by a multiple of 16 pixels, which keeps the pattern of the soft edges
        await page.evaluate(([z, side]) => { goTo(...AT, z); const a = pic(), u = (1 << a.r.level) / a.m, k = Math.floor(Math.min(a.W, a.H) * 0.4 / 16) * 16 * u; window.A = null; window.MOVE = side === 'top' ? [0, -k] : [side === 'left' ? -k : k, 0]; goTo(AT[0] + MOVE[0], AT[1] + MOVE[1], z); }, [z, side]);
        await page.waitForTimeout(80); await ready(page); await page.evaluate(() => { window.B = pic(); goTo(...AT, game.view.cam.zoom); }); await page.waitForTimeout(80); await ready(page);
        got[side] = +(await page.evaluate(side => differ(pic(), B, side), side)).toFixed(2); worst.push(got[side]);
        expect(got[side] >= 0 && got[side] < 2, `${name}, zoom ${z}, ${h} h: at the ${side} edge ${got[side]}% of the pixels are lit otherwise than in the middle`);
      }
      console.log(name, 'zoom', z, 'hour', h, JSON.stringify(got));
    }
  };
  if (process.env.ONLY !== 'costs') { await look('phone', [-1, 0, 1, 2, 3], [7, 17.5]); await look('phone', [1], [12]);
  await page.evaluate(() => { game.hour = 7; goTo(AT[0] - 60, AT[1], 1); }); await page.waitForTimeout(300); await ready(page); await page.waitForTimeout(400); await shot('');
  await page.setViewportSize({ width: 1280, height: 800 }); await look('desktop', [0, 1, 2], [17.5]);
  await page.evaluate(() => { game.hour = 7; goTo(AT[0] - 60, AT[1], 1); }); await page.waitForTimeout(300); await ready(page); await page.waitForTimeout(400); await shot('-desktop'); }
  if (process.env.ONLY === 'costs') console.log('ms a frame', await page.evaluate(async () => {
    const v = game.view, out = {}, m = v.map, [x, y] = SPOT.station; game.hour = 17.5; window.AT = [Math.round((x - y) * 16), Math.round((x + y) * 8 - m.corner(Math.floor(x), Math.floor(y)) * 8)]; for (const z of [-1, 0, 1, 2, 3]) { goTo(...AT, z); await new Promise(r => setTimeout(r, 1500)); const own = [], real = v.sun.draw, t = []; v.sun.draw = () => true;      // without the shaders, which run in software here
      for (let i = 0; i < 40; i++) { v.dirty = true; const a = performance.now(); window.ALL = true; v.draw(); window.ALL = false; t.push(performance.now() - a); } v.sun.draw = real; t.sort((a, b) => a - b); out[z] = [t[20], t[36]].map(x => +x.toFixed(1)); } return JSON.stringify({ ...out, mb: v.chunks.info().mb });
  }));
}
