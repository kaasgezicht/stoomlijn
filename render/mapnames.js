// The names on the map view (Q3, PLAN §114): villages and works, each beside its mark, never over another name, mark or plate. Where
// there is no room those with a station go first, then the larger villages; the others appear on zooming in, up to the 1/4 zoom.
import { RIM } from './marks.js';
import { marksOf } from './mapview.js';
import { catchment } from '../sim/rail/stationnames.js';

const FONT = "18.7px 'Jersey 10', system-ui, sans-serif", H = 7, PAD = 2, GONE = [0.25, 0.4];       // half a line's height; room around it; the scales from which names fade, and are gone
const INK = { village: '#fff6dc', works: '#ffdc8a' };

/** The ways a name of half width w can lie by mark b: right, left, below, above. */
const ways = (b, w) => [[b.x + b.w + 4 + w, b.y], [b.x - b.w - 4 - w, b.y], [b.x, b.y + b.h + 3 + H], [b.x, b.y - b.h - 3 - H]];
const over = (a, b) => Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;

/**
 * Which names fit, and where: [{ id, name, x, y (its middle), w, h (half its size) }]. marks: [{ x, y, w, h, id, name, first (higher: before others) }],
 * blocks: other boxes to keep off, wide(name): half its width, size: the picture's, was: Map id -> the way it lay last time, tried first,
 * crosses(box): does something lie there that is better left in sight (the railway)? Only a mark with `keep` (it has a station) has its name over that, if there is no other room.
 */
export function placeNames(marks, blocks, wide, { W, H: tall }, was = new Map(), crosses = () => false) {
  const out = [], all = [...marks, ...blocks];
  for (const m of [...marks].sort((a, b) => b.first - a.first)) {
    if (!m.name) continue; const w = wide(m.name), last = was.get(m.id), fits = [];
    ways(m, w).forEach(([x, y], way) => {
      const b = { id: m.id, name: m.name, x, y, w: w + PAD, h: H + PAD, way, mark: m }; if (x - w < 2 || x + w > W - 2 || y - H < 2 || y + H > tall - 2) return;
      if (!all.some(q => q !== m && over(b, q)) && !out.some(q => over(b, q))) fits.push(b);
    });
    const best = fits.map(b => [(crosses(b) ? 10 : 0) + (b.way === last ? -1 : b.way), b]).sort((a, b) => a[0] - b[0])[0];
    if (best && (best[0] < 9 || m.keep)) out.push(best[1]);
  }
  return out;
}

export class MapNames {
  constructor() { this.pics = new Map(); this.was = new Map(); this.shown = []; }

  /** How strong the names are at a scale. */
  static alpha(vis) { return Math.max(0, Math.min(1, (GONE[1] - vis) / (GONE[1] - GONE[0]))); }

  /** A name with its dark edge as a picture, kept. */
  pic(name, ink) {
    const key = ink + name; let p = this.pics.get(key);
    if (!p) {
      if (this.pics.size > 600) this.pics.clear();
      const c = new OffscreenCanvas(2, 2); let g = c.getContext('2d'); g.font = FONT; const w = Math.ceil(g.measureText(name).width / 2); c.width = 2 * w + 8; c.height = 24; g = c.getContext('2d');
      g.font = FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = RIM; for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) if (dx || dy) g.fillText(name, 4 + dx, 12 + dy);
      g.fillStyle = ink; g.fillText(name, 4, 12); this.pics.set(key, p = { c, w });
    }
    return p;
  }

  /** The ids of the villages and works with a station ('v3', 'i2'); worked out again when the stations change. */
  served(world) {
    const st = [...world.stations.list.values()], key = st.map(s => [s.id, s.x, s.y, s.len, s.tracks.length]).join();
    if (this.world !== world || this.key !== key) { this.world = world; this.key = key; this.ids = new Set(st.flatMap(s => { const c = catchment(world, s); return s.ind >= 0 ? [`i${s.ind}`] : c.villages.map(v => `v${v.id}`); })); }
    return this.ids;
  }

  /** rails: the RailMap, with the boxes of stations and depots as drawn and its lines; covered: boxes of what lies over the picture (buttons). */
  draw(ctx, world, cam, rails, covered = []) {
    this.shown = []; const a = MapNames.alpha(cam.vis); if (a <= 0) return; const served = this.served(world);
    const marks = marksOf(world.map, cam).map(m => { const v = m.p.v, id = v ? `v${v.id}` : `i${m.p.i.id}`; return { ...m, id, name: v ? v.name : m.p.i.name, ink: v ? INK.village : INK.works, keep: served.has(id), first: (served.has(id) ? 10 : 0) + (v ? 1 + (v.level || 0) : 0) }; });
    const at = [cam.x, cam.y, cam.vis, cam.W, cam.H, world.graph.version, rails.boxes.length, marks.length, ...marks.map(m => m.first), ...covered.flatMap(b => [b.x, b.y, b.w, b.h])].join();
    if (this.at0 !== at || this.of !== world) { this.at0 = at; this.of = world; this.placed = placeNames(marks, [...rails.boxes, ...covered], n => this.pic(n, INK.village).w, cam, this.was, b => rails.crosses(b)); }
    this.shown = this.placed; this.was = new Map(this.shown.map(b => [b.id, b.way]));
    ctx.save(); ctx.globalAlpha = a; for (const b of this.shown) { const { c, w } = this.pic(b.name, b.mark.ink); ctx.drawImage(c, Math.round((b.x - w - 4) / 2) * 2, Math.round((b.y - 12) / 2) * 2); } ctx.restore();
  }

  /** None now: a tap finds none either. */
  hide() { this.shown = []; }

  /** The place whose name was tapped, as a tile [x, y], or null. */
  at(px, py) { const b = this.shown.find(q => Math.abs(px - q.x) <= q.w + 2 && Math.abs(py - q.y) <= q.h + 4); return b ? [b.mark.p.x, b.mark.p.y] : null; }
}
