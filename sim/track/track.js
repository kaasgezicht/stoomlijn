// The track on the map: piece bits per tile and the track's own height at each side midpoint
// it uses, in quarter levels (2 world units), so gradients can be gentler than the land's whole
// levels: easy = 1 quarter per tile (a level over 4 tiles), steep = 2 (a level over 2 tiles).
// Tile (x, y) keeps the heights of its +x side (zE) and +y side (zS); its -x and -y sides are its
// neighbours' slots, so every point has exactly one height. The graph (graph.js) is built from this.
import { FLAG } from '../map.js';
import { PIECES, DX, DY, isAxis, piecesOf } from './bits.js';

export const NONE = 255;            // no height: no piece uses that side
export const QUARTERS = 4;          // height units per terrain level
export const MAX_GRADE = 2;         // quarters per tile along an axis piece (steep)

export class Track {
  /** @param {import('../map.js').TileMap} map */
  constructor(map) {
    this.map = map; this.w = map.w; this.h = map.h;
    this.bits = new Uint8Array(this.w * this.h);
    this.zE = new Uint8Array(this.w * this.h).fill(NONE);
    this.zS = new Uint8Array(this.w * this.h).fill(NONE);
    this.listeners = [];
    this.count = 0;                  // pieces on the map
  }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  bitsAt(x, y) { return this.inside(x, y) ? this.bits[y * this.w + x] : 0; }

  /** Height slot of side s of tile (x, y): [array, index], or null off the map. */
  slot(x, y, s) {
    if (s === 2) { x -= 1; s = 0; } else if (s === 3) { y -= 1; s = 1; }
    if (!this.inside(x, y)) return null;
    return [s === 0 ? this.zE : this.zS, y * this.w + x];
  }
  sideZ(x, y, s) { const sl = this.slot(x, y, s); return sl ? sl[0][sl[1]] : NONE; }

  /** Heights of piece p's two ends (in the order of PIECES[p].sides). */
  pieceZ(x, y, p) { const [a, b] = PIECES[p].sides; return [this.sideZ(x, y, a), this.sideZ(x, y, b)]; }

  /** Is side s of tile (x, y) used by any piece (in this tile or its neighbour)? */
  sideUsed(x, y, s) {
    if (piecesOf(this.bitsAt(x, y)).some(p => PIECES[p].sides.includes(s))) return true;
    const o = (s + 2) & 3;
    return piecesOf(this.bitsAt(x + DX[s], y + DY[s])).some(p => PIECES[p].sides.includes(o));
  }

  /** Why piece p can't go on (x, y) with end heights za, zb; null if it can. */
  whyNot(x, y, p, za, zb) {
    const m = this.map, t = y * this.w + x, bits = this.bitsAt(x, y);
    if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return 'edge';
    if (bits & PIECES[p].bit) return 'exists';
    if (m.flags[t] & FLAG.water) return 'water';
    if (m.flags[t] & FLAG.built) return 'built';
    if (![za, zb].every(z => Number.isInteger(z) && z >= 0 && z < NONE)) return 'height';
    if (!isAxis(p) && za !== zb) return 'grade';
    if (Math.abs(za - zb) > MAX_GRADE) return 'grade';
    const others = piecesOf(bits);
    if (others.length && za !== zb) return 'grade';                         // switches and crossings lie level
    if (others.some(q => { const [a, b] = this.pieceZ(x, y, q); return a !== b; })) return 'grade';
    const [sa, sb] = PIECES[p].sides;
    for (const [s, z] of [[sa, za], [sb, zb]]) { const cur = this.sideZ(x, y, s); if (cur !== NONE && cur !== z && this.sideUsed(x, y, s)) return 'height'; }
    const level = others.length ? this.pieceZ(x, y, others[0])[0] : null;
    if (level !== null && level !== za) return 'height';
    return null;
  }

  /** Lay piece p (bit index) on (x, y) with end heights za, zb (quarter levels). Throws with the reason. */
  lay(x, y, p, za, zb) {
    const why = this.whyNot(x, y, p, za, zb);
    if (why) throw new Error(`can't lay ${PIECES[p].name} at ${x},${y}: ${why}`);
    const [sa, sb] = PIECES[p].sides, a = this.slot(x, y, sa), b = this.slot(x, y, sb);
    a[0][a[1]] = za; b[0][b[1]] = zb;
    this.bits[y * this.w + x] |= PIECES[p].bit;
    this.clearScenery(y * this.w + x);
    this.count++;
    this.changed([[x, y]]);
  }

  /** Track clears the trees and rocks on its tile (they come back from the seed only on a new map). */
  clearScenery(t) { const f = this.map.flags[t]; this.map.setFlags(t % this.w, (t - t % this.w) / this.w, f & ~(FLAG.treeMask | FLAG.rockMask)); }

  /** Take piece p off (x, y); heights of sides nothing uses any more are cleared. */
  remove(x, y, p) {
    const t = y * this.w + x;
    if (!(this.bits[t] & PIECES[p].bit)) return false;
    this.bits[t] &= ~PIECES[p].bit;
    this.count--;
    for (const s of PIECES[p].sides) if (!this.sideUsed(x, y, s)) { const sl = this.slot(x, y, s); sl[0][sl[1]] = NONE; }
    this.changed([[x, y]]);
    return true;
  }

  /** Tell listeners (the graph) which tiles changed, and the map which chunks to redraw. */
  changed(tiles) {
    for (const f of this.listeners) f(tiles);
    for (const [x, y] of tiles) this.map.changed(x - 3, y - 3, x + 3, y + 3);
  }
  onChange(f) { this.listeners.push(f); }

  /** For the save: [index delta, bits, zE, zS, ...] for every tile with track or a height. */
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

  /** The track data for drawing tiles x0..x0+n-1 (and pad around): off-map tiles have none. */
  area(x0, y0, n, pad) {
    const an = n + 2 * pad, bits = new Uint8Array(an * an), zE = new Uint8Array(an * an).fill(NONE), zS = new Uint8Array(an * an).fill(NONE);
    let any = false;
    for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) {
      const x = x0 - pad + i, y = y0 - pad + j;
      if (!this.inside(x, y)) continue;
      const t = y * this.w + x, k = j * an + i;
      bits[k] = this.bits[t]; zE[k] = this.zE[t]; zS[k] = this.zS[t];
      if (bits[k]) any = true;
    }
    return any ? { pad, an, bits, zE, zS } : null;
  }

  hash() {
    let h = 2166136261;
    for (const arr of [this.bits, this.zE, this.zS]) for (let i = 0; i < arr.length; i++) if (arr[i] && arr[i] !== NONE) h = Math.imul(h ^ (i * 31 + arr[i]), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
