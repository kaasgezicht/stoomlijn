// What stands just outside the picture, for the shadows it throws into it (PLAN §107): the depths of two strips on the side the sun comes from,
// as far as the shader looks on its way to the sun. In the pixels of the land's images, so at 2x and 4x they are small.
import { Frame } from '../frame.js';
import { smaller } from '../lod.js';

const STEP = 16;                                             // the strips grow by so many pixels, so a new size is rare while the sun moves

/** How far the shader (shaders.js, the loop of 1.) looks towards the sun: world units along the ray. */
export function reach(up, unit, [steps, coarse]) {
  const far = Math.min(46 / up, 110); let t = 0.8 * unit + 0.6;
  for (let i = 1; i < steps && t < far; i++) t += Math.max(0.7 * unit + 0.25, t * 0.075) * (coarse > 1 ? 1.8 : 1);
  return Math.min(t, far) * 1.03;
}

/** The land needed outside a picture for a sun in direction dir: { x: to the side (below 0: the left), y: above } in world pixels. */
export function needed(dir, unit, steps) {
  const t = reach(dir[2], unit, steps); return { x: (dir[0] - dir[1]) * t, y: Math.max(0, (dir[2] - (dir[0] + dir[1]) / 2) * t) };
}

export class Around {
  constructor() { this.frames = [null, null]; }

  frame(i, w, h) { const f = this.frames[i]; return f && f.W === w && f.H === h ? f : (this.frames[i] = new Frame(w, h)); }

  /**
   * The strips for the view r (camera.js frameRect), lit from dir; unit: world units a pixel of the picture. Returns { x, y (the corner of the whole, in level pixels), W, H (with the
   * picture, which is left out), u (world units a pixel), strips: [{ frame, x, y (in the whole) }], missing }.
   */
  look(chunks, things, r, dir, unit, steps) {
    const u = 1 << r.level, need = needed(dir, unit, steps), snap = v => Math.ceil((v / u + 1) / STEP) * STEP, mx = snap(Math.abs(need.x)), my = snap(need.y), left = need.x < 0;
    const x = r.ox - (left ? mx : 0), y = r.oy - my, out = { x, y, W: r.fw + mx, H: r.fh + my, u, strips: [], missing: 0 };
    const side = this.frame(0, mx, r.fh + my), top = this.frame(1, r.fw, my);
    for (const [frame, dx] of [[side, left ? 0 : r.fw], [top, left ? mx : 0]]) {
      frame.FD.fill(-Infinity); out.missing += chunks.depths(frame, x + dx, y, r.level); this.put(frame, things, x + dx, y, u); out.strips.push({ frame, x: dx, y: 0 });
    }
    return out;
  }

  /** Trains, stations and all else that is drawn over the land each time. */
  put(frame, things, ox, oy, u) {
    for (const s of things) {
      if (s.glass) continue; const S = s.part ? s.S : 1, { spr } = s, q = S * u, x = (s.X - s.Y) * S, y = ((s.X + s.Y) / 2 - s.Z) * S, a = (x + spr.ox) / q - ox, b = (y + spr.oy) / q - oy;
      if (a >= frame.W || b >= frame.H || a + spr.w / q <= 0 || b + spr.h / q <= 0) continue; const d = s.X + s.Y + s.Z;
      if (q === 1) frame.comp(spr, x - ox, y - oy, d); else frame.comp(smaller(spr, q), x / q - ox, y / q - oy, d);
    }
  }
}
