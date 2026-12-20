// The height profile of a planned line (PLAN §4.3, Trein's Profile button), for the Pieces and Draw
// tools: the land along the line and the track over it, in levels, with bridges and tunnels marked.
// A small chart in the build bar; the same function gives the numbers for tests.
import { PIECES, MID, DX, DY } from '../sim/track/bits.js';
import { landAtPoint } from '../sim/build/bridges.js';
import { T } from './strings.js';

const B = T.build;
const COL = { land: '#8a6a45', track: { green: '#8be39a', amber: '#f5c860', red: '#ff8a7e' }, bridge: '#c9d1d9', tunnel: '#9aa6b2' };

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
  // grid: a line every level step that keeps them apart, labelled in levels
  g.font = '10px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)'; g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
  const stepL = Math.max(1, Math.ceil((hi - lo) / 4 / 4));
  for (let l = Math.ceil(lo / 4 / stepL) * stepL; l * 4 <= hi; l += stepL) { const y = Math.round(Y(l * 4)) + 0.5; g.beginPath(); g.moveTo(pad, y); g.lineTo(w - 4, y); g.stroke(); g.fillText(String(l), 2, y + 3); }
  g.fillText(`${L.toFixed(1)} ${B.profileTiles}`, w - 60, h - 2);
  // land, filled
  g.beginPath(); g.moveTo(X(0), h - 14);
  for (const p of pts) g.lineTo(X(p.s), Y(p.land));
  g.lineTo(X(L), h - 14); g.closePath(); g.fillStyle = 'rgba(138,106,69,.55)'; g.fill();
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.s), Y(p.land)) : g.moveTo(X(p.s), Y(p.land)))); g.strokeStyle = COL.land; g.lineWidth = 1.5; g.stroke();
  // the track, piece by piece in the colour of what it is on
  g.lineWidth = 2.5; g.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    g.strokeStyle = b.kind === 'ground' ? COL.track[status] : COL[b.kind];
    g.setLineDash(b.kind === 'tunnel' ? [4, 3] : []);
    g.beginPath(); g.moveTo(X(a.s), Y(a.z)); g.lineTo(X(b.s), Y(b.z)); g.stroke();
    if (b.kind === 'bridge') { g.lineWidth = 1; g.beginPath(); g.moveTo(X(b.s), Y(b.z)); g.lineTo(X(b.s), Y(b.land)); g.stroke(); g.lineWidth = 2.5; }
  }
  g.setLineDash([]);
}
