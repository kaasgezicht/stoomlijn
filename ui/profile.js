// The height profile of a planned line (PLAN §4.3, Trein's Profile button), for the Pieces and Draw
// tools: the land along the line and the track over it, in levels, with bridges and tunnels marked.
// A small chart in the build bar; the same function gives the numbers for tests.
import { PIECES, MID, DX, DY } from '../sim/track/bits.js';
import { landAtPoint } from '../sim/build/bridges.js';
import { pxLine, pxText } from '../render/marks.js';
import { T } from './strings.js';

const B = T.build;
const COL = { track: { green: '#8be39a', amber: '#f5c860', red: '#ff8a7e' }, bridge: '#c9d1d9', tunnel: '#9aa6b2' };

/**
 * Points along a plan, in order: [{ s (tiles from the head), land, z (quarter levels), kind }].
 * The pieces are walked from the head; each enters at the side nearest the previous point.
 */
export function profileOf(track, head, plan) {
  const map = track.map, out = [];
  if (!head || !plan?.pieces.length) return out;
  let px = head.x + MID[head.side][0], py = head.y + MID[head.side][1], s = 0;
  out.push({ s: 0, land: landAtPoint(map, head.x, head.y, head.side) * 4, z: head.z, kind: 'ground' });
  for (const q of plan.pieces) {
    const [a, b] = PIECES[q.p].sides, d = side => Math.hypot(q.x + MID[side][0] - px, q.y + MID[side][1] - py);
    const inA = d(a) <= d(b), sOut = inA ? b : a, z = inA ? q.zb : q.za;
    const kind = q.span === undefined ? 'ground' : plan.spans[q.span].span.kind;
    s += PIECES[q.p].len;
    px = q.x + MID[sOut][0]; py = q.y + MID[sOut][1];
    // the land at a point: the lower of the two tiles' heights there would hide a valley under a bridge
    const nx = q.x + DX[sOut], ny = q.y + DY[sOut];
    const land = Math.min(landAtPoint(map, q.x, q.y, sOut), map.inside(nx, ny) ? landAtPoint(map, nx, ny, (sOut + 2) & 3) : 99) * 4;
    out.push({ s, land, z, kind });
  }
  return out;
}

/** Draw the profile into canvas cv (CSS size w x h). status: the plan's colour. */
export function drawProfile(cv, pts, status = 'green') {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 300, h = cv.clientHeight || 90;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  if (pts.length < 2) return;
  const L = pts[pts.length - 1].s || 1, zs = pts.flatMap(p => [p.land, p.z]);
  let lo = Math.min(...zs) - 4, hi = Math.max(...zs) + 4;
  if (hi - lo < 24) { const m = (hi + lo) / 2; lo = m - 12; hi = m + 12; }
  const pad = 22, X = s => pad + (s / L) * (w - pad - 6), Y = z => h - 14 - ((z - lo) / (hi - lo)) * (h - 22);
  // grid: a dotted line every level step that keeps them apart, labelled in levels
  const ink = '#e4d9ba', stepL = Math.max(1, Math.ceil((hi - lo) / 4 / 4)), left = (t, x, y) => { pxText(g, t, 0, -99, ink, 15); g.textAlign = 'left'; g.fillText(t, x, y); };
  for (let l = Math.ceil(lo / 4 / stepL) * stepL; l * 4 <= hi; l += stepL) { const y = Y(l * 4); pxLine(g, [[pad, y], [w - 4, y]], '#4a3426', 2, { dash: [2, 4] }); left(String(l), 2, Math.round(y)); }
  left(`${L.toFixed(1)} ${B.profileTiles}`, w - 60, h - 6);
  // the land, in columns of two pixels, grass on top
  const base = h - 14; let k = 1;
  for (let x = pad; x < X(L); x += 2) {
    const s = (x - pad) / (X(L) - pad) * L; while (k < pts.length - 1 && pts[k].s < s) k++;
    const a = pts[k - 1], b = pts[k], f = b.s > a.s ? Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))) : 0, y = Math.round(Y(a.land + (b.land - a.land) * f) / 2) * 2;
    g.fillStyle = '#654329'; g.fillRect(x, y, 2, Math.max(0, base - y)); g.fillStyle = '#66a34a'; g.fillRect(x, y, 2, 2);
  }
  // the track, piece by piece in the colour of what it is on
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.kind === 'bridge') pxLine(g, [[X(b.s), Y(b.z)], [X(b.s), Y(b.land)]], '#a0744f', 2);
    pxLine(g, [[X(a.s), Y(a.z)], [X(b.s), Y(b.z)]], b.kind === 'ground' ? COL.track[status] : COL[b.kind], 4, { dash: b.kind === 'tunnel' ? [4, 4] : null });
  }
}
