// The camera: centre in world screen px (sx = X - Y, sy = (X + Y)/2 - Z) and a zoom step.
// Zoom steps are whole numbers only (pixels stay crisp): 2x, 1x, 1/2 (half-size chunk
// images), 1/4 (quarter size), then the map view (1 px per tile).
import { TILE } from '../sim/map.js';

export const ZOOMS = [
  { name: '2x', scale: 2, level: 0 },
  { name: '1x', scale: 1, level: 0 },
  { name: '1/2', scale: 0.5, level: 1 },
  { name: '1/4', scale: 0.25, level: 2 },
  { name: 'map', scale: 0, level: -1 },
];

const ease = t => 1 - (1 - t) ** 3;          // ease-out cubic
const ZOOM_MS = 220;
const FRICTION = 3.2;                        // glide: speed falls to 1/e in ~0.3 s
const crisp = ZOOMS.filter(z => z.level >= 0);

export class Camera {
  constructor(map, W, H) {
    this.map = map; this.W = W; this.H = H;
    const S = map.w * TILE;
    this.x = 0; this.y = S / 2;          // middle of the map
    this.zoom = 1;                       // the step we are at, or heading to
    this.vis = 1;                        // displayed scale: equals the step's scale at rest
    this.anim = null;                    // { from, to, t, anchor: [px, py, wx, wy] }
    this.pinch = null;                   // { start, anchor }
    this.vx = 0; this.vy = 0;            // key panning, screen px per second
    this.fx = 0; this.fy = 0;            // glide after a drag, screen px per second
    this.moved = true;
  }

  /** The screen changed size (rotation, window resize): keep the centre. */
  resize(W, H) { this.W = W; this.H = H; this.moved = true; }

  get z() { return ZOOMS[this.zoom]; }
  get isMap() { return this.z.level < 0; }
  /** Moving between steps (animation or pinch): pixels are not exactly crisp right now. */
  get zooming() { return !!(this.anim || this.pinch); }

  /** Keep the centre over the map diamond. */
  clamp() {
    const S = this.map.w * TILE, T = this.map.h * TILE;
    let X = (this.x + 2 * this.y) / 2, Y = (2 * this.y - this.x) / 2;   // centre at ground level 0
    X = Math.max(0, Math.min(S, X)); Y = Math.max(0, Math.min(T, Y));
    this.x = X - Y; this.y = (X + Y) / 2;
  }

  /** Move by a distance in screen pixels. */
  pan(dx, dy) {
    if (this.isMap) return;
    this.x += dx / this.vis; this.y += dy / this.vis;
    for (const a of [this.anim?.anchor, this.pinch?.anchor]) if (a) { a[2] += dx / this.vis; a[3] += dy / this.vis; }
    this.clamp(); this.moved = true;
  }

  /** Start gliding with a speed in screen px per second (after a drag is released). */
  fling(vx, vy) { if (Math.hypot(vx, vy) > 60) { this.fx = vx; this.fy = vy; } }
  stopGlide() { this.fx = this.fy = 0; }

  /** Keep world point (wx, wy) under screen point (px, py) at the displayed scale. */
  hold([px, py, wx, wy]) {
    this.x = wx - (px - this.W / 2) / this.vis; this.y = wy - (py - this.H / 2) / this.vis;
    this.clamp(); this.moved = true;
  }

  /** Zoom one step in (-1) or out (+1) around screen point (px, py), animated. The map view switches at once. */
  step(dir, px = this.W / 2, py = this.H / 2) {
    const nz = Math.max(0, Math.min(ZOOMS.length - 1, this.zoom + dir));
    if (nz === this.zoom) return;
    this.pinch = null;
    if (this.isMap || ZOOMS[nz].level < 0) {           // into or out of the map view
      this.zoom = nz; this.anim = null;
      if (!this.isMap) this.vis = this.z.scale;
      this.moved = true; return;
    }
    this.zoomTo(nz, px, py);
  }

  zoomTo(nz, px, py) {
    const anchor = [px, py, ...this.toWorld(px, py)];
    this.zoom = nz;
    this.anim = { from: this.vis, to: ZOOMS[nz].scale, t: 0, anchor };
    this.moved = true;
  }

  /** Pinch: begin at screen point (px, py). */
  pinchStart(px, py) {
    if (this.isMap) return;
    this.anim = null; this.stopGlide();
    this.pinch = { start: this.vis, anchor: [px, py, ...this.toWorld(px, py)] };
  }
  /** Pinch: fingers are `ratio` times as far apart as at the start, their middle at (px, py). */
  pinchMove(ratio, px, py) {
    const p = this.pinch; if (!p) return;
    this.vis = Math.max(0.25, Math.min(2, p.start * ratio));
    p.anchor[0] = px; p.anchor[1] = py;
    this.hold(p.anchor);
    this.zoom = this.renderStep();
  }
  /** Pinch released: settle on the nearest whole step (pinching well past 1/4 opens the map). */
  pinchEnd(rawRatio) {
    const p = this.pinch; if (!p) return;
    this.pinch = null;
    if (p.start * rawRatio < 0.17) { this.zoom = ZOOMS.length - 1; this.moved = true; return; }
    let best = 0;
    for (let i = 0; i < crisp.length; i++) if (Math.abs(Math.log2(crisp[i].scale / this.vis)) < Math.abs(Math.log2(crisp[best].scale / this.vis))) best = i;
    this.zoomTo(ZOOMS.indexOf(crisp[best]), p.anchor[0], p.anchor[1]);
  }

  /** The step whose chunk images are drawn: the closest one that is not more zoomed in than `vis`
   *  (so the frame always covers the screen and is only ever scaled up). */
  renderStep() {
    if (this.isMap) return this.zoom;
    let i = 0;
    while (i + 1 < crisp.length && crisp[i].scale > this.vis + 1e-9) i++;
    return ZOOMS.indexOf(crisp[i]);
  }

  /** Screen px -> world screen px. */
  toWorld(px, py) { return [this.x + (px - this.W / 2) / this.vis, this.y + (py - this.H / 2) / this.vis]; }

  /** Centre on tile (tx, ty) at ground level. */
  lookAtTile(tx, ty, zoom = 1) {
    const X = tx * TILE, Y = ty * TILE;
    this.x = X - Y; this.y = (X + Y) / 2; this.zoom = zoom; this.anim = this.pinch = null;
    if (!this.isMap) this.vis = this.z.scale;
    this.stopGlide(); this.clamp(); this.moved = true;
  }

  /** Per frame: zoom animation, key panning (quick start, soft stop) and the glide after a drag. */
  update(dt, keys) {
    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt * 1000 / ZOOM_MS);
      this.vis = Math.exp(Math.log(a.from) + (Math.log(a.to) - Math.log(a.from)) * ease(a.t));
      if (a.t >= 1) { this.vis = a.to; this.anim = null; }
      this.hold(a.anchor);
    }
    const sp = 520;
    const tx = (keys.right - keys.left) * sp, ty = (keys.down - keys.up) * sp;
    const k = (tx || ty) ? 12 : 5;
    this.vx += (tx - this.vx) * Math.min(1, dt * k); this.vy += (ty - this.vy) * Math.min(1, dt * k);
    if (Math.abs(this.vx) + Math.abs(this.vy) > 2) this.pan(this.vx * dt, this.vy * dt);
    if (this.fx || this.fy) {
      this.pan(this.fx * dt, this.fy * dt);
      const f = Math.exp(-FRICTION * dt);
      this.fx *= f; this.fy *= f;
      if (Math.hypot(this.fx, this.fy) < 8) this.stopGlide();
    }
  }

  /** The frame to compose: origin in level pixels, size, and how to show it.
   *  u = world px per frame px; the screen shows W/vis x H/vis world px around the centre. */
  frameRect() {
    const rz = ZOOMS[this.renderStep()], { scale, level } = rz, f = 1 << level;
    const fw = scale >= 1 ? this.W / scale : this.W, fh = scale >= 1 ? this.H / scale : this.H;
    const u = scale >= 1 ? 1 : f;
    const ox = Math.round(this.x / u - fw / 2), oy = Math.round(this.y / u - fh / 2);
    const sw = this.W / this.vis / u, sh = this.H / this.vis / u;
    const src = this.zooming ? [this.x / u - ox - sw / 2, this.y / u - oy - sh / 2, sw, sh] : [0, 0, fw, fh];   // at rest: exact pixels
    return { ox, oy, fw, fh, level, scale, src };
  }
}
