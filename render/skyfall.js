// What falls from the sky and the shadows of clouds, over the finished picture (PLAN §94): nothing of the world is drawn anew for it. Drops and
// flakes move by real time and go along when the view moves; the shadows are one soft pattern that lies on the land and drifts with
// the clock. What falls is in square pixels.
import { hash } from './voxel.js';
import { lightAt } from './light.js';
import { fogColour } from './fog.js';

const TW = 1024, TH = 512, GRAIN = 4;                         // the pattern, in units on the picture: it repeats; units a pixel of it
const soft = t => t * t * (3 - 2 * t), OCTAVES = [[3, 0.55], [7, 0.28], [17, 0.17]];      // lumps in 512 units of land, and their share
function billow(X, Y, fine) {
  let v = 0; for (const [n, part] of OCTAVES) { if (n > 9 && !fine) { v += part / 2; continue; }
    const u = X * n / 512, w = Y * n / 512, i = Math.floor(u), j = Math.floor(w), a = soft(u - i), b = soft(w - j), at = (p, q) => hash(((p % n) + n) % n + n * 31, ((q % n) + n) % n + 7);
    v += part * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
  } return v;
}
/** How dark (0..1) the shadow of the clouds is at a place of the pattern; a third of the land lies in it. Without steps or dots: scaled to a zoom those became stripes (PLAN §110). fine: with the smallest lumps too. */
export function shadeOf(x, y, fine = true) {
  return soft(Math.max(0, Math.min(1, (billow(y + x / 2, y - x / 2, fine) - 0.65) * 6 + 0.1)));      // (it comes again after 512 units of land both ways)
}
const sheets = [];
function clouds(fine) {
  if (sheets[+fine]) return sheets[+fine]; const w = TW / GRAIN, h = TH / GRAIN, sheet = new OffscreenCanvas(w, h), c = sheet.getContext('2d'), img = c.createImageData(w, h), px = new Uint32Array(img.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = (Math.round(shadeOf((x + 0.5) * GRAIN, (y + 0.5) * GRAIN, fine) * 98) << 24 | 0x4a2a16) >>> 0;
  c.putImageData(img, 0, 0); return sheets[+fine] = sheet;
}

const wrap = (v, n) => ((v % n) + n) % n, PAD = 40;
const seeds = Array.from({ length: 900 }, (_, i) => { const r = k => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }; return [r(1), r(2), r(3), r(4)]; });

export class Skyfall {
  constructor() { this.x = this.y = 0; this.at = null; this.splashes = []; this.t = 0; this.drops = 0; }

  /** view: the WorldView; w: the weather (sim/weather.js); dt: real seconds; tick: the clock's, for the clouds; hour: of the light, or null. */
  draw(ctx, view, w, dt, tick, hour) {
    const { cam } = view, fade = cam.frameAlpha, v = cam.vis; this.t += dt; this.drops = 0;
    if (this.at) { const [x, y, z] = this.at; if (z === v) { this.x -= (cam.x - x) * v; this.y -= (cam.y - y) * v; } } this.at = [cam.x, cam.y, v];
    if (fade <= 0 || cam.isMap && !cam.zooming) { this.splashes.length = 0; return; }
    ctx.save(); ctx.imageSmoothingEnabled = false; const L = lightAt(hour ?? 12);
    if (w.cloud > 0.02 && !view.sunny) this.shadows(ctx, cam, w.cloud * fade * Math.max(0, (L[1] - 0.5) / 0.5), tick);
    ctx.globalAlpha = fade; if (w.fog > 0.02 && view.fog.flat && !view.sunny) { ctx.fillStyle = `rgba(${fogColour(hour, w.dull)}, ${w.fog * 0.5})`; ctx.fillRect(0, 0, cam.W, cam.H); }
    if (w.rain > 0.02) this.rain(ctx, view, w, dt, L); else this.splashes.length = 0; if (w.snow > 0.02) this.snow(ctx, cam, w, L); ctx.restore();
  }

  shadows(ctx, cam, much, tick) {
    if (much < 0.02) return; const v = cam.vis, { cv, P } = this.scaled(v), w = cv.width * P, h = cv.height * P, go = tick / 10 * 5, was = ctx.imageSmoothingEnabled;
    const x0 = Math.round(wrap(wrap(go - cam.x, TW) * v + cam.W / 2, w)) - w, y0 = Math.round(wrap(wrap(go * 0.2 - cam.y, TH) * v + cam.H / 2, h)) - h;
    ctx.globalAlpha = Math.min(1, much); ctx.imageSmoothingEnabled = false; for (let y = y0; y < cam.H; y += h) for (let x = x0; x < cam.W; x += w) if (x + w > 0 && y + h > 0) ctx.drawImage(cv, x, y, w, h); ctx.imageSmoothingEnabled = was;
  }

  /** The pattern at a zoom, softened once and kept while that lasts: pixels of P x P on the screen, a whole number of them, so that nothing is scaled unevenly. */
  scaled(v) {
    if (this.kept?.v === v) return this.kept; const P = Math.max(1, Math.ceil(v)), w = Math.round(TW * v / P), h = Math.round(TH * v / P), cv = this.kept?.cv || new OffscreenCanvas(w, h); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), p = Math.max(0, Math.min(1, (v - 0.55) / 0.45)), at = new DOMMatrix([w * GRAIN / TW, 0, 0, h * GRAIN / TH, 0, 0]);      // p: further out the smallest lumps would be flat streaks of a few pixels: they fade away
    g.globalCompositeOperation = 'lighter'; for (const [i, part] of [1 - p, p].entries()) if (part) { const q = g.createPattern(clouds(!!i), 'repeat'); q.setTransform(at); g.globalAlpha = part; g.fillStyle = q; g.fillRect(0, 0, w, h); }
    return this.kept = { v, cv, P };
  }

  rain(ctx, view, w, dt, L) {
    const { cam } = view, { W, H, vis } = cam, big = Math.min(2.4, Math.max(0.6, vis ** 0.6)), P = vis > 3 ? 2 : 1, n = Math.min(seeds.length, Math.round(w.rain * W * H / 560 / big ** 0.5)), lean = 0.12 + w.wind * 0.42;
    for (const [part, speed, long, alpha] of [[0, 620, 16, 0.6], [1, 440, 9, 0.38]]) {                 // near drops, and finer ones behind them
      ctx.beginPath(); const len = long * big, bits = Math.max(2, Math.round(len * lean / P) + 1), bit = Math.max(P, Math.round(len / bits)), fast = speed * big ** 0.6;
      for (let i = part; i < n; i += 2) {
        const [a, b, c] = seeds[i], f = this.t * fast * (0.9 + c * 0.2), y = wrap(b * 1e4 + f + this.y, H + PAD * 2) - PAD, x = wrap(a * 1e4 + f * lean + this.x, W + PAD * 2) - PAD;
        for (let k = 0; k < bits; k++) ctx.rect(Math.round(x / P) * P + k * P, Math.round(y / P) * P + k * bit, P, bit);
      }
      ctx.fillStyle = `rgba(${tone([206, 220, 238], L)}, ${alpha})`; ctx.fill(); this.drops += Math.ceil(n / 2);
    }
    this.splash(ctx, view, w, dt, L, P);
  }

  /** Where drops land: a ring on water, a few specks on the land and on roofs. */
  splash(ctx, view, w, dt, L, P) {
    const { cam } = view, { W, H, vis } = cam, S = this.splashes, u = Math.max(P, Math.round(Math.min(2, vis))); if (vis < 0.4) { S.length = 0; return; }
    for (let k = w.rain * W * H / 1100 * dt / 0.3 * (vis > 1.5 ? 0.7 : 1) + Math.random(); k >= 1; k--) { const x = Math.random() * W, y = Math.random() * H; S.push({ x: x - this.x, y: y - this.y, z: vis, t: 0, wet: view.wetAt(x, y) }); }
    ctx.fillStyle = `rgba(${tone([214, 228, 242], L)}, 0.75)`; ctx.beginPath();
    for (const s of S) {
      s.t += dt; if (s.z !== vis) s.t = 9; const x = Math.round((s.x + this.x) / u) * u, y = Math.round((s.y + this.y) / u) * u, k = Math.floor(s.t / 0.1), dot = (a, b, l = 1) => ctx.rect(x + a * u, y + b * u, l * u, u);
      if (s.wet) { const r = k + 1; dot(-r, 0); dot(r, 0); if (k) { dot(1 - r, -1, 2 * r - 1); dot(1 - r, 1, 2 * r - 1); } } else if (!k) dot(0, 0); else { dot(-1, -k); dot(1, -k); if (k === 1) dot(0, 0); }
    }
    ctx.fill(); this.splashes = S.filter(s => s.t < (s.wet ? 0.4 : 0.25));
  }

  snow(ctx, cam, w, L) {
    const { W, H, vis } = cam, big = Math.min(2.2, Math.max(0.7, vis ** 0.5)), n = Math.min(seeds.length, Math.round(w.snow * W * H / 330 / big ** 0.7));
    for (const [part, size, speed, alpha] of [[0, 1, 26, 0.7], [1, 1, 38, 0.95], [2, 2, 52, 1]]) {
      const P = Math.max(1, Math.round(size * big * 0.75)); ctx.beginPath();
      for (let i = part; i < n; i += 3) {
        const [a, b, c, d] = seeds[i], f = this.t * speed * big * (0.8 + c * 0.4), y = wrap(b * 1e4 + f + this.y, H + 8) - 4, x = wrap(a * 1e4 + f * w.wind * 1.1 + Math.sin(this.t * (0.7 + d) + d * 20) * 7 * big + this.x, W + 8) - 4;
        ctx.rect(Math.round(x), Math.round(y), P, P);
      }
      ctx.fillStyle = `rgba(${tone([255, 255, 255], L)}, ${alpha})`; ctx.fill(); this.drops += Math.ceil(n / 3);
    }
  }
}
/** A colour in the light of the hour: drops and flakes stay a little lighter than the night. */
const tone = (c, L) => c.map((v, i) => Math.round(v * Math.min(1, 0.22 + L[i] * 0.78)));
