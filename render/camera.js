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

export class Camera {
  constructor(map, W, H) {
    this.map = map; this.W = W; this.H = H;
    const S = map.w * TILE;
    this.x = 0; this.y = S / 2;          // middle of the map
    this.zoom = 1;
    this.vx = 0; this.vy = 0;            // key panning, screen px per second
    this.moved = true;
  }

  /** The screen changed size (rotation, window resize): keep the centre. */
  resize(W, H) { this.W = W; this.H = H; this.moved = true; }

  get z() { return ZOOMS[this.zoom]; }
  get isMap() { return this.z.level < 0; }

  /** Keep the centre over the map diamond (with a margin). */
  clamp() {
    const S = this.map.w * TILE, T = this.map.h * TILE;
    // X, Y of the centre at ground level 0
    let X = (this.x + 2 * this.y) / 2, Y = (2 * this.y - this.x) / 2;
    X = Math.max(0, Math.min(S, X)); Y = Math.max(0, Math.min(T, Y));
    this.x = X - Y; this.y = (X + Y) / 2;
  }

  /** Move by a distance in screen pixels. */
  pan(dx, dy) {
    if (this.isMap) return;
    const s = this.z.scale;
    this.x += dx / s; this.y += dy / s;
    this.clamp(); this.moved = true;
  }

  /** Zoom one step in (-1) or out (+1), keeping the world point under screen (px, py) in place. */
  step(dir, px = this.W / 2, py = this.H / 2) {
    const nz = Math.max(0, Math.min(ZOOMS.length - 1, this.zoom + dir));
    if (nz === this.zoom) return;
    const before = this.isMap ? null : this.toWorld(px, py);
    this.zoom = nz;
    if (before && !this.isMap) {
      const s = this.z.scale;
      this.x = before[0] - (px - this.W / 2) / s; this.y = before[1] - (py - this.H / 2) / s;
      this.clamp();
    }
    this.moved = true;
  }

  /** Screen px -> world screen px. */
  toWorld(px, py) { const s = this.z.scale; return [this.x + (px - this.W / 2) / s, this.y + (py - this.H / 2) / s]; }

  /** Centre on tile (tx, ty) at ground level. */
  lookAtTile(tx, ty, zoom = 1) {
    const X = tx * TILE, Y = ty * TILE;
    this.x = X - Y; this.y = (X + Y) / 2; this.zoom = zoom; this.clamp(); this.moved = true;
  }

  /** Per frame: key panning with a little acceleration. */
  update(dt, keys) {
    const sp = 520;
    const tx = (keys.right - keys.left) * sp, ty = (keys.down - keys.up) * sp;
    this.vx += (tx - this.vx) * Math.min(1, dt * 12); this.vy += (ty - this.vy) * Math.min(1, dt * 12);
    if (Math.abs(this.vx) + Math.abs(this.vy) > 1) this.pan(this.vx * dt, this.vy * dt);
  }

  /** Frame origin in level pixels, and the frame size, for the current zoom. */
  frameRect() {
    const { scale, level } = this.z, f = 1 << level;
    const fw = scale >= 1 ? this.W / scale : this.W, fh = scale >= 1 ? this.H / scale : this.H;
    return { ox: Math.round(this.x / f - fw / 2), oy: Math.round(this.y / f - fh / 2), fw, fh, level, scale };
  }
}
