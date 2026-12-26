// The railway on the map view (PLAN §113): all track as pale lines with a dark edge, tunnels dashed, stations and depots as small
// plates, trains as arrows. The lines lie on a picture of their own, made again only when the view or the track changes; the rest is drawn every time.
import { pxLine, pxEdge, pxArrow, GOLD, RIM } from './marks.js';
import { PIECES, MID, otherSide } from '../sim/track/bits.js';
import { TILE } from '../sim/map.js';
import { toScreen } from './ghost.js';
import { marksOf } from './mapview.js';
import { drawPlace } from './places.js';

export const RAIL = '#fff4d6', STATION = '#2f6fd0', DEPOT = '#a8562a', TRAIN = '#28d0ff', COACH = '#1c8fb0';
const FLAT = 3, DASH = [6, 4], CROWD = 60, NEAR = 20, SIZE = { station: [4, 2], depot: [2, 2] };      // world px a line may differ from the track; a tunnel's dashes; from how many stations on they are drawn smaller; a tap's reach; half a plate (screen px)

/** An edge of the graph as [{ pts: [[X, Y, Z], ...], tunnel }]: only the points where it bends, or the slope changes. */
export function linesOf(track, e) {
  const out = []; let run = null, pts = [];
  const close = () => { if (run) run.pts = thin(pts); };
  for (const [x, y, p, s] of e.pieces) {
    const l = PIECES[p].layer, tunnel = !!l && track.spanKindAt(x, y, p) === 'tunnel', at = q => [(x + MID[q][0]) * TILE, (y + MID[q][1]) * TILE, track.sideZ(x, y, q, l) * 2 + 3];
    if (!run || run.tunnel !== tunnel) { close(); run = { tunnel, pts: null }; out.push(run); pts = [at(s)]; }
    pts.push(at(otherSide(p, s)));
  }
  close(); return out;
}
/** Leave out the points that a straight line through the others passes anyway. */
function thin(pts) {
  const out = [pts[0]]; let from = 0;
  const straight = (a, b) => { const [A, B] = [pts[a], pts[b]]; for (let i = a + 1; i < b; i++) { const f = (i - a) / (b - a); if ([0, 1, 2].some(k => Math.abs(A[k] + (B[k] - A[k]) * f - pts[i][k]) > FLAT)) return false; } return true; };
  for (let i = 2; i < pts.length; i++) if (i - from > 64 || !straight(from, i)) { from = i - 1; out.push(pts[from]); }
  out.push(pts[pts.length - 1]); return out;
}

export class RailMap {
  constructor() { this.known = new WeakMap(); this.spots = this.boxes = this.segs = []; this.key = ''; this.canvas = null; this.times = 0; }

  /** Not on the map: the picture's room is given back. */
  drop() { this.canvas = null; this.key = ''; this.spots = this.boxes = this.segs = []; }

  /** The lines of the whole network on the picture. */
  paint(ctx, world, cam) {
    const plain = [], under = []; this.segs = [];
    for (const e of world.graph.edges.values()) {
      let ls = this.known.get(e); if (!ls) this.known.set(e, ls = linesOf(world.track, e));
      for (const l of ls) {
        const pts = l.pts.map(p => toScreen(cam, ...p)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 > -8 && y1 > -8 && x0 < cam.W + 8 && y0 < cam.H + 8) { (l.tunnel ? under : plain).push(pts); for (let i = 1; i < pts.length; i++) this.segs.push([...pts[i - 1], ...pts[i]]); }
      }
    }
    for (const p of under) pxEdge(ctx, p, 2); for (const p of under) pxLine(ctx, p, RAIL, 2, { dash: DASH });
    for (const p of plain) pxEdge(ctx, p, 2); for (const p of plain) pxLine(ctx, p, RAIL, 2);
  }

  /** ctx has the strength already with which the map shows. */
  lines(ctx, world, cam) {
    const key = [world.graph.version, cam.x, cam.y, cam.vis, cam.W, cam.H].join();
    if (this.key !== key || this.world !== world || !this.canvas) {
      if (this.canvas?.width !== cam.W || this.canvas.height !== cam.H) this.canvas = new OffscreenCanvas(cam.W, cam.H);
      const c = this.canvas.getContext('2d'); c.clearRect(0, 0, cam.W, cam.H); this.paint(c, world, cam); this.key = key; this.world = world; this.times++;
    }
    ctx.drawImage(this.canvas, 0, 0);
  }

  draw(ctx, world, cam) {
    const st = world.stations; this.spots = this.boxes = []; if (!world.graph.edges.size) this.segs = []; if (!world.graph.edges.size) return;
    this.lines(ctx, world, cam); const marks = marksOf(world.map, cam); for (const m of marks) drawPlace(ctx, m.p.type, m.x, m.y, m.r, m.edge);      // again, over the lines
    const small = st.list.size > CROWD, box = (kind, id, p) => { const [w, h] = SIZE[kind].map(v => v + (small ? 2 : 4)); return { kind, id, w, h, x: p[0], y: p[1] }; };
    const S = [...st.list.values()].map(s => box('station', s.id, toScreen(cam, ...middle(world, s)))).filter(b => seen(b, cam));
    const D = [...st.depots.values()].map(d => box('depot', d.id, toScreen(cam, (d.x + 0.5) * TILE, (d.y + 0.5) * TILE, world.track.pieceZ(d.x, d.y, d.p)[0] * 2 + 3))).filter(b => seen(b, cam));
    for (const b of S) for (const m of marks) aside(b, m);
    for (const b of D) { for (const m of marks) aside(b, m); if (!small) for (const s of S) aside(b, s); }
    for (const b of D) plate(ctx, 'depot', b.x, b.y, small); for (const b of S) plate(ctx, 'station', b.x, b.y, small);
    this.spots = S; this.boxes = [...S, ...D];
  }

  /** Does a line run through box b (its middle, half its size)? */
  crosses(b) {
    return this.segs.some(([x0, y0, x1, y1]) => {
      let a = 0, z = 1; for (const [p, d, m, h] of [[x0, x1 - x0, b.x, b.w], [y0, y1 - y0, b.y, b.h]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p - m) > h) return false; continue; } const u = (m - h - p) / d, v = (m + h - p) / d; a = Math.max(a, Math.min(u, v)); z = Math.min(z, Math.max(u, v)); }
      return a <= z;
    });
  }

  /** The station whose plate is at (px, py) or close by, as it was drawn last. */
  stationAt(px, py) { let best = null, d0 = NEAR; for (const b of this.spots) { const d = Math.hypot(b.x - px, b.y - py); if (d < d0) { d0 = d; best = b.id; } } return best; }
}

const seen = (b, cam) => b.x > -20 && b.y > -20 && b.x < cam.W + 20 && b.y < cam.H + 20;
/** Move box b (its middle, half its size) off box m, the shortest way: a station lies so near its village that one mark would hide the other. */
export function aside(b, m) {
  const dx = b.x - m.x, dy = b.y - m.y, ox = b.w + m.w - Math.abs(dx), oy = b.h + m.h - Math.abs(dy); if (ox <= 0 || oy <= 0) return;
  if (ox < oy) b.x += dx < 0 ? -ox : ox; else b.y += dy < 0 ? -oy : oy;
}

/** The middle of a station's platforms (world units). */
export function middle(world, s) {
  const st = world.stations, t = s.tracks.map(o => st.tiles(s, o)), a = t[0][0], b = t.at(-1).at(-1);
  return [(a[0] + b[0] + 1) / 2 * TILE, (a[1] + b[1] + 1) / 2 * TILE, world.track.pieceZ(a[0], a[1], s.axis)[0] * 2 + 3];
}

/** A plate on the grid of 2 px: a station wide and blue with a pale edge, a depot small and brown. small: without the pale edge. */
export function plate(ctx, kind, x, y, small = false) {
  const [w, h] = SIZE[kind], X = Math.round(x / 2) * 2, Y = Math.round(y / 2) * 2, fill = kind === 'station' ? STATION : DEPOT;
  for (const [m, c] of small ? [[2, RIM], [0, fill]] : [[4, RIM], [2, RAIL], [0, fill]]) { ctx.fillStyle = c; ctx.fillRect(X - w - m, Y - h - m, 2 * (w + m), 2 * (h + m)); }
}

/** A train too small to be seen: an arrow the way it goes (ux, uy: that way on the screen). */
export function trainMark(ctx, x, y, ux, uy, selected) { const l = Math.hypot(ux, uy) || 1; pxArrow(ctx, x, y, ux / l, uy / l, 7, selected ? GOLD : TRAIN); }
