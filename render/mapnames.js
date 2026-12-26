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
 * blocks: other boxes to keep off, wide(name): half its width, size: the picture's, was: Map id -> the way it lay last time, tried first.
 */
export function placeNames(marks, blocks, wide, { W, H: tall }, was = new Map()) {
  const out = [], all = [...marks, ...blocks];
  for (const m of [...marks].sort((a, b) => b.first - a.first)) {
    if (!m.name) continue; const w = wide(m.name), spots = ways(m, w), last = was.get(m.id), order = [0, 1, 2, 3]; if (last > 0) { order.splice(last, 1); order.unshift(last); }
    for (const k of order) {
      const b = { id: m.id, name: m.name, x: spots[k][0], y: spots[k][1], w: w + PAD, h: H + PAD, way: k, mark: m }; if (b.x - w < 2 || b.x + w > W - 2 || b.y - H < 2 || b.y + H > tall - 2) continue;
      if (all.some(q => q !== m && over(b, q)) || out.some(q => over(b, q))) continue;
      out.push(b); break;
    }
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

  /** plates: the boxes of stations and depots as drawn (RailMap.boxes). */
  draw(ctx, world, cam, plates) {
    this.shown = []; const a = MapNames.alpha(cam.vis); if (a <= 0) return; const served = this.served(world);
    const marks = marksOf(world.map, cam).map(m => { const v = m.p.v, id = v ? `v${v.id}` : `i${m.p.i.id}`; return { ...m, id, name: v ? v.name : m.p.i.name, ink: v ? INK.village : INK.works, first: (served.has(id) ? 10 : 0) + (v ? 1 + (v.level || 0) : 0) }; });
    this.shown = placeNames(marks, plates, n => this.pic(n, INK.village).w, cam, this.was); this.was = new Map(this.shown.map(b => [b.id, b.way]));
    ctx.save(); ctx.globalAlpha = a; for (const b of this.shown) { const { c, w } = this.pic(b.name, b.mark.ink); ctx.drawImage(c, Math.round((b.x - w - 4) / 2) * 2, Math.round((b.y - 12) / 2) * 2); } ctx.restore();
  }

  /** None now: a tap finds none either. */
  hide() { this.shown = []; }

  /** The place whose name was tapped, as a tile [x, y], or null. */
  at(px, py) { const b = this.shown.find(q => Math.abs(px - q.x) <= q.w + 2 && Math.abs(py - q.y) <= q.h + 4); return b ? [b.mark.p.x, b.mark.p.y] : null; }
}
