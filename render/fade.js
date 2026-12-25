// From one level of detail to the next without a jump (PLAN §108): when the view goes over to a finer or coarser picture, the last one
// stays as a copy over it, at its place in the world, and fades out. Also which part of a picture to show for a camera that has moved on since it was made.
const MS = 260;

/** The part of a picture (rect: camera.js frameRect, as it was made for) that the camera shows now: [x, y, w, h] in the rect's pixels. */
export function partFor(cam, { ox, oy, level }) {
  const u = 1 << level, w = cam.W / cam.vis / u, h = cam.H / cam.vis / u; return [cam.x / u - w / 2 - ox, cam.y / u - h / 2 - oy, w, h];
}
/** Does it cover the whole screen? */
export const covers = ([x, y, w, h], { fw, fh }) => x >= 0 && y >= 0 && x + w <= fw && y + h <= fh;

/** Show part [x, y, w, h] of a canvas on the whole screen: at another size it is softened, or some rows and columns would drop out or come twice, as stripes. */
export function show(ctx, canvas, [x, y, w, h], W, H, alpha = 1) {
  ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = Math.abs(w - W) > 0.01; ctx.imageSmoothingQuality = 'medium'; ctx.drawImage(canvas, x, y, w, h, 0, 0, W, H); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
}

export class Fade {
  constructor() { this.canvas = null; this.rect = null; this.from = -1e9; this.on = false; }

  /** Keep the picture `out` (m pixels a pixel of its rect) that is shown now, before another takes its place. */
  keep({ out, m }, rect, now) {
    const { width: w, height: h } = out.canvas, c = this.canvas ||= new OffscreenCanvas(w, h); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(out.canvas, 0, 0); this.rect = rect; this.m = m; this.from = now; this.on = true;
  }
  /** Over the new picture, for as long as it lasts. */
  draw(ctx, cam, now, alpha) {
    if (!this.on) return; const t = (now - this.from) / MS; if (t >= 1 || t < 0) { this.on = false; return; }
    show(ctx, this.canvas, partFor(cam, this.rect).map(v => v * this.m), cam.W, cam.H, alpha * (1 - t * t * (3 - 2 * t)));
  }
}
