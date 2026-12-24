// Birds in the air (PLAN §95): rooks over the land, gulls near water, geese in a V in spring and autumn. A flock belongs to a cell of the land
// and goes round there in loops; where each bird is follows from the time alone, so nothing is stored. Drawn over the picture in square
// pixels, with a shadow on the land in fair weather; none by night, in fog or in heavy rain and snow.
import { hash } from './voxel.js';
import { toScreen, landAt } from './ghost.js';
import { lightAt } from './light.js';
import { TILE } from '../sim/map.js';

export const CELL = 36;
const SPAN = { rook: 3.8, gull: 4.4, goose: 5 }, HIGH = { rook: 58, gull: 50, goose: 84 };      // tiles; half a wing span and height over the land, in units
const INK = { rook: [[34, 32, 42], [56, 53, 68], [74, 70, 90]], gull: [[78, 82, 96], [240, 243, 248], [190, 198, 212]], goose: [[74, 62, 54], [158, 142, 122], [122, 105, 90]] };      // wing tips, body, wings

/** The flock of a cell, or null: { kind, n, X, Y (middle), R, ph, id }. stage: the step of the year. */
export function flockOf(map, cx, cy, stage = 8) {
  const id = cx * 977 + cy * 31, h = hash(cx + 11, cy + 23); if (h > 0.62) return null;
  const X = (cx + 0.5) * CELL * TILE, Y = (cy + 0.5) * CELL * TILE; if (X >= map.w * TILE || Y >= map.h * TILE) return null; let wet = 0;
  for (let k = 0; k < 9; k++) { const x = Math.floor((cx + (k % 3 + 0.5) / 3) * CELL), y = Math.floor((cy + ((k / 3 | 0) + 0.5) / 3) * CELL); if (map.inside(x, y) && map.flagsAt(x, y) & 1) wet++; }
  const away = stage <= 2 || stage >= 13 && stage <= 17, kind = away && h < 0.2 ? 'goose' : wet ? 'gull' : 'rook';
  return { kind, n: kind === 'goose' ? 7 + 2 * Math.floor(hash(id, 3) * 3) : kind === 'gull' ? 3 + Math.floor(hash(id, 3) * 4) : 5 + Math.floor(hash(id, 3) * 6), X, Y, R: CELL * TILE * (0.3 + 0.12 * hash(id, 4)), ph: hash(id, 5) * 6.28, id };
}
/** Bird i of a flock at time t (seconds): { X, Y, th, flap (-1..1, how its wings stand) }. */
export function birdAt(f, i, t) {
  const v = f.kind === 'goose' ? 34 : f.kind === 'gull' ? 20 : 26, mid = s => { const a = f.ph + s * v / f.R; return [f.X + Math.cos(a) * f.R * 0.75 + Math.cos(a * 2 + f.ph) * f.R * 0.15, f.Y + Math.sin(a) * f.R * 0.75 - Math.sin(a * 3 + f.ph) * f.R * 0.1]; };
  const at = s => { const [x, y] = mid(s), [p, q] = mid(s + 0.5), th = Math.atan2(q - y, p - x), c = Math.cos(th), n = Math.sin(th); let u, w;
    if (f.kind === 'goose') { const k = (i + 1) >> 1; u = -k * 7; w = (i & 1 ? 1 : -1) * k * 6; } else { u = (hash(f.id + i, 7) - 0.5) * 60 + Math.sin(s * 0.31 + i * 2.1) * 12; w = (hash(f.id + i, 8) - 0.5) * 60 + Math.sin(s * 0.43 + i * 1.3) * 14; }
    return [x + c * u - n * w, y + n * u + c * w]; };
  const [X, Y] = at(t), [x1, y1] = at(t + 0.4), beat = t * (f.kind === 'goose' ? 11 : 9 + hash(f.id + i, 9) * 3) + i * 1.7, glides = f.kind !== 'goose' && Math.sin(t * 0.9 + i * 2.3) > (f.kind === 'gull' ? -0.3 : 0.55);
  return { X, Y, th: Math.atan2(y1 - Y, x1 - X), flap: glides ? 0.25 : Math.sin(beat) };
}
/** How many of them fly at an hour (null: day) and in a weather: 0..1. */
export const airy = (hour, w) => { const h = hour ?? 12, day = Math.max(0, Math.min(1, (h - 5.4) * 2, (20.4 - h) * 2)); return day * Math.max(0, 1 - Math.max(0, w.rain - 0.3) * 2.5 - Math.max(0, w.snow - 0.3) * 2.5 - w.fog * 2); };

export class Birds {
  constructor() { this.seen = 0; }
  draw(ctx, view, w, t, stage, hour) {
    this.seen = 0; const { cam, map } = view, much = airy(hour, w) * cam.frameAlpha; if (much <= 0.02 || cam.isMap && !cam.zooming) return;
    const v = cam.vis, reach = CELL * TILE * 0.62, ax = cam.y + cam.x / 2, ay = cam.y - cam.x / 2, far = (cam.W / 2 + cam.H) / v / 2 + 160 + reach, c = CELL * TILE, L = lightAt(hour ?? 12); ctx.save();
    for (let j = Math.max(0, Math.floor((ay - far) / c)); j <= (ay + far) / c; j++) for (let i = Math.max(0, Math.floor((ax - far) / c)); i <= (ax + far) / c; i++) {
      const f = flockOf(map, i, j, stage); if (!f) continue;
      for (let k = 0; k < f.n; k++) {
        const b = birdAt(f, k, t), Z = landAt(map, Math.max(0, Math.min(map.w * TILE - 1, b.X)), Math.max(0, Math.min(map.h * TILE - 1, b.Y))), [gx, gy] = toScreen(cam, b.X, b.Y, Z); if (gx < -60 || gx > cam.W + 60 || gy < -60 || gy > cam.H + 60 + HIGH[f.kind] * v) continue;
        if (v >= 1 && w.dull < 0.3 && L[1] > 0.8) { ctx.globalAlpha = much * 0.2; ctx.fillStyle = '#101830'; const r = Math.round(1.6 * v); ctx.fillRect(Math.round(gx) - r, Math.round(gy), 2 * r, Math.max(1, Math.round(v * 0.7))); }
        const y = gy - (HIGH[f.kind] + Math.sin(t * 0.5 + k) * 4) * v; if (y > -30 && y < cam.H + 30) { ctx.globalAlpha = much; this.bird(ctx, Math.round(gx), Math.round(y), f.kind, b, v, L); this.seen++; }
      }
    }
    ctx.restore();
  }

  /** One bird at (x, y): a body along its way with head and tail, and two bent wings across it, drawn as strokes of square pixels. */
  bird(ctx, x, y, kind, { th, flap }, v, L) {
    const P = v > 3 ? 2 : 1, s = SPAN[kind] * v / P, ink = INK[kind].map(c => `rgb(${c.map((q, i) => Math.round(q * (0.2 + 0.8 * L[i]))).join()})`), c = Math.cos(th), n = Math.sin(th), hx = c - n, hy = (c + n) / 2, wx = -n - c, wy = (c - n) / 2;      // forwards and to the side, on the screen
    const blot = (a, b, r, k) => { ctx.fillStyle = ink[k]; const w = Math.max(1, Math.round(r)); ctx.fillRect(x + Math.round(a - w / 2) * P, y + Math.round(b - w / 2) * P, w * P, w * P); };
    const N = Math.max(2, Math.ceil(s * 1.5)), limb = (side, near) => { for (let i = 1; i <= N; i++) { const a = i / N, up = flap * s * (a < 0.45 ? a * 0.95 : 0.43 + (a - 0.45) * 0.3), back = a < 0.45 ? -a * 0.25 : -0.11 + (a - 0.45) * 0.75; blot(side * wx * a * s * 0.75 - hx * back * s * 0.55, side * wy * a * s * 0.75 - hy * back * s * 0.55 - up, s * 0.34 * (1 - a * 0.72), a > 0.78 ? 0 : near || kind === 'gull' && flap > 0.4 ? 2 : kind === 'gull' ? 1 : 0); } };
    const far = wy < 0 ? 1 : -1; limb(far, false);
    const B = Math.max(1, Math.round(s * 0.62)); for (let i = -B; i <= B; i++) { const a = i / B; blot(hx * a * s * 0.42, hy * a * s * 0.42, s * (a > 0.5 ? 0.2 : 0.3 - Math.max(0, -a) * 0.12), kind === 'goose' && a > 0.45 ? 0 : 1); }
    limb(-far, true); if (kind === 'gull' && s >= 5) { ctx.fillStyle = `rgb(${[226, 160, 50].map((q, i) => Math.round(q * (0.2 + 0.8 * L[i]))).join()})`; ctx.fillRect(x + Math.round(hx * s * 0.52) * P, y + Math.round(hy * s * 0.52) * P, P, P); }
  }
}
