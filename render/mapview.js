// The map view: one colour per tile, shaded by slope and tinted by height (`canvas`, north up),
// and from it the picture the view draws (`iso`): every tile as a small diamond at its place on
// the screen, raised by its height like the world itself, so the map lines up with the world while
// the zoomed-out frame fades over it (nothing shifts). Built once, rebuilt on edits. Villages and
// industries get a coloured mark on top (places.js), the same size at every scale.
import { TILE, GROUND, FLAG, LEVEL_Z, MAX_LEVEL } from '../sim/map.js';
import { placesOf, drawPlace } from './places.js';
import { toScreen, landAt } from './ghost.js';

const TOP = (MAX_LEVEL + 1) * LEVEL_Z;              // room above level 0 for the highest land (world px)

const COL = {
  [GROUND.grass]: [106, 168, 70], [GROUND.rock]: [138, 129, 118], [GROUND.sand]: [196, 176, 131],
  [GROUND.snow]: [238, 242, 247], [GROUND.water]: [59, 120, 166], [GROUND.earth]: [128, 85, 58],
  [GROUND.lane]: [150, 126, 92], [GROUND.wheat]: [206, 186, 84], [GROUND.plough]: [124, 88, 58], [GROUND.yard]: [98, 102, 110], [GROUND.street]: [140, 134, 126],
};
const BUILT = [168, 62, 48];                                                 // roofs: villages show as red dots
const FOREST = [[44, 98, 44], [30, 72, 46], [92, 120, 52], [56, 104, 46]];   // per tree kind, at 3 trees

/** One pixel per tile, north up, shaded: the flat picture of a map (also the New game preview). */
export function flatImage(m) {
  const img = new ImageData(m.w, m.h), d = img.data;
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
  return img;
}

export class MapView {
  constructor(map) {
    this.map = map;
    this.canvas = null;
    this.places = placesOf(map).sort((a, b) => a.x + a.y - b.x - b.y);   // back to front
  }

  build() {
    const m = this.map, img = flatImage(m);
    this.canvas = new OffscreenCanvas(m.w, m.h);
    this.canvas.getContext('2d').putImageData(img, 0, 0);
    this.buildIso(img.data);
  }

  /** The tiles projected like the world (world screen px times q), back to front; cliffs below
   *  a tile get its colour, darker. q: 1/16 (2 px per tile across), 1/32 on the biggest maps. */
  buildIso(col) {
    const m = this.map, q = this.q = m.w + m.h > 2048 ? 1 / 32 : 1 / 16;
    this.ox = m.h * TILE; this.oy = TOP;
    const W = Math.ceil((m.w + m.h) * TILE * q) + 2, H = Math.ceil(((m.w + m.h) * TILE / 2 + TOP) * q) + 2;
    const img = new ImageData(W, H), d = new Uint32Array(img.data.buffer), z = (x, y) => m.corner(x, y) * LEVEL_Z;
    const c32 = i => (255 << 24 | col[i * 4 + 2] << 16 | col[i * 4 + 1] << 8 | col[i * 4]) >>> 0;
    const dark = c => (255 << 24 | ((c >> 16 & 255) * 0.7) << 16 | ((c >> 8 & 255) * 0.7) << 8 | (c & 255) * 0.7) >>> 0;
    for (let s = 0; s <= m.w + m.h - 2; s++) {
      for (let x = Math.max(0, s - m.h + 1); x <= Math.min(m.w - 1, s); x++) {
        const y = s - x, c = c32(y * m.w + x), cz = (z(x, y) + z(x + 1, y) + z(x + 1, y + 1) + z(x, y + 1)) / 4;
        const sx = (x - y) * TILE + this.ox, sy = (x + y + 1) * TILE / 2 - cz + this.oy;
        const low = Math.min(z(x + 1, y + 1), z(x, y + 1), z(x + 1, y)), drop = Math.max(0, cz - low);
        const x0 = Math.floor((sx - TILE) * q), x1 = Math.max(x0 + 1, Math.round((sx + TILE) * q));
        const y0 = Math.floor((sy - TILE / 2) * q), y1 = Math.max(y0 + 1, Math.round((sy + TILE / 2) * q)), y2 = Math.round((sy + TILE / 2 + drop) * q);
        for (let py = Math.max(0, y0); py < Math.min(H, Math.max(y1, y2)); py++) {
          const v = py < y1 ? c : dark(c);
          for (let px = Math.max(0, x0); px < Math.min(W, x1); px++) d[py * W + px] = v;
        }
      }
    }
    this.iso = new OffscreenCanvas(W, H);
    this.iso.getContext('2d').putImageData(img, 0, 0);
  }

  /** Screen px -> tile (fractional), at ground level. */
  toTile(cam, px, py) {
    const [wx, wy] = cam.toWorld(px, py);
    return [(wx + 2 * wy) / 2 / TILE, (2 * wy - wx) / 2 / TILE];
  }

  /** A mark per village (bigger as it grows) and industry, on the land at the middle of its plot. */
  drawPlaces(ctx, cam) {
    const r = Math.max(4, Math.min(cam.W, cam.H) / 130);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const p of this.places) {
      const X = p.x * TILE, Y = p.y * TILE, [x, y] = toScreen(cam, X, Y, landAt(this.map, X, Y));
      if (x > -r && y > -r && x < cam.W + r && y < cam.H + r) drawPlace(ctx, p.type, x, y, r * (1 + 0.25 * (p.v?.level || 0)), Math.max(1, r / 4));
    }
  }

  /** The map image in the camera's view (any scale); bg fills the screen first. With an outline
   *  of the 1x view the camera came from, at rest in the map view. */
  draw(ctx, cam, bg = '#1c2226') {
    if (!this.canvas) this.build();
    const k = cam.vis / this.q, [ox, oy] = cam.toScreen(-this.ox, -this.oy);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cam.W, cam.H);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(k, 0, 0, k, ox, oy);
    ctx.drawImage(this.iso, 0, 0);
    this.drawPlaces(ctx, cam);
    ctx.restore();
    if (!cam.isMap || cam.anim || !cam.back) return;
    const [bx, by] = cam.back, hw = cam.W / 2, hh = cam.H / 2;
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => cam.toScreen(bx + dx, by + dy));
    ctx.strokeStyle = '#ffd770'; ctx.lineWidth = 1;
    ctx.beginPath(); corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
  }
}
