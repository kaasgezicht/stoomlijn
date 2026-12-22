// The track graph, derived from the track bits (PLAN §4.1). Points are side midpoints. A point
// where every meeting end continues into exactly one other end is a pass point (plain track, or
// a diamond crossing); any other point is a node: 'end' (buffer stop), 'switch' (three ends, one
// of them splits) or 'junction' (anything bigger). A ring of track with no node gets a 'loop' node
// at its smallest point id. Edges run between nodes and know their pieces, length (tiles), rise
// (quarter levels, b minus a), steepest grade (quarters per tile) and speed limit (km/h).
// Updates are incremental: only edges near changed tiles are traced again.
// Ends at one point but at different heights (a bridge deck over track) are different points:
// the group with ground (layer-0) ends keeps the point's id, a group of layer-1 ends only gets
// id + sky (sky = 2 w h, past every ground point id).
import { PIECES, DX, DY, otherSide, headingOut, turn, piecesOf, endsAt, partnersAt, pointId } from './bits.js';

export const WIDE_KMH = 80, TIGHT_KMH = 40, SWITCH_KMH = 40, BUFFER_KMH = 15;
export const TIGHT_GAP = 1;         // two bends this close (tiles along the track) make both tight

export class TrackGraph {
  /** @param {import('./track.js').Track} track */
  constructor(track) {
    this.track = track; this.w = track.w; this.sky = 2 * track.w * track.h;
    this.nodes = new Map();          // point id -> { id, kind, ends: [{x, y, p, s, h}], partners }
    this.edges = new Map();          // edge id -> edge (see trace)
    this.pieceEdge = new Map();      // piece key -> edge id
    this.pointEdges = new Map();     // point id -> Set of edge ids touching or passing it
    this.seen = new Map();           // points worked out before: (tile * 4 + side) -> points(), until a tile there changes
    this.at = new Map();             // piece key -> { e (its edge), k (which of its pieces), off (tiles from its start) }
    this.nextId = 1; this.version = 0;    // version: counts changes (routes are planned again)
    track.onChange(tiles => (tiles ? this.update(tiles) : this.rebuild()));
    this.rebuild();
  }

  pieceKey(x, y, p) { return (y * this.w + x) * 12 + p; }
  bitsAt = (x, y) => this.track.bitsAt(x, y);

  /** The points at side s of tile (x, y), one per height: [{ id, ends, partners, pass, kind }]. */
  points(x, y, s) {
    const k = (y * this.w + x) * 4 + s, inside = this.track.inside(x, y);
    let pts = inside && this.seen.get(k);
    if (!pts) { pts = this.work(x, y, s); if (inside) this.seen.set(k, pts); }
    return pts;
  }
  work(x, y, s) {
    const all = endsAt(this.bitsAt, x, y, s, this.track.zAt), base = pointId(this.w, x, y, s), out = [];
    for (const z of new Set(all.map(e => e.z))) {
      const ends = all.filter(e => e.z === z), partners = partnersAt(ends);
      const pass = ends.length >= 2 && partners.every(ps => ps.length === 1);
      let kind = null;
      if (!pass && ends.length) {
        if (ends.length === 1 || partners.every(ps => ps.length === 0)) kind = 'end';
        else if (ends.length === 3 && partners.some(ps => ps.length >= 2)) kind = 'switch';
        else kind = 'junction';
      }
      out.push({ id: ends.some(e => PIECES[e.p].layer === 0) ? base : base + this.sky, ends, partners, pass, kind });
    }
    return out;
  }

  /** The point that piece (x, y, p)'s end at side s belongs to (an empty one if the piece is gone). */
  point(x, y, s, p = null) {
    const pts = this.points(x, y, s);
    for (const pt of pts) { if (p === null) return pt; for (const e of pt.ends) if (e.p === p && e.x === x && e.y === y) return pt; }
    return { id: pointId(this.w, x, y, s), ends: [], partners: [], pass: false, kind: null };
  }

  /** Id of the point at piece (x, y, p)'s end at side s. */
  pid(x, y, p, s) { return this.point(x, y, s, p).id; }

  rebuild() {
    this.version++;
    this.nodes.clear(); this.edges.clear(); this.pieceEdge.clear(); this.at.clear(); this.seen.clear(); this.pointEdges.clear();
    const t = this.track, all = [];
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
      const b = this.bitsAt(x, y);
      if (!b) continue;
      for (let s = 0; s < 2; s++) this.classify(x, y, s);
      for (const s of [2, 3]) if ((x === 0 && s === 2) || (y === 0 && s === 3) || !this.bitsAt(x + DX[s], y + DY[s])) this.classify(x, y, s);
      for (const p of piecesOf(b)) all.push([x, y, p]);
    }
    this.traceAll(all);
  }

  /** Tiles changed: drop the edges near them, re-classify their points, trace again. */
  update(tiles) {
    const redo = [], seen = new Set();
    this.version++;
    for (const [x, y] of tiles) for (let s = 0; s < 4; s++) { this.seen.delete((y * this.w + x) * 4 + s); this.seen.delete(((y + DY[s]) * this.w + x + DX[s]) * 4 + ((s + 2) & 3)); }
    for (const [x, y] of tiles) for (let s = 0; s < 4; s++) {
      const id = pointId(this.w, x, y, s);
      if (seen.has(id)) continue;
      seen.add(id);
      for (const i of [id, id + this.sky]) for (const e of [...(this.pointEdges.get(i) || [])]) redo.push(...this.dropEdge(e));
      this.classify(x, y, s);
      for (const p of piecesOf(this.bitsAt(x, y))) redo.push([x, y, p]);
    }
    this.traceAll(redo.filter(([x, y, p]) => this.bitsAt(x, y) & PIECES[p].bit));
  }

  classify(x, y, s) {
    const id = pointId(this.w, x, y, s), pts = this.points(x, y, s);
    for (const i of [id, id + this.sky]) if (!pts.some(pt => pt.id === i && pt.kind)) this.nodes.delete(i);
    for (const pt of pts) if (pt.kind) this.nodes.set(pt.id, { id: pt.id, kind: pt.kind, x, y, s, ends: pt.ends, partners: pt.partners });
  }

  /** Remove an edge; returns its pieces so they can be traced again. */
  dropEdge(id) {
    const e = this.edges.get(id);
    if (!e) return [];
    this.edges.delete(id);
    for (const [x, y, p] of e.pieces) { const k = this.pieceKey(x, y, p); this.pieceEdge.delete(k); this.at.delete(k); }
    for (const pt of e.points) this.pointEdges.get(pt)?.delete(id);
    if (e.loop) this.nodes.delete(e.a);
    return e.pieces.map(([x, y, p]) => [x, y, p]);
  }

  traceAll(pieces) {
    for (const [x, y, p] of pieces) if (!this.pieceEdge.has(this.pieceKey(x, y, p))) this.traceThrough(x, y, p);
  }

  /** From piece end (x, y, p) leaving through side s: the end it runs into, or null at a node. */
  next(x, y, p, s) {
    const pt = this.point(x, y, s, p);
    if (!pt.pass) return null;
    const i = pt.ends.findIndex(e => e.x === x && e.y === y && e.p === p), j = pt.partners[i][0];
    return pt.ends[j];
  }

  /** Find the edge through piece p of (x, y) and add it. */
  traceThrough(x, y, p) {
    // walk backwards to a node (or all the way round a ring)
    let cx = x, cy = y, cp = p, back = PIECES[p].sides[0], loop = false;
    for (;;) {
      const n = this.next(cx, cy, cp, back);
      if (!n) break;
      [cx, cy, cp] = [n.x, n.y, n.p]; back = otherSide(cp, n.s);
      if (cx === x && cy === y && cp === p) { loop = true; break; }
    }
    if (loop) {                      // start the ring at its smallest point id
      let best = null;
      this.walk(cx, cy, cp, back, (px, py, pp, sIn) => {
        const id = this.pid(px, py, pp, sIn);
        if (!best || id < best.id) best = { id, x: px, y: py, p: pp, s: sIn };
      }, true);
      [cx, cy, cp, back] = [best.x, best.y, best.p, best.s];
      const n = this.point(cx, cy, back, cp);
      this.nodes.set(best.id, { id: best.id, kind: 'loop', x: cx, y: cy, s: back, ends: n.ends, partners: n.partners });
    }
    this.addEdge(cx, cy, cp, back, loop);
  }

  /** Visit pieces from (x, y, p) entering through sIn until a node; f(x, y, p, sIn). Returns the last exit. */
  walk(x, y, p, sIn, f, ring = false) {
    const x0 = x, y0 = y, p0 = p;
    for (;;) {
      f(x, y, p, sIn);
      const out = otherSide(p, sIn), n = this.next(x, y, p, out);
      if (!n || (ring && n.x === x0 && n.y === y0 && n.p === p0)) return { x, y, p, s: out };
      if (!ring && this.nodes.get(this.pid(x, y, p, out))?.kind === 'loop') return { x, y, p, s: out };
      [x, y, p, sIn] = [n.x, n.y, n.p, n.s];
    }
  }

  addEdge(x, y, p, sIn, loop) {
    const t = this.track, pieces = [], heads = [], points = new Set();
    let len = 0, grade = 0;
    const last = this.walk(x, y, p, sIn, (px, py, pp, si) => {
      const so = otherSide(pp, si), l = PIECES[pp].layer, za = t.sideZ(px, py, si, l), zb = t.sideZ(px, py, so, l);
      pieces.push([px, py, pp, si]); heads.push(headingOut(pp, so));
      len += PIECES[pp].len; grade = Math.max(grade, Math.abs(zb - za));
      points.add(this.pid(px, py, pp, si)); points.add(this.pid(px, py, pp, so));
    }, loop);
    const a = this.pid(x, y, p, sIn), b = this.pid(last.x, last.y, last.p, last.s);
    const rise = t.sideZ(last.x, last.y, last.s, PIECES[last.p].layer) - t.sideZ(x, y, sIn, PIECES[p].layer);
    const id = this.nextId++;
    const e = { id, a, b, loop, pieces, points: [...points], len, rise, grade, vmax: this.speed(pieces, heads, len, loop, x, y, p, sIn, last) };
    this.edges.set(id, e);
    let off = 0;
    pieces.forEach(([px, py, pp], k) => { const key = this.pieceKey(px, py, pp); this.pieceEdge.set(key, id); this.at.set(key, { e, k, off }); off += PIECES[pp].len; });
    for (const pt of points) { if (!this.pointEdges.has(pt)) this.pointEdges.set(pt, new Set()); this.pointEdges.get(pt).add(id); }
  }

  /** Speed limit: bends (wide 80, tight 40 when another bend is within TIGHT_GAP). */
  speed(pieces, heads, len, loop, x, y, p, sIn, last) {
    let v = Infinity;
    const bends = [];
    let at = 0;
    for (let i = 1; i < pieces.length; i++) { at += PIECES[pieces[i - 1][2]].len; if (heads[i] !== heads[i - 1]) bends.push(at); }
    if (loop && pieces.length > 1 && heads[0] !== heads[heads.length - 1]) bends.push(0);
    for (const b of bends) {
      const tight = bends.some(c => c !== b && Math.min(Math.abs(c - b), loop ? len - Math.abs(c - b) : Infinity) <= TIGHT_GAP + 1e-9);
      v = Math.min(v, tight ? TIGHT_KMH : WIDE_KMH);
    }
    // switches: no limit on the edge; a train is held to SWITCH_KMH where it turns off the straight
    // (sim/rail/trains.js turnLimit), so the speed depends on the way actually taken (D2)
    return v;
  }

  /** Does the end of piece (x, y, p) at side s leave a switch on its bending branch? */
  branchBends(x, y, p, s) {
    const n = this.nodes.get(this.pid(x, y, p, s));
    if (!n || n.kind === 'end' || n.kind === 'loop') return false;
    const i = n.ends.findIndex(e => e.x === x && e.y === y && e.p === p);
    if (i < 0) return false;
    const ps = n.partners[i];
    return ps.length === 1 && turn(n.ends[i].h, (n.ends[ps[0]].h + 4) % 8) !== 0;
  }

  /** Tiles where two pieces cross inside the tile (X and Y): a flat crossing. */
  crossings() {
    const out = [];
    this.track.bits.forEach((b, t) => { if ((b & 3) === 3) out.push([t % this.w, Math.floor(t / this.w)]); });
    return out;
  }

  /** Order-free description for tests: equal graphs give equal strings. */
  canonical() {
    const nodes = [...this.nodes.values()].map(n => `${n.id}:${n.kind}`).sort();
    const edges = [...this.edges.values()].map(e => {
      const f = e.pieces.map(([x, y, p]) => `${x},${y},${p}`), r = [...f].reverse();
      const fwd = e.loop || f.join() <= r.join();
      const ps = e.loop ? [...f].sort().join(' ') : (fwd ? f : r).join(' ');
      const ends = e.loop ? `${e.a}` : fwd ? `${e.a}>${e.b}` : `${e.b}>${e.a}`;
      return `${ends} len=${e.len.toFixed(3)} rise=${e.loop ? 0 : fwd ? e.rise : -e.rise} g=${e.grade} v=${e.vmax} [${ps}]`;
    }).sort();
    return [...nodes, ...edges].join('\n');
  }
}
