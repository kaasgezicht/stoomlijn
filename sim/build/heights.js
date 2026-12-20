// Heights for a drawn run of pieces (the Draw tool, PLAN §4.2): a cheapest-path search over the
// pieces in order, for each piece its end height (quarter levels), its grade and what it is on:
// ground (with cut or fill), a bridge (deck at least a level above the land) or a tunnel (two levels
// of land above it). Costs follow the build prices: earthworks grow with the depth, a bridge or a
// tunnel costs per tile, so a deep valley or water gets a bridge and a high hill a tunnel.
// Two modes: 'level' keeps the line at its starting height (it only climbs to meet track it joins);
// 'follow' climbs and falls with the land, easy grades first, steep where it must.
// Grades only go on straight axis pieces; a span is straight, at one grade (level on a diagonal).
import { FLAG } from '../map.js';
import { PIECES, DX, DY, opposite, isAxis, piecesOf } from '../track/bits.js';
import { NONE } from '../track/track.js';
import { landAtPoint, COVER } from './bridges.js';
import { PRICES } from '../data.js';

const G = 0, B = 1, BL = 2, T = 3, TL = 4;          // on ground, bridge (in the air), bridge landing, tunnel, tunnel exit
const GRADES = [-2, -1, 0, 1, 2], GS = { '-2': '--', '-1': '-', 0: '', 1: '+', 2: '++' };
const ZMAX = 127;

/** Money for cutting or filling d quarter levels under a piece (the slopes around it grow too). Past
 *  2 levels a cut or bank counts as far dearer than it is, so a hill gets one tunnel, not a tunnel
 *  between deep cuts, and a valley one bridge. */
const DEEP = 8;
const earth = d => 6 * d + 1.5 * d * d + (d > DEEP ? 30 * (d - DEEP) ** 2 : 0);
/** An open cut where the land would cover a tunnel (a saddle between two peaks) counts extra, so
 *  the tunnel goes on under it rather than coming out for a few tiles. */
const OPEN_CUT = 500;
const ground = (land, z) => earth(Math.abs(z - land)) + (land >= z + COVER ? OPEN_CUT : 0);
const BRIDGE = PRICES.bridges.girder.perTile, TUNNEL = PRICES.tunnel.perTile, PORTALS = 2 * PRICES.tunnel.portal;

function gradeCost(mode, g, gp) {
  if (mode === 'level') return Math.abs(g) * 1e5;                   // only to meet track it joins
  return (Math.abs(g) === 2 ? 15 : Math.abs(g)) * 2 + (g !== gp ? 3 : 0);
}

/**
 * moves: from strokePath; head: its start (z: quarters); joined: the run ends on track (heights must meet).
 * Returns { steps, profile: { start: { land, z }, pieces: [{ s, land, z, kind: 'ground' | 'bridge' | 'tunnel' }] }, error }.
 */
export function heights(track, moves, head, mode = 'follow', joined = false) {
  const map = track.map, n = moves.length;
  if (!n) return { steps: [], profile: null, error: 'draw-short' };
  const used = new Set();                                             // crossing its own new track: draw it in two strokes
  for (const m of moves) { const t = m.y * map.w + m.x; if (used.has(t) && !(track.bitsAt(m.x, m.y) & 63)) return { steps: [], profile: null, error: 'draw-self' }; used.add(t); }
  const info = moves.map(m => {
    const t = m.y * map.w + m.x, f = map.flags[t], bits = track.bitsAt(m.x, m.y) & 63;
    let fixed = null;
    if (bits & PIECES[m.p].bit) fixed = [track.sideZ(m.x, m.y, m.sIn, 0), track.sideZ(m.x, m.y, m.sOut, 0)];
    else if (bits) { const z = track.pieceZ(m.x, m.y, piecesOf(bits)[0])[0]; fixed = [z, z]; }
    return { land: landAtPoint(map, m.x, m.y, m.sOut) * 4, water: !!(f & FLAG.water), built: !!(f & FLAG.built), axis: isAxis(m.p), straight: m.tok === 0, len: PIECES[m.p].len, fixed };
  });
  let endZ = NONE;
  if (joined) { const m = moves[n - 1]; endZ = track.sideZ(m.x + DX[m.sOut], m.y + DY[m.sOut], opposite(m.sOut), 0); }
  let lo = head.z, hi = head.z;
  for (const q of info) { lo = Math.min(lo, q.land); hi = Math.max(hi, q.land); }
  lo = Math.max(0, lo - 24); hi = Math.min(ZMAX, hi + 24);
  const Z = hi - lo + 1, S = Z * 25, idx = (z, m, gi) => ((z - lo) * 5 + m) * 5 + gi;
  const cost = [], back = [];
  let prev = new Float64Array(S).fill(Infinity);
  if (head.z < lo || head.z > hi) return { steps: [], profile: null, error: 'height' };
  prev[idx(head.z, G, 2)] = 0;
  for (let i = 0; i < n; i++) {
    const q = info[i], cur = new Float64Array(S).fill(Infinity), bk = new Int32Array(S).fill(-1);
    for (let k = 0; k < S; k++) {
      const c0 = prev[k]; if (c0 === Infinity) continue;
      const gpi = k % 5, mp = ((k - gpi) / 5) % 5, zp = lo + Math.floor(k / 25), gp = GRADES[gpi];
      for (let gi = 0; gi < 5; gi++) {
        const g = GRADES[gi], z = zp + g;
        if (z < lo || z > hi || (g && !q.axis)) continue;
        if (q.fixed && (zp !== q.fixed[0] || z !== q.fixed[1])) continue;
        const span = mp === B || mp === T;
        const next = span ? (mp === B ? [B, BL] : [T, TL]) : [G, B, T];
        for (const m of next) {
          if (m !== G && (!q.straight || q.fixed)) continue;           // spans run straight on, over no other track
          if (span && g !== gp) continue;                               // one grade along a span
          let c = c0 + gradeCost(mode, g, gp);
          if (m === G) { if (q.water || q.built) continue; c += ground(q.land, z); }
          else if (m === B) { if (q.land > z - 4) continue; c += BRIDGE * q.len; }
          else if (m === T) { if (q.land < z + COVER) continue; c += TUNNEL * q.len + (mp === T ? 0 : PORTALS); }
          else c += (m === BL ? BRIDGE : TUNNEL) * q.len + earth(Math.abs(z - q.land));
          const j = idx(z, m, gi);
          if (c < cur[j]) { cur[j] = c; bk[j] = k; }
        }
      }
    }
    cost.push(cur); back.push(bk); prev = cur;
  }
  // the best end: on the ground (or just off a span), at the joined track's height if it joins
  let best = -1;
  for (let k = 0; k < S; k++) {
    const gi = k % 5, m = ((k - gi) / 5) % 5, z = lo + Math.floor(k / 25);
    if (m === B || m === T || prev[k] === Infinity) continue;
    if (endZ !== NONE && z !== endZ) continue;
    if (best < 0 || prev[k] < prev[best]) best = k;
  }
  if (best < 0) return { steps: [], profile: null, error: joined ? 'draw-join' : 'draw-height' };
  const zs = new Array(n), ms = new Array(n), gs = new Array(n);
  for (let i = n - 1, k = best; i >= 0; i--) {
    const gi = k % 5; gs[i] = GRADES[gi]; ms[i] = ((k - gi) / 5) % 5; zs[i] = lo + Math.floor(k / 25);
    k = back[i][k];
  }
  const steps = [];
  for (let i = 0; i < n;) {
    if (ms[i] === B || ms[i] === T) {
      let j = i; while (ms[j] === B || ms[j] === T) j++;
      steps.push({ span: ms[i] === B ? 'bridge' : 'tunnel', type: null, grade: GS[gs[i]], n: j - i + 1 });
      i = j + 1;
    } else { steps.push([(moves[i].tok ? (moves[i].tok < 0 ? 'L' : 'R') : 'S') + GS[gs[i]]]); i++; }
  }
  const startLand = landAtPoint(map, head.x, head.y, head.side) * 4;
  let s = 0;
  const pieces = moves.map((m, i) => { s += info[i].len; return { s, land: info[i].land, z: zs[i], kind: ms[i] === B || ms[i] === BL ? 'bridge' : ms[i] === T || ms[i] === TL ? 'tunnel' : 'ground' }; });
  return { steps, profile: { start: { land: startLand, z: head.z }, pieces }, error: null };
}
