// The map view: one colour per tile, shaded by slope and tinted by height (`canvas`, north up),
// and from it the picture the view draws (`iso`): every tile as a small diamond at its place on
// the screen, raised by its height like the world itself, so the map lines up with the world while
// the zoomed-out frame fades over it (nothing shifts). Built once, rebuilt on edits. Villages and
// industries get a coloured mark on top (places.js), the same size at every scale.
import { pxLine, GOLD } from './marks.js';
import { TILE, GROUND, FLAG, LEVEL_Z, MAX_LEVEL } from '../sim/map.js';
import { placesOf, drawPlace } from './places.js';
import { C } from './voxel.js';
import { GRASS, grassAt, between, monthOf } from './season.js';
import { coverAt, iceAt, depthAt, drift } from './snow.js';
import { toScreen, landAt } from './ghost.js';

const TOP = (MAX_LEVEL + 1) * LEVEL_Z;              // room above level 0 for the highest land (world px)

const COL = {
  [GROUND.grass]: [106, 168, 70], [GROUND.rock]: [138, 129, 118], [GROUND.sand]: [196, 176, 131],
  [GROUND.snow]: [238, 242, 247], [GROUND.water]: [59, 120, 166], [GROUND.earth]: [128, 85, 58],
  [GROUND.lane]: [150, 126, 92], [GROUND.wheat]: [206, 186, 84], [GROUND.plough]: [124, 88, 58], [GROUND.yard]: [98, 102, 110], [GROUND.street]: [140, 134, 126],
};
const abgr = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, SEA = abgr(COL[GROUND.water]), NEAR_SEA = abgr([103, 162, 198]);      // the map's water is darker than the water one sees from nearby
const BUILT = [168, 62, 48];                                                 // roofs: villages show as red dots
const FOREST = [[44, 98, 44], [30, 72, 46], [92, 120, 52], [56, 104, 46]];   // per tree kind, at 3 trees

// how the leaves turn: broadleaf, bush, birch and the like; pines stay as they are
const LEAF = '#2c622c', TURN = [[0, ['#5b6440']], [1.4, ['#3f7a35']], [3, [LEAF]], [5.6, [LEAF]], [7.2, ['#a06a2a']], [8.8, ['#5f5344']], [11, ['#5f5344']]].map(([m, r]) => [m, r.map(C)]);
const rgb = c => [c & 255, c >> 8 & 255, c >> 16 & 255], WHITE = COL[GROUND.snow], ICY = [160, 194, 208];
/** The colours of a step of the year (none: summer). */
function coloursAt(stage) {
  if (stage === undefined) return { grass: COL[GROUND.grass], forest: FOREST, cover: 0, ice: 0 };
  const g = rgb(grassAt(stage)[3]), g0 = rgb(GRASS[3]), leaf = rgb(between(TURN, monthOf(stage))[0]), l0 = rgb(C(LEAF));
  return { grass: COL[GROUND.grass].map((v, k) => v + g[k] - g0[k]), forest: FOREST.map((f, i) => (i === 1 ? f : f.map((v, k) => Math.max(0, v + leaf[k] - l0[k])))), cover: coverAt(stage), ice: iceAt(stage) };
}

/** One pixel per tile, north up, shaded: the flat picture of a map (also the New game preview), at a step of the year. */
export function flatImage(m, stage) { const img = new ImageData(m.w, m.h), w = flatRows(m, stage, img.data); while (!w.next().done); return img; }
/** The same into d, a pause after each few rows. */
function* flatRows(m, stage, d) {
  const { grass, forest, cover, ice } = coloursAt(stage), cols = Object.entries(COL).reduce((l, [g, c]) => { l[g] = +g === GROUND.grass ? grass : c; return l; }, []);
  let r = 0, g = 0, b = 0; const to = (t, a) => { r += (t[0] - r) * a; g += (t[1] - g) * a; b += (t[2] - b) * a; };
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      const [n, e, s, w] = m.tileCorners(x, y), k = m.groundAt(x, y), f = m.flagsAt(x, y), wet = k === GROUND.water, trees = (f & FLAG.treeMask) >> FLAG.treeShift;
      const shade = 1 + ((n + e) - (s + w)) * 0.06 + ((n + w) - (e + s)) * 0.03;   // lit from the north-west
      const tint = shade * (wet ? 1 : 0.85 + Math.min(n, 24) * 0.012); [r, g, b] = cols[k];
      const white = cover && !wet ? Math.max(0, Math.min(1, 0.5 + 3 * depthAt(cover, x * 3, y * 3, n * 8, k === GROUND.lane || k === GROUND.street || k === GROUND.yard ? 0.6 : 0))) : 0;      // soft: a tile is a pixel or less here
      if (white) to(WHITE, white); else if (ice && wet && (f & FLAG.lake) && 0.1 + 0.6 * drift(x * 16 + 600, y * 16 + 200) < ice) to(ICY, 1);
      if (trees) { const t = forest[(f & FLAG.kindMask) >> FLAG.kindShift]; to(t, trees / 3); if (white) to(WHITE, 0.3 * white * trees / 3); }
      if (f & FLAG.built) { [r, g, b] = BUILT; if (white) to(WHITE, 0.45 * white); }
      const i = (y * m.w + x) * 4; d[i] = Math.min(255, r * tint); d[i + 1] = Math.min(255, g * tint); d[i + 2] = Math.min(255, b * tint); d[i + 3] = 255;
    }
    if (y % 8 === 7) yield;
  }
}

/** Where the marks of the villages and works lie on the screen, those in sight: [{ p, x, y, r (half its size), edge, w, h (with the edge) }]. */
export function marksOf(map, cam, places = placesOf(map)) {
  const r0 = Math.max(4, Math.min(cam.W, cam.H) / 130), edge = Math.max(1, r0 / 4), out = [];
  for (const p of places) {
    const X = p.x * TILE, Y = p.y * TILE, [x, y] = toScreen(cam, X, Y, landAt(map, X, Y)), r = r0 * (1 + 0.25 * (p.v?.level || 0)), w = r + edge;
    if (x > -r0 && y > -r0 && x < cam.W + r0 && y < cam.H + r0) out.push({ p, x, y, r, edge, w, h: w });
  }
  return out;
}

export class MapView {
  constructor(map) {
    this.map = map;
    this.canvas = null;
    this.places = placesOf(map).sort((a, b) => a.x + a.y - b.x - b.y);   // back to front
  }

  /** The step of the year it shows. */
  setSeason(stage) { this.stage = stage; }

  build() { this.work = this.steps(); while (this.work) this.more(Infinity); }
  /** Work on the next picture for some milliseconds; until it is ready the last one shows. */
  more(ms) { const until = performance.now() + ms; do if (this.work.next().done) { this.work = null; return; } while (performance.now() < until); }
  *steps() {
    const m = this.map, stage = this.stage, img = new ImageData(m.w, m.h); yield* flatRows(m, stage, img.data); const iso = yield* this.isoSteps(img.data), px = this.fresh, canvas = new OffscreenCanvas(m.w, m.h);
    canvas.getContext('2d').putImageData(img, 0, 0); this.canvas = canvas; this.iso = iso; this.px = px; this.made = stage;
  }

  /** The tiles projected like the world (world screen px times q), back to front; cliffs below
   *  a tile get its colour, darker. q: 1/16 (2 px per tile across), 1/32 on the biggest maps. */
  *isoSteps(col) {
    const m = this.map, q = this.q = m.w + m.h > 2048 ? 1 / 32 : 1 / 16;
    this.ox = m.h * TILE; this.oy = TOP;
    const W = Math.ceil((m.w + m.h) * TILE * q) + 2, H = Math.ceil(((m.w + m.h) * TILE / 2 + TOP) * q) + 2;
    const img = new ImageData(W, H), d = new Uint32Array(img.data.buffer), z = (x, y) => m.corner(x, y) * LEVEL_Z;
    const c32 = i => (255 << 24 | col[i * 4 + 2] << 16 | col[i * 4 + 1] << 8 | col[i * 4]) >>> 0;
    const dark = c => (255 << 24 | ((c >> 16 & 255) * 0.7) << 16 | ((c >> 8 & 255) * 0.7) << 8 | (c & 255) * 0.7) >>> 0;
    for (let s = 0; s <= m.w + m.h - 2; s++) {
      if (s % 8 === 7) yield;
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
    const iso = new OffscreenCanvas(W, H); iso.getContext('2d').putImageData(img, 0, 0); this.fresh = { d, W, H }; return iso;
  }

  /** Made ahead, a few milliseconds a picture, so that it is there when land is missing. */
  ready(ms = 3) { if (!this.px) { this.work ||= this.steps(); this.more(ms); } }

  /** Where a frame (corner ox, oy in its pixels, k world px each) has nothing yet, the colours of the map: land that is still being drawn (PLAN §109). */
  under(frame, ox, oy, k) {
    if (!this.px) { if (!this.work) this.work = this.steps(); while (this.work) this.more(Infinity); }
    const { d, W, H } = this.px, { FB, FD } = frame, q = this.q, col = new Int32Array(frame.W);
    for (let x = 0; x < frame.W; x++) { const u = Math.floor(((x + ox) * k + this.ox) * q); col[x] = u < 0 || u >= W ? -1 : u; }
    for (let y = 0, i = 0; y < frame.H; y++) {
      const v = Math.floor(((y + oy) * k + this.oy) * q); if (v < 0 || v >= H) { i += frame.W; continue; }
      for (let x = 0; x < frame.W; x++, i++) if (FD[i] === -Infinity && col[x] >= 0) { const c = d[v * W + col[x]]; if (c) FB[i] = c === SEA ? NEAR_SEA : c; }
    }
  }

  /** Screen px -> tile (fractional), at ground level. */
  toTile(cam, px, py) {
    const [wx, wy] = cam.toWorld(px, py);
    return [(wx + 2 * wy) / 2 / TILE, (2 * wy - wx) / 2 / TILE];
  }

  /** A mark per village (bigger as it grows) and industry, on the land at the middle of its plot. */
  drawPlaces(ctx, cam) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const { p, x, y, r, edge } of marksOf(this.map, cam, this.places)) drawPlace(ctx, p.type, x, y, r, edge);
  }

  /** The map image in the camera's view (any scale); bg fills the screen first. With an outline
   *  of the 1x view the camera came from, at rest in the map view. */
  draw(ctx, cam, bg = '#1c2226') {
    if (!this.canvas) this.build(); else if (this.made !== this.stage) { this.work ||= this.steps(); this.more(4); }      // the year goes on: in slices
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
    pxLine(ctx, corners, GOLD, 2, { closed: true });
  }
}
