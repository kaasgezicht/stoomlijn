// The map view: one pixel per tile, shaded by slope and tinted by height, drawn as
// a diamond in the same orientation as the world. Built once, then patched on edits.
import { TILE, GROUND, FLAG } from '../sim/map.js';

const COL = {
  [GROUND.grass]: [106, 168, 70], [GROUND.rock]: [138, 129, 118], [GROUND.sand]: [196, 176, 131],
  [GROUND.snow]: [238, 242, 247], [GROUND.water]: [59, 120, 166], [GROUND.earth]: [128, 85, 58],
  [GROUND.lane]: [150, 126, 92], [GROUND.wheat]: [206, 186, 84], [GROUND.plough]: [124, 88, 58], [GROUND.yard]: [98, 102, 110],
};
const BUILT = [168, 62, 48];                                                 // roofs: villages show as red dots
const FOREST = [[44, 98, 44], [30, 72, 46], [92, 120, 52], [56, 104, 46]];   // per tree kind, at 3 trees

export class MapView {
  constructor(map, W, H) {
    this.map = map;
    this.canvas = null;
    this.resize(W, H);
  }

  resize(W, H) {
    this.W = W; this.H = H;
    const span = Math.max(this.map.w, this.map.h) * Math.SQRT2;
    this.k = Math.min((W - 24) / span, (H - 60) * 2 / span) / Math.SQRT2;  // px per tile along an axis
  }

  build() {
    const m = this.map, img = new ImageData(m.w, m.h), d = img.data;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const [n, e, s, w] = m.tileCorners(x, y), g = m.groundAt(x, y);
      const shade = 1 + ((n + e) - (s + w)) * 0.06 + ((n + w) - (e + s)) * 0.03;   // lit from the north-west
      const tint = g === GROUND.water ? 1 : 0.85 + Math.min(n, 24) * 0.012;
      const f = m.flagsAt(x, y), trees = (f & FLAG.treeMask) >> FLAG.treeShift;
      let c = COL[g];
      if (trees) { const t = FOREST[(f & FLAG.kindMask) >> FLAG.kindShift], a = trees / 3; c = c.map((v, k) => v + (t[k] - v) * a); }
      if (f & FLAG.built) c = BUILT;
      const i = (y * m.w + x) * 4;
      d[i] = Math.min(255, c[0] * shade * tint); d[i + 1] = Math.min(255, c[1] * shade * tint); d[i + 2] = Math.min(255, c[2] * shade * tint); d[i + 3] = 255;
    }
    this.canvas = new OffscreenCanvas(m.w, m.h);
    this.canvas.getContext('2d').putImageData(img, 0, 0);
  }

  /** Tile (x, y) -> screen px in the map view. */
  toScreen(x, y) { const k = this.k; return [this.W / 2 + (x - y) * k, this.H / 2 + ((x + y) / 2 - this.map.h / 2) * k]; }
  /** Screen px -> tile (fractional). */
  toTile(px, py) {
    const k = this.k, a = (px - this.W / 2) / k, b = (py - this.H / 2) / k * 2 + this.map.h;
    return [(a + b) / 2, (b - a) / 2];
  }

  draw(ctx, cam, bg = '#1c2226') {
    if (!this.canvas) this.build();
    const k = this.k, [ox, oy] = this.toScreen(0, 0);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, this.W, this.H);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(k, k / 2, -k, k / 2, ox, oy);
    ctx.drawImage(this.canvas, 0, 0);
    ctx.restore();
    // where the 1x view was
    const v = 1, hw = cam.W / 2 / v, hh = cam.H / 2 / v;
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => {
      const sx = cam.x + dx, sy = cam.y + dy, X = (sx + 2 * sy) / 2, Y = (2 * sy - sx) / 2;
      return this.toScreen(X / TILE, Y / TILE);
    });
    ctx.strokeStyle = '#ffd770'; ctx.lineWidth = 1;
    ctx.beginPath(); corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
  }
}
