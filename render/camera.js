// The camera: centre in world screen px (sx = X - Y, sy = (X + Y)/2 - Z) and a zoom step.
// Zoom steps are whole numbers only (pixels stay crisp): 4x, 2x, 1x, 1/2 (half-size chunk
// images), 1/4 (quarter size), then the map view: the whole map on screen, its scale set by
// the screen and map size. Zooming between any two is one smooth glide (the map view fades
// in under the 1/4 frame), and the map view is the same camera: centre and scale.
// Buttons, keys and the wheel go step by step; a pinch (or a touchpad pinch) is free: it
// stays exactly where it is let go, anywhere from 4x to the whole map (`free`: at rest
// between steps, the frame is scaled).
import { TILE } from '../sim/map.js';

/** The closest step, 4x (PLAN §69), is number -1: it came later, and all the others kept their numbers. */
export const CLOSE = -1;
const CLOSEUP = { name: '4x', scale: 4, level: 0 };
export const ZOOMS = [
  { name: '2x', scale: 2, level: 0 },
  { name: '1x', scale: 1, level: 0 },
  { name: '1/2', scale: 0.5, level: 1 },
  { name: '1/4', scale: 0.25, level: 2 },
  { name: 'map', scale: 0, level: -1 },
];

const ease = t => 1 - (1 - t) ** 3;          // ease-out cubic
const ZOOM_MS = 220;                         // one step; longer glides take a bit longer
const MAP = ZOOMS.length - 1;
/** Zooming out, a step's picture is kept, made smaller, down to this part of its size; only then the next coarser one takes over, enlarged a little (PLAN §108). */
export const HOLD = 0.62;
const TOO_LONG = 24;                // ms for a picture that is shown smaller (easier)
const ROOM = [0.8, HOLD];
export const FADE = [0.125, 0.25];           // below 1/4 the frame fades out over the map view
const REST = 0.4, SLOW = 260;                // calm: this many seconds at less than so many world px a second
const FRICTION = 3.2;                        // glide: speed falls to 1/e in ~0.3 s
const crisp = [CLOSEUP, ...ZOOMS.filter(z => z.level >= 0)], NEAREST = CLOSEUP.scale, NEAREST_MAP = crisp[crisp.length - 1].scale;
const stepAt = i => (i === CLOSE ? CLOSEUP : ZOOMS[i]);

export class Camera {
  constructor(map, W, H) { this.least = HOLD;
    this.map = map; this.W = W; this.H = H;
    const S = map.w * TILE;
    this.x = 0; this.y = S / 2;          // middle of the map
    this.zoom = 1;                       // the step we are at, or heading to
    this.vis = 1;                        // displayed scale: equals the step's scale at rest
    this.anim = null;                    // { from, to, t, anchor: [px, py, wx, wy] }
    this.pinch = null;                   // { start, anchor, back }
    this.free = false;                   // at rest at a scale between steps (after a pinch)
    this.vx = 0; this.vy = 0;            // key panning, screen px per second
    this.fx = 0; this.fy = 0;            // glide after a drag, screen px per second
    this.back = null;                    // the centre before the map view opened
    this.moved = true; this.rested = 0;
  }

  /** The screen changed size (rotation, window resize): keep the centre. */
  resize(W, H) { this.W = W; this.H = H; if (this.isMap && !this.anim) this.vis = this.mapScale; this.moved = true; }

  /** The map view's scale: the whole map diamond fits the screen (with room for the HUD). */
  get mapScale() {
    const span = Math.max(this.map.w, this.map.h) * Math.SQRT2;
    return Math.min((this.W - 24) / span, (this.H - 60) * 2 / span) / Math.SQRT2 / TILE;
  }
  /** The map view's centre, in world screen px. */
  get mapCentre() { return [0, this.map.h * TILE / 2]; }
  scaleOf(i) { return i === MAP ? this.mapScale : stepAt(i).scale; }
  /** Without animation: show the current step exactly (after a load or a jump). */
  snap() {
    this.anim = this.pinch = null; this.free = false;
    this.vis = this.scaleOf(this.zoom);
    if (this.isMap) { this.back = [this.x, this.y]; [this.x, this.y] = this.mapCentre; }
    this.moved = true;
  }

  get z() { return stepAt(this.zoom); }
  get isMap() { return this.z.level < 0; }
  /** Pixels a world unit of the frame that is drawn now (drawStep), made smaller or a little larger on the screen: whoever chooses
   *  a sprite by its size goes by this, never by `vis`, or a 4x sprite lands in a frame of 2x, twice as large (PLAN §87). */
  get res() { return this.drawStep().scale; }
  /** Has the view stood still for a moment, or moved no faster than when it follows a train? Only then is there time for sprites that may never be seen. */
  get calm() { return this.rested > REST; }
  /** Does a place lie in the part of the screen that fills it one step closer? What is there gets its finer sprites ahead of time. */
  middle(X, Y, Z, m = 24) { if (!this.calm || this.vis < 1) return false; const [x, y] = this.toScreen(X - Y, (X + Y) / 2 - Z); return Math.abs(x - this.W / 2) < this.W / 4 + m * this.vis && Math.abs(y - this.H / 2) < this.H / 4 + m * this.vis; }
  /** Moving between steps (animation or pinch): pixels are not exactly crisp right now. */
  get zooming() { return !!(this.anim || this.pinch || this.free); }

  /** Keep the centre over the map diamond. */
  clamp() {
    const S = this.map.w * TILE, T = this.map.h * TILE;
    let X = (this.x + 2 * this.y) / 2, Y = (2 * this.y - this.x) / 2;   // centre at ground level 0
    X = Math.max(0, Math.min(S, X)); Y = Math.max(0, Math.min(T, Y));
    this.x = X - Y; this.y = (X + Y) / 2;
  }

  /** Move by a distance in screen pixels (also in the map view, once a pinch has moved it). */
  pan(dx, dy) {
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

  /** Zoom one step in (-1) or out (+1) around screen point (px, py), animated. Into the map view
   *  the centre glides to the map's centre; out of it, back to where it was (or to (px, py)). */
  step(dir, px, py) {
    let nz = Math.max(CLOSE, Math.min(MAP, this.zoom + dir));
    if (this.free) { const above = this.above(); nz = dir < 0 ? Math.max(CLOSE, above) : above + 1; }   // the next step that way
    else if (nz === this.zoom) return;
    this.pinch = null; this.free = false;
    if (nz === MAP) return this.toMap();
    if (this.isMap && px === undefined && this.back) return this.fly(nz, ...this.back);
    this.zoomTo(nz, px ?? this.W / 2, py ?? this.H / 2);
  }

  /** The index of the most zoomed-out step that is still bigger than the shown scale (CLOSE - 1: none). */
  above() { let i = CLOSE - 1; while (i + 1 <= MAP && this.scaleOf(i + 1) > this.vis + 1e-9) i++; return i; }

  /** Glide out to the map view. */
  toMap() {
    if (!this.isMap) this.back = [this.x, this.y];
    const [cx, cy] = this.mapCentre;
    this.anim = this.glide(MAP, [...this.toScreen(cx, cy), cx, cy], true);
    this.zoom = MAP; this.moved = true;
  }

  /** Glide to step nz with world point (wx, wy) ending in the middle of the screen. */
  fly(nz, wx, wy) {
    this.anim = this.glide(nz, [...this.toScreen(wx, wy), wx, wy], true);
    this.zoom = nz; this.moved = true;
  }

  zoomTo(nz, px, py) {
    this.anim = this.glide(nz, [px, py, ...this.toWorld(px, py)], false);
    this.zoom = nz;
    this.moved = true;
  }

  /** An animation to step nz holding anchor [px, py, wx, wy]; centre: the anchor moves to the middle. */
  glide(nz, anchor, centre) {
    const to = this.scaleOf(nz), far = Math.abs(Math.log2(to / this.vis));
    return { from: this.vis, to, t: 0, anchor, ms: ZOOM_MS * Math.max(1, 0.6 + 0.4 * far), start: centre ? [anchor[0], anchor[1]] : null };
  }

  /** Pinch: begin at screen point (px, py). Takes over from any glide, also one to or from the map view. */
  pinchStart(px, py) {
    const back = this.isMap ? null : [this.x, this.y];
    if (this.isMap) this.zoom = MAP - 1;          // pinching the map view: it becomes the glide below 1/4
    this.anim = null; this.stopGlide();
    this.pinch = { start: this.vis, anchor: [px, py, ...this.toWorld(px, py)], back };
  }
  /** Pinch: fingers are `ratio` times as far apart as at the start, their middle at (px, py).
   *  One continuous range, from 4x all the way out to the whole map. */
  pinchMove(ratio, px, py) {
    const p = this.pinch; if (!p) return;
    this.vis = Math.max(this.minScale, Math.min(NEAREST, p.start * ratio));
    p.anchor[0] = px; p.anchor[1] = py;
    this.hold(p.anchor);
    this.zoom = this.renderStep();
  }
  /** Pinch released: it stays exactly where it is. At the far end it is the map view. */
  pinchEnd() {
    const p = this.pinch; if (!p) return;
    this.pinch = null;
    this.rest(p.back);
  }
  get minScale() { return Math.min(this.mapScale, 0.25); }
  /** At rest at the shown scale: on a step if it is exactly one, else free between steps. */
  rest(back) {
    if (this.vis <= this.mapScale * 1.0001 && this.mapScale < 0.25) {
      this.vis = this.mapScale; this.zoom = MAP; this.free = false;
      if (back) this.back = back;
    } else {
      this.zoom = this.renderStep();
      this.free = Math.abs(this.vis - this.z.scale) > 1e-9;
    }
    this.moved = true;
  }
  /** Free zoom by a factor around screen point (px, py) (touchpad pinch, ctrl + wheel). */
  zoomBy(f, px, py) {
    if (this.anim || this.pinch) return;
    const back = this.isMap ? null : [this.x, this.y], a = [px, py, ...this.toWorld(px, py)];
    this.vis = Math.max(this.minScale, Math.min(NEAREST, this.vis * f));
    this.hold(a);
    this.rest(back);
  }

  /** The step the view counts as being at between two of them (buttons, a pinch that ends): the closest one that is not more zoomed in than `vis`. */
  renderStep() {
    let i = 0;
    while (i + 1 < crisp.length && crisp[i].scale > this.vis + 1e-9) i++;
    return i + CLOSE;
  }

  /** The step whose picture is drawn at the shown scale: the finest one that is not made smaller than `least`: HOLD, or less small where a picture takes too long (easier). */
  drawStep() { return crisp.find(z => z.scale * this.least < this.vis || Math.abs(z.scale - this.vis) < 1e-9) || crisp[crisp.length - 1]; }

  /** Screen px -> world screen px, and back. */
  toWorld(px, py) { return [this.x + (px - this.W / 2) / this.vis, this.y + (py - this.H / 2) / this.vis]; }
  toScreen(wx, wy) { return [this.W / 2 + (wx - this.x) * this.vis, this.H / 2 + (wy - this.y) * this.vis]; }
  /** How much of the chunk frame shows: 1 down to 1/4, fading to 0 towards the map view. */
  get frameAlpha() { return this.vis >= FADE[1] ? 1 : Math.max(0, Math.min(1, Math.log(this.vis / FADE[0]) / Math.log(FADE[1] / FADE[0]))); }

  /** Centre on tile (tx, ty) at ground level. */
  lookAtTile(tx, ty, zoom = 1) {
    const X = tx * TILE, Y = ty * TILE;
    this.x = X - Y; this.y = (X + Y) / 2; this.zoom = zoom;
    this.stopGlide(); this.clamp(); this.snap();
  }

  /** Per frame: zoom animation, key panning (quick start, soft stop) and the glide after a drag. */
  update(dt, keys) {
    const [x, y, v] = this.was || [0, 0, 0], far = Math.hypot(this.x - x, this.y - y); this.rested = far < SLOW * dt && v === this.vis ? this.rested + dt : 0; this.was = [this.x, this.y, this.vis];
    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt * 1000 / a.ms);
      const e = ease(a.t);
      this.vis = Math.exp(Math.log(a.from) + (Math.log(a.to) - Math.log(a.from)) * e);
      if (a.start) { a.anchor[0] = a.start[0] + (this.W / 2 - a.start[0]) * e; a.anchor[1] = a.start[1] + (this.H / 2 - a.start[1]) * e; }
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

  /** A phone that takes `ms` for pictures shown smaller, time after time: go over to the coarser one sooner. */
  easier(ms) { this.late = ms > TOO_LONG ? (this.late || 0) + 1 : Math.max(0, (this.late || 0) - 1); if (this.late > 40 && this.least < 0.9) { this.least += 0.14; this.late = 0; } }

  /** Pixels a side of a picture that is shown smaller has: what the zoom needs, in a few sizes, so that a pinch does not ask for a new frame each time. */
  roomy(v, scale) { const k = ROOM.find(q => q * scale <= this.vis + 1e-9) || HOLD; return Math.ceil(v / k / 4) * 4 + 8; }

  /** The frame to compose: origin in level pixels, size, and how to show it.
   *  u = world px per frame px; the screen shows W/vis x H/vis world px around the centre. */
  frameRect() {
    const { scale, level } = this.drawStep(), f = 1 << level, small = this.vis < scale - 1e-9, last = scale === NEAREST_MAP;
    if (scale > 1) {                                   // closer than 1x: to the pixel of the screen, so that following a train is smooth
      const w = this.W / this.vis, h = this.H / this.vis, fit = v => Math.round(v * scale) / scale, x = fit(this.x - w / 2), y = fit(this.y - h / 2), fw = small ? this.roomy(this.W, scale) / scale : Math.ceil(this.W / scale) + 2, fh = small ? this.roomy(this.H, scale) / scale : Math.ceil(this.H / scale) + 2;
      const from = (v, n, all) => Math.floor(this.zooming ? v - (all - n) / 2 : v), ox = from(x, w, fw), oy = from(y, h, fh);      // between two steps in the middle: there is room on every side then
      return { ox, oy, fw, fh, level, scale, src: [x - ox, y - oy, w, h] };
    }
    const even = v => (!small ? v : last ? v * 2 : this.roomy(v, scale));      // below 1/4: twice the screen, so the edges stay off it while it fades
    const fw = even(this.W), fh = even(this.H);
    const u = f;
    const ox = Math.round(this.x / u - fw / 2), oy = Math.round(this.y / u - fh / 2);
    const sw = this.W / this.vis / u, sh = this.H / this.vis / u;
    const src = this.zooming ? [this.x / u - ox - sw / 2, this.y / u - oy - sh / 2, sw, sh] : [0, 0, fw, fh];   // at rest: exact pixels
    return { ox, oy, fw, fh, level, scale, src };
  }
}
