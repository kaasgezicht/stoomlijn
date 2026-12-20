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
  constructor(map) {
    this.map = map;
    this.canvas = null;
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

  /** Screen px -> tile (fractional), at ground level. */
  toTile(cam, px, py) {
    const [wx, wy] = cam.toWorld(px, py);
    return [(wx + 2 * wy) / 2 / TILE, (2 * wy - wx) / 2 / TILE];
  }

  /** The map image in the camera's view (any scale); bg fills the screen first. With an outline
   *  of the 1x view the camera came from, at rest in the map view. */
  draw(ctx, cam, bg = '#1c2226') {
    if (!this.canvas) this.build();
    const k = cam.vis * TILE, [ox, oy] = cam.toScreen(0, 0);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cam.W, cam.H);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(k, k / 2, -k, k / 2, ox, oy);
    ctx.drawImage(this.canvas, 0, 0);
    ctx.restore();
    if (!cam.isMap || cam.anim || !cam.back) return;
    const [bx, by] = cam.back, hw = cam.W / 2, hh = cam.H / 2;
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => cam.toScreen(bx + dx, by + dy));
    ctx.strokeStyle = '#ffd770'; ctx.lineWidth = 1;
    ctx.beginPath(); corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
  }
}
