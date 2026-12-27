// The track on the map: piece bits per tile and the track's own height at each side midpoint
// it uses, in quarter levels (2 world units), so gradients can be gentler than the land's whole
// levels: easy = 1 quarter per tile (a level over 4 tiles), steep = 2 (a level over 2 tiles).
// Tile (x, y) keeps the heights of its +x side (zE) and +y side (zS); its -x and -y sides are its
// neighbours' slots, so every point has exactly one height per layer. Layer 1 holds the pieces of
// bridges and tunnels (spans.js), which are stored as a list of spans; the layer is rebuilt from
// them. The graph (graph.js) is built from both layers.
import { FLAG } from '../map.js';
import { PIECES, DX, DY, isAxis, piecesOf, layerOf, LAYER0, LAYER1, LAYER } from './bits.js';
import { spanPieces, spanValid } from './spans.js';

export const NONE = 255;            // no height: no piece uses that side
export const QUARTERS = 4;          // height units per terrain level
export const MAX_GRADE = 2;         // quarters per tile along an axis piece (steep)
/** The most a piece may rise: a slanting one is 0.7 tile long, so one quarter on it lies between easy and steep. */
export const maxRise = p => (isAxis(p) ? MAX_GRADE : 1);
export const CLEARANCE = 8;         // quarters between track and a bridge deck over it, or a tunnel under it (2 levels)

/**
 * Can piece p with end heights za, zb lie on one tile with piece q (qa, qb)? null, 'height' or 'grade'. Where they share
 * a side (a switch) they have one height there and stay within two quarters of each other; where they cross in the middle their heights there are at most half a quarter apart. So both may slope.
 */
export function apart(p, za, zb, q, qa, qb) {
  const P = PIECES[p].sides, Q = PIECES[q].sides, s = P.find(v => Q.includes(v)), sloped = za !== zb || qa !== qb;
  if (s === undefined) return Math.abs(za + zb - qa - qb) > (isAxis(p) ? 1 : 4) ? (sloped ? 'grade' : 'height') : null;
  const [pn, pf] = P[0] === s ? [za, zb] : [zb, za], [qn, qf] = Q[0] === s ? [qa, qb] : [qb, qa];
  return pn !== qn ? 'height' : Math.abs(pf - qf) > 2 ? 'grade' : null;
}

export class Track {
  /** @param {import('../map.js').TileMap} map */
  constructor(map) {
    this.map = map; this.w = map.w; this.h = map.h;
    this.bits = new Uint8Array(this.w * this.h);
    this.zE = new Uint8Array(this.w * this.h).fill(NONE);
    this.zS = new Uint8Array(this.w * this.h).fill(NONE);
    this.bits1 = new Uint8Array(this.w * this.h);          // layer 1: bridges and tunnels
    this.zE1 = new Uint8Array(this.w * this.h).fill(NONE);
    this.zS1 = new Uint8Array(this.w * this.h).fill(NONE);
    this.spanOf = new Int32Array(this.w * this.h);         // tile -> id of the span on its layer 1 (0: none)
    this.spans = new Map();                                // id -> span (spans.js)
    this.nextSpan = 1;
    this.listeners = [];
    this.count = 0;                  // pieces on the map
  }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  /** Both layers' bits of a tile (layer 1 shifted up by LAYER). */
  bitsAt(x, y) { if (!this.inside(x, y)) return 0; const t = y * this.w + x; return this.bits[t] | (this.bits1[t] << LAYER); }

  /** Height slot of side s of tile (x, y) on a layer: [array, index, key], or null off the map. */
  slot(x, y, s, layer = 0) {
    if (s === 2) { x -= 1; s = 0; } else if (s === 3) { y -= 1; s = 1; }
    if (!this.inside(x, y)) return null;
    const t = y * this.w + x;
    return [layer ? (s === 0 ? this.zE1 : this.zS1) : (s === 0 ? this.zE : this.zS), t, t * 4 + layer * 2 + s];
  }
  sideZ(x, y, s, layer = 0) { const sl = this.slot(x, y, s, layer); return sl ? sl[0][sl[1]] : NONE; }
  zAt = (x, y, s, layer) => this.sideZ(x, y, s, layer);

  /** Heights of piece p's two ends (in the order of PIECES[p].sides). */
  pieceZ(x, y, p) { const [a, b] = PIECES[p].sides, l = layerOf(p); return [this.sideZ(x, y, a, l), this.sideZ(x, y, b, l)]; }

  /** Is side s of tile (x, y) used by any piece of a layer (in this tile or its neighbour)? */
  sideUsed(x, y, s, layer = 0) {
    const mine = p => layerOf(p) === layer;
    if (piecesOf(this.bitsAt(x, y)).some(p => mine(p) && PIECES[p].sides.includes(s))) return true;
    const o = (s + 2) & 3;
    return piecesOf(this.bitsAt(x + DX[s], y + DY[s])).some(p => mine(p) && PIECES[p].sides.includes(o));
  }

  /** The span on tile (x, y)'s layer 1, or null. */
  spanAt(x, y) { return this.inside(x, y) ? this.spans.get(this.spanOf[y * this.w + x]) || null : null; }

  /** Lowest and highest track height of a layer on a tile ([Infinity, -Infinity] for none). */
  zRange(x, y, layer) {
    let lo = Infinity, hi = -Infinity;
    for (const p of piecesOf(this.bitsAt(x, y))) if (layerOf(p) === layer) for (const z of this.pieceZ(x, y, p)) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
    return [lo, hi];
  }

  /** Why piece p can't go on (x, y) with end heights za, zb; null if it can. */
  whyNot(x, y, p, za, zb) {
    const m = this.map, t = y * this.w + x, l = layerOf(p), bits = this.bitsAt(x, y) & (l ? LAYER1 : LAYER0);
    if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return 'edge';
    if (bits & PIECES[p].bit) return 'exists';
    if (!l && m.flags[t] & FLAG.water) return 'water';
    if (!l && m.flags[t] & FLAG.built && !this.razed?.has(t)) return 'built';
    if (![za, zb].every(z => Number.isInteger(z) && z >= 0 && z < NONE)) return 'height';
    if (Math.abs(za - zb) > maxRise(p)) return 'grade';
    if (l && bits) return 'span';                                           // one span per tile
    const lo = Math.min(za, zb), hi = Math.max(za, zb), [olo, ohi] = this.zRange(x, y, 1 - l);
    if (olo !== Infinity) {                                                 // the other layer: keep clear of it
      const over = l ? this.spanKindAt(x, y, p) : this.spanAt(x, y)?.kind;
      // a bridge (layer 1 above) or a tunnel (layer 1 below) and the ground track on the same tile
      const l1lo = l ? lo : olo, l1hi = l ? hi : ohi, l0lo = l ? olo : lo, l0hi = l ? ohi : hi;
      if (over === 'bridge' ? l0hi > l1lo - CLEARANCE : l0lo < l1hi + CLEARANCE) return 'clearance';
    }
    const [sa, sb] = PIECES[p].sides;
    for (const [s, z] of [[sa, za], [sb, zb]]) { const cur = this.sideZ(x, y, s, l); if (cur !== NONE && cur !== z && this.sideUsed(x, y, s, l)) return 'height'; }
    for (const q of piecesOf(bits)) { const why = apart(p, za, zb, q, ...this.pieceZ(x, y, q)); if (why) return why; }
    return null;
  }

  /** The kind of span a layer-1 piece belongs to while it is being laid ('bridge' unless told). */
  spanKindAt(x, y) { return this.laying?.kind || this.spanAt(x, y)?.kind || 'bridge'; }

  /** Lay piece p (bit index) on (x, y) with end heights za, zb (quarter levels). Throws with the reason. */
  lay(x, y, p, za, zb) {
    const why = this.whyNot(x, y, p, za, zb);
    if (why) throw new Error(`can't lay ${PIECES[p].name} at ${x},${y}: ${why}`);
    const l = layerOf(p), [sa, sb] = PIECES[p].sides, a = this.slot(x, y, sa, l), b = this.slot(x, y, sb, l), t = y * this.w + x;
    a[0][a[1]] = za; b[0][b[1]] = zb;
    if (l) this.bits1[t] |= PIECES[p].bit >> LAYER; else this.bits[t] |= PIECES[p].bit;
    if (!l || this.laying?.kind !== 'tunnel') this.clearScenery(t);       // nothing grows through a bridge deck either
    this.count++;
    this.changed([[x, y]]);
  }

  /** Why span sp can't be laid (its pieces' rules), or null. */
  whyNotSpan(sp) {
    const lay = spanPieces(sp);
    if (!lay) return 'turn';
    this.laying = sp;
    try { for (const q of lay.pieces) { const why = this.whyNot(q.x, q.y, q.p, q.za, q.zb); if (why) return why; } }
    finally { this.laying = null; }
    return null;
  }

  /** Lay a span (spans.js) and its pieces; gives it an id if it has none. Returns the span. */
  addSpan(sp) {
    const why = this.whyNotSpan(sp);
    if (why) throw new Error(`can't lay a ${sp.kind} at ${sp.x},${sp.y}: ${why}`);
    sp = { ...sp, id: sp.id || this.nextSpan };
    this.nextSpan = Math.max(this.nextSpan, sp.id + 1);
    this.spans.set(sp.id, sp);
    this.laying = sp;
    try { for (const q of spanPieces(sp).pieces) { this.spanOf[q.y * this.w + q.x] = sp.id; this.lay(q.x, q.y, q.p, q.za, q.zb); } }
    finally { this.laying = null; }
    return sp;
  }

  /** Take a span and its pieces off. Returns it, or null. */
  removeSpan(id) {
    const sp = this.spans.get(id);
    if (!sp) return null;
    for (const q of spanPieces(sp).pieces) { this.remove(q.x, q.y, q.p); this.spanOf[q.y * this.w + q.x] = 0; }
    this.spans.delete(id);
    return sp;
  }

  /** Track clears the trees and rocks on its tile (they come back from the seed only on a new map). */
  clearScenery(t) { const f = this.map.flags[t]; this.map.setFlags(t % this.w, (t - t % this.w) / this.w, f & ~(FLAG.treeMask | FLAG.rockMask)); }

  /** Give points of the ground track that is there other heights: [[x, y, side, z]]. The caller has checked that it fits. */
  reheight(list) {
    for (const [x, y, s, z] of list) { const sl = this.slot(x, y, s); sl[0][sl[1]] = z; }
    if (list.length) this.changed(list.flatMap(([x, y, s]) => [[x, y], [x + DX[s], y + DY[s]]]));
  }

  /** Take piece p off (x, y); heights of sides nothing uses any more are cleared. */
  remove(x, y, p) {
    const t = y * this.w + x, l = layerOf(p), arr = l ? this.bits1 : this.bits, bit = l ? PIECES[p].bit >> LAYER : PIECES[p].bit;
    if (!(arr[t] & bit)) return false;
    arr[t] &= ~bit;
    this.count--;
    for (const s of PIECES[p].sides) if (!this.sideUsed(x, y, s, l)) { const sl = this.slot(x, y, s, l); sl[0][sl[1]] = NONE; }
    this.changed([[x, y]]);
    return true;
  }

  /** Tell listeners (the graph) which tiles changed, and the map which chunks to redraw. */
  changed(tiles) {
    for (const f of this.listeners) f(tiles);
    for (const [x, y] of tiles) this.map.changed(x - 3, y - 3, x + 3, y + 3);
  }
  onChange(f) { this.listeners.push(f); }

  /** For the save: the spans as plain data, by id. */
  exportSpans() { return [...this.spans.values()].sort((a, b) => a.id - b.id).map(sp => ({ ...sp })); }

  /** Load what exportSpans() wrote (after import()). Throws on damaged data. */
  importSpans(list) {
    if (!Array.isArray(list)) throw new Error('its bridges and tunnels are damaged');
    for (const sp of list) {
      if (!spanValid(sp, this.w, this.h) || this.spans.has(sp.id)) throw new Error('its bridges and tunnels are damaged');
      try { this.addSpan(sp); } catch { throw new Error('its bridges and tunnels are damaged'); }
    }
  }

  /** For the save: [index delta, bits, zE, zS, ...] for every tile with ground track or a height. */
  export() {
    const out = []; let prev = 0;
    for (let t = 0; t < this.bits.length; t++) {
      if (!this.bits[t] && this.zE[t] === NONE && this.zS[t] === NONE) continue;
      out.push(t - prev, this.bits[t], this.zE[t], this.zS[t]); prev = t;
    }
    return out;
  }

  /** Load what export() wrote (into an empty track). Throws on damaged data. */
  import(list) {
    if (!Array.isArray(list) || list.length % 4) throw new Error('its track is damaged');
    let t = 0;
    for (let k = 0; k < list.length; k += 4) {
      t += list[k];
      const [b, e, s] = [list[k + 1], list[k + 2], list[k + 3]];
      if (!Number.isInteger(t) || t < 0 || t >= this.bits.length || ![b, e, s].every(v => Number.isInteger(v) && v >= 0 && v <= 255) || b > 63) throw new Error('its track is damaged');
      this.bits[t] = b; this.zE[t] = e; this.zS[t] = s; this.count += piecesOf(b).length;
      if (b) this.clearScenery(t);
    }
    this.changed([]);
    for (const f of this.listeners) f(null);           // null: rebuild everything
  }

  /** Is there track in the n x n tiles from (x0, y0)? */
  any(x0, y0, n) { for (let y = y0; y < Math.min(this.h, y0 + n); y++) for (let k = y * this.w + x0, e = y * this.w + Math.min(this.w, x0 + n); k < e; k++) if (this.bits[k] | this.bits1[k]) return true; return false; }

  /** The track data for drawing tiles x0..x0+n-1 (and pad around): off-map tiles have none. */
  area(x0, y0, n, pad) {
    const an = n + 2 * pad, N = an * an, bits = new Uint16Array(N), zE = new Uint8Array(N).fill(NONE), zS = new Uint8Array(N).fill(NONE);
    const zE1 = new Uint8Array(N).fill(NONE), zS1 = new Uint8Array(N).fill(NONE), worn = new Uint32Array(N), ids = new Set();
    let any = false;
    for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) {
      const x = x0 - pad + i, y = y0 - pad + j;
      if (!this.inside(x, y)) continue;
      const t = y * this.w + x, k = j * an + i;
      bits[k] = this.bits[t] | (this.bits1[t] << LAYER); zE[k] = this.zE[t]; zS[k] = this.zS[t]; zE1[k] = this.zE1[t]; zS1[k] = this.zS1[t];
      if (bits[k]) { any = true; if (this.looks) worn[k] = this.looks(x, y); }
      if (this.spanOf[t]) ids.add(this.spanOf[t]);
    }
    const spans = [...ids].sort((a, b) => a - b).map(id => ({ ...this.spans.get(id) }));
    return any ? { pad, an, bits, zE, zS, zE1, zS1, worn, made: this.made || 0, spans } : null;
  }

  hash() {
    let h = 2166136261;
    for (const arr of [this.bits, this.zE, this.zS, this.bits1, this.zE1, this.zS1]) for (let i = 0; i < arr.length; i++) if (arr[i] && arr[i] !== NONE) h = Math.imul(h ^ (i * 31 + arr[i]), 16777619);
    const s = JSON.stringify(this.exportSpans());
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
