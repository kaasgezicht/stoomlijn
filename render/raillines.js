// Rails seen through trees and buildings while track is being built (PLAN §82.3): where something stands in front of a rail,
// the rail shows through it as a thin line. Which pixels those are is worked out once the land and all that stands still is
// drawn; they are painted when the light of the hour is on the picture, so they are as clear by night. What moves in front
// (a train, a crane) covers them. Pure JS (no canvas).
import { TILE } from '../sim/map.js';
import { MEASURE, curveOf } from './track.js';
import { AS_IS } from './sunlight/lamps.js';

const LINE = 0xffc8f2ff, RIM = 0xff2a1c14;           // ABGR: warm white, and the dark above and under it
const GAP = 8;                                       // depth by which something must lie nearer: not the track's own stones
const N = 48, FEW = 3;                               // points along a piece; ms a frame for chunks not seen before
const { BED, GAUGE, RAIL_UP } = MEASURE;
/** The tools that work on rails; Land is not one. */
const TOOLS = new Set(['pieces', 'draw', 'route', 'template', 'halt', 'station', 'wood', 'bulk', 'depot', 'signals', 'demolish']);

/** Are the lines wanted: with this tool in hand, or null, and these settings? */
export const linesWanted = (settings, tool) => !!settings.railLines && TOOLS.has(tool);

/** The points [X, Y, Z] of a piece's middle and of its two rails, in world units. */
function pointsOf({ q, X, Y }) {
  const { pts, acc } = curveOf(q, N), out = [0, -GAUGE, GAUGE].map(() => new Float32Array((N + 1) * 3));
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (a[1] - b[1]) / l, ny = (b[0] - a[0]) / l, z = q.za + (q.zb - q.za) * acc[i] / acc[N] + BED + RAIL_UP;
    [0, -GAUGE, GAUGE].forEach((g, k) => out[k].set([X + pts[i][0] + nx * g, Y + pts[i][1] + ny * g, z], i * 3));
  }
  return out;
}

export class RailLines {
  /** track: the FineTrack, which knows the pieces of a chunk. */
  constructor(map, track) {
    this.track = track; this.on = false; this.chunks = new Map(); this.n = this.all = 0; this.at = new Int32Array(4096); this.deep = new Float32Array(4096);
    map.onChange((x0, y0, x1, y1) => { for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) this.chunks.delete(`${x},${y}`); });
  }

  /** Find the hidden pixels of the rails in `frame` (S pixels a unit, its corner at pixel ox, oy) over the chunks [[cx, cy], ...].
   *  Returns how many chunks must wait for the next frame. */
  find(frame, S, ox, oy, chunks, clock = () => performance.now()) {
    const { W, H, FD } = frame, far = S < 1, size = S > 2 ? 3 : S > 1 ? 2 : 1, back = size >> 1, step = far ? Math.round(1 / S) : 1, edge = 2 * TILE * S, t0 = clock(); let waiting = 0; this.n = 0;
    for (const [cx, cy] of chunks) {
      const key = `${cx},${cy}`; let list = this.chunks.get(key);
      if (!list) { if (clock() - t0 > FEW) { waiting++; continue; } if (this.chunks.size > 800) this.chunks.clear(); list = this.track.piecesIn(cx, cy).map(e => ({ X: e.X, Y: e.Y, Z: e.Z, lines: pointsOf(e) })); this.chunks.set(key, list); }
      for (const e of list) {
        const mx = (e.X - e.Y) * S - ox, my = ((e.X + e.Y) / 2 - e.Z) * S - oy; if (mx < -edge || my < -edge || mx > W + edge || my > H + edge) continue;
        for (let r = far ? 0 : 1; r < (far ? 1 : 3); r++) {
          const p = e.lines[r]; let lx = NaN, ly = NaN;
          for (let i = 0; i < p.length; i += 3 * step) {
            const X = p[i], Y = p[i + 1], Z = p[i + 2], x0 = Math.floor((X - Y) * S) - ox - back, y0 = Math.floor(((X + Y) / 2 - Z) * S) - oy - back, D = X + Y + Z + GAP; if (x0 === lx && y0 === ly) continue; lx = x0; ly = y0;
            for (let y = Math.max(0, y0); y < y0 + size && y < H; y++) for (let x = Math.max(0, x0); x < x0 + size && x < W; x++) if (FD[y * W + x] > D) this.put(y * W + x, FD[y * W + x]);
          }
        }
      }
    }
    // and their edge, above and below; after the lines in the list, so that these go over it
    const n = this.n; for (const down of [W, -W]) for (let i = 0; i < n; i++) { const q = this.at[i] + down; if (q >= 0 && q < FD.length && FD[q] >= this.deep[i] - GAP) this.put(q, FD[q]); }
    this.all = this.n; this.n = n; return waiting;
  }

  put(q, d) {
    if (this.n === this.at.length) { const a = new Int32Array(this.n * 2), b = new Float32Array(this.n * 2); a.set(this.at); b.set(this.deep); this.at = a; this.deep = b; }
    this.at[this.n] = q; this.deep[this.n++] = d;
  }

  /** Paint them, but where something came in front since. asIs: marked, so that the improved lighting leaves them. */
  paint({ FB, FD }, asIs = false) {
    const mark = c => (asIs ? (c & 0xffffff | AS_IS << 24) >>> 0 : c), line = mark(LINE), rim = mark(RIM), { at, deep, n } = this;
    for (let i = n; i < this.all; i++) if (FD[at[i]] === deep[i]) FB[at[i]] = rim;
    for (let i = 0; i < n; i++) if (FD[at[i]] === deep[i]) FB[at[i]] = line;
  }
}
