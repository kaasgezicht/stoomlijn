// Heights for a run of pieces (the Draw and Route tools, PLAN §4.2): a cheapest-path search over the
// pieces in order, for each piece its end height (quarter levels), its grade and what it is on:
// ground (with cut or fill), a bridge (deck a level above the land, half a level above water) or a tunnel (a level
// of land above it inside). Costs follow the build prices, weighted by a profile (prefs.js): Draw's
// Level and Follow land, Route's four preferences. Earthworks grow with the depth, a bridge or a
// tunnel costs per tile, so a deep valley or water gets a bridge and a high hill a tunnel.
// Any piece may climb, a slanting one a quarter at most; a span is straight, at one grade, no longer than the profile allows. Existing track on a tile: meet it at its height (a switch or
// a diamond), or pass over it on a bridge or under it in a tunnel with the clearance.
import { FLAG } from '../map.js';
import { PIECES, DX, DY, opposite, piecesOf, pointId } from '../track/bits.js';
import { NONE, CLEARANCE, apart, maxRise } from '../track/track.js';
import { landAtPoint, longest, roomUnder, razable, razeCost, COVER } from './bridges.js';
import { PROFILES, bridgeMax, gradeCost } from './prefs.js';
import { industryTiles } from './plan.js';

import { PRICES } from '../data.js';
// on the ground, the landings, then bridges and tunnels counted 1..KB / 1..KT pieces (the longest)
const KT = PRICES.tunnel.maxLen, G = 0, BL = 1, TL = 2, B0 = 3;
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
/** Each level a corner of the tile moves, beside land that can't move (water, buildings, other
 *  track: the slopes around would push into it), or where a first try failed (fix). */
const NEAR = 300, FIX = 5000;
/** A cutting below the water or a house's ground right beside it: only if there is no other way (the earthworks then say where, and the route goes round). */
const SUNK = 1e6;
/** A pier in wide water, where one bridge ends and the next begins. */
const PIER = 2000;
/** The corners of a move's tile that belong to water or a building as well (they can't be cut down): [level, on the side it comes in by, on the side it goes out by]. */
function firm(map, m, used) {
  const out = [];
  for (const [dx, dy, sides] of [[0, 0, [3, 2]], [1, 0, [3, 0]], [1, 1, [0, 1]], [0, 1, [1, 2]]]) {
    const x = m.x + dx, y = m.y + dy;
    if ([[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]].some(([i, j]) => map.inside(i, j) && map.flagsAt(i, j) & (used.has(j * map.w + i) ? FLAG.water : FLAG.water | FLAG.built))) out.push([map.corner(x, y), sides.includes(m.sIn), sides.includes(m.sOut)]);
  }
  return out.length ? out : null;
}
/** Would track from height a to b lie in a cutting below such a corner? */
const under = (fs, a, b) => fs.some(([l, i, o]) => Math.floor((i === o ? Math.min(a, b) : i ? a : b) / 4) < l);
/** Levels the tile's corners move to a track bed at z (quarters). */
const moved = (cs, z) => { const b = Math.floor(z / 4); return Math.abs(cs[0] - b) + Math.abs(cs[1] - b) + Math.abs(cs[2] - b) + Math.abs(cs[3] - b); };
const ground = (land, z) => earth(Math.abs(z - land)) + (land >= z + COVER ? OPEN_CUT : 0);

/** A run comes through one point twice: in with heading a1, out with a2, and b1, b2. Straight over at an angle (a diamond)? */
export const crossesWell = (a1, a2, b1, b2) => a1 === a2 && b1 === b2 && (a1 - b1) % 4 !== 0;

/** Where a run crosses itself: Map(move index -> the other move on that tile), or null if it touches or follows itself. */
function ownCrossings(track, moves) {
  const tiles = new Map(), points = new Map(), out = new Map(), w = track.map.w;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i], t = m.y * w + m.x, j = tiles.get(t);
    if (track.bitsAt(m.x, m.y) & 63) continue;                            // over track that is there already
    if (j !== undefined) { out.set(i, j); out.set(j, i); }
    tiles.set(t, i);
    const pt = pointId(w, m.x, m.y, m.sIn), h1 = i ? moves[i - 1].h : m.h, k = points.get(pt);
    if (k && !crossesWell(k[0], k[1], h1, m.h)) return null;
    points.set(pt, [h1, m.h]);
  }
  return out;
}

/**
 * moves: [{ tok, x, y, p, sIn, sOut }]; head: its start (z: quarters); mode: a profile name
 * (prefs.js); joined: the run ends on track (heights must meet); fix: tile ids (y * w + x) whose
 * land should not move (where the earthworks of an earlier try ran into water or buildings).
 * level: for runs that cross themselves (it calls itself): Map(move index -> height or null: any, but level).
 * Returns { steps, profile: { start: { land, z }, pieces: [{ s, land, z, kind: 'ground' | 'bridge' | 'tunnel' }] }, error }.
 */
export function heights(track, moves, head, mode = 'follow', joined = false, fix = null, level = null) {
  const map = track.map, n = moves.length, P = PROFILES[mode] || PROFILES.follow;
  if (!n) return { steps: [], profile: null, error: 'draw-short' };
  const KB = longest('bridge', map), T0 = 3 + KB, M = 3 + KB + KT, isB = m => m >= B0 && m < T0, isT = m => m >= T0;
  const used = new Set(moves.map(m => m.y * map.w + m.x)), own = ownCrossings(track, moves);
  if (!own) return { steps: [], profile: null, error: 'draw-self' };
  if (own.size && !level) {                                             // where it crosses itself: level, and both times at one height
    const run = lv => heights(track, moves, head, mode, joined, fix, lv), free = run(new Map([...own.keys()].map(i => [i, null])));
    if (free.error) return free;
    let r = free;
    for (const pick of [(a, b) => a, (a, b) => b, (a, b) => Math.round((a + b) / 2)]) {
      r = run(new Map([...own].map(([i, j]) => [i, pick(free.profile.pieces[Math.min(i, j)].z, free.profile.pieces[Math.max(i, j)].z)])));
      if (!r.error) break;
    }
    return r;
  }
  const ind = map.sites ? industryTiles(map) : new Map();
  const info = moves.map((m, i) => {
    const t = m.y * map.w + m.x, f = map.flags[t], bits = track.bitsAt(m.x, m.y);
    let fixed = null, under = null, others = null; const pin = [NONE, NONE];
    if (bits & 63 & PIECES[m.p].bit) fixed = [track.sideZ(m.x, m.y, m.sIn, 0), track.sideZ(m.x, m.y, m.sOut, 0)];
    else {
      if (bits & 63) { others = piecesOf(bits & 63).map(p => [p, ...track.pieceZ(m.x, m.y, p)]); under = track.zRange(m.x, m.y, 0); }
      [m.sIn, m.sOut].forEach((s, k) => { if (track.sideUsed(m.x, m.y, s)) pin[k] = track.sideZ(m.x, m.y, s, 0); });
    }
    if (!fixed && level?.has(i) && level.get(i) !== null) fixed = [level.get(i), level.get(i)];
    let near = false;                                                 // land by water, buildings or other track can't move
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy || !map.inside(m.x + dx, m.y + dy)) continue;
      if (map.flags[(m.y + dy) * map.w + m.x + dx] & (FLAG.water | FLAG.built) || (track.bitsAt(m.x + dx, m.y + dy) & 63 && !used.has((m.y + dy) * map.w + m.x + dx))) { near = true; break; }
    }
    const keep = fix?.has(t) ? FIX : near ? NEAR : 0;
    return { keep, firm: near ? firm(map, m, used) : null, corners: keep ? map.tileCorners(m.x, m.y) : null, land: landAtPoint(map, m.x, m.y, m.sOut) * 4, water: !!(f & FLAG.water), built: !!(f & FLAG.built), raze: f & FLAG.built && razable(map, m.x, m.y) ? 2 * razeCost(razable(map, m.x, m.y)) : 0, room: roomUnder(map, m), room1: roomUnder(map, m, true), most: maxRise(m.p), first: PIECES[m.p].sides[0] === m.sIn, p: m.p, others, pin, straight: m.tok === 0,
      len: PIECES[m.p].len, fixed, under, flat: !!level?.has(i), span1: !!(bits >> 6) || ind.has(t) };   // no span over an industry either
  });
  // may ground track with these end heights lie here, by what is there already?
  const meets = (q, a, b) => (q.fixed ? a === q.fixed[0] && b === q.fixed[1] : (q.pin[0] === NONE || q.pin[0] === a) && (q.pin[1] === NONE || q.pin[1] === b)) &&
    (!q.others || q.others.every(([p, u, v]) => apart(q.p, q.first ? a : b, q.first ? b : a, p, u, v) === null));
  let endZ = NONE;
  if (joined) { const m = moves[n - 1]; endZ = track.sideZ(m.x + DX[m.sOut], m.y + DY[m.sOut], opposite(m.sOut), 0); }
  let lo = head.z, hi = head.z;
  for (const q of info) { lo = Math.min(lo, q.land); hi = Math.max(hi, q.land); }
  lo = Math.max(0, lo - 24); hi = Math.min(ZMAX, hi + 24);
  const Z = hi - lo + 1, S = Z * M * 5, idx = (z, m, gi) => ((z - lo) * M + m) * 5 + gi;
  // a span's count of pieces before its landing: its length less one
  const capB = bridgeMax(P, map) - 1, capT = Math.min(P.maxTunnel, KT) - 1;
  const back = [];
  let prev = new Float64Array(S).fill(Infinity);
  if (head.z < lo || head.z > hi) return { steps: [], profile: null, error: 'height' };
  prev[idx(head.z, G, 2)] = 0;
  for (let i = 0; i < n; i++) {
    const q = info[i], cur = new Float64Array(S).fill(Infinity), bk = new Int32Array(S).fill(-1);
    for (let k = 0; k < S; k++) {
      const c0 = prev[k]; if (c0 === Infinity) continue;
      const gpi = k % 5, mp = ((k - gpi) / 5) % M, zp = lo + Math.floor(k / (5 * M)), gp = GRADES[gpi];
      const pier = mp === BL && i > 0 && info[i - 1].water;            // in wide water: on with the next bridge
      const inB = isB(mp), inT = isT(mp), cnt = inB ? mp - B0 + 1 : inT ? mp - T0 + 1 : 0;
      for (let gi = 0; gi < 5; gi++) {
        const g = GRADES[gi], z = zp + g;
        if (z < lo || z > hi || Math.abs(g) > q.most) continue;
        if ((inB || inT) && g !== gp) continue;                         // one grade along a span
        const next = inB ? [cnt < capB ? B0 + cnt : -1, BL] : inT ? [cnt < capT ? T0 + cnt : -1, TL] : pier ? [B0] : [G, B0, T0];
        for (const m of next) {
          if (m < 0) continue;
          if (m !== G && !q.straight) continue;                         // spans run straight on
          if (q.flat && (m !== G || g)) continue;
          if (m === G ? !meets(q, zp, z) : q.span1) continue;
          let c = c0 + gradeCost(P, g, gp, q.most);
          if (m === G) { if (q.water || (q.built && !q.raze) || pier) continue; c += (q.firm && !q.fixed && under(q.firm, zp, z) ? SUNK : 0) + q.raze + P.earth * ground(q.land, z) + (q.keep ? q.keep * moved(q.corners, z) : 0); }
          else if (isB(m)) {
            if (q.built || q.land > z - (m === B0 ? q.room1 : q.room) || (q.under && Math.min(zp, z) < q.under[1] + CLEARANCE)) continue;
            c += P.bridge * q.len;
          } else if (isT(m)) {
            if (q.land < z + COVER || (q.under && Math.max(zp, z) + CLEARANCE > q.under[0])) continue;
            c += P.tunnel * q.len + (inT ? 0 : P.portals);
          } else {                                                        // the landing: on the ground at its far end
            if (q.under || (q.water && (m !== BL || cnt < KB - 1 || i === n - 1 || q.land > z - q.room)) || q.built || (q.pin[1] !== NONE && q.pin[1] !== z)) continue;
            c += (q.firm && !q.water && under(q.firm, z, z) ? SUNK : 0) + (m === BL ? P.bridge : P.tunnel) * q.len + (q.water ? PIER : P.earth * earth(Math.abs(z - q.land))) + (q.keep && !q.water ? q.keep * moved(q.corners, z) : 0);
          }
          const j = idx(z, m, gi);
          if (c < cur[j]) { cur[j] = c; bk[j] = k; }
        }
      }
    }
    back.push(bk); prev = cur;
    if (!cur.some(c => c < Infinity)) { const m = moves[i]; return { steps: [], profile: null, error: 'draw-height', at: { x: m.x, y: m.y, i } }; }
  }
  // the best end: on the ground (or just off a span), at the joined track's height if it joins
  let best = -1;
  for (let k = 0; k < S; k++) {
    const gi = k % 5, m = ((k - gi) / 5) % M, z = lo + Math.floor(k / (5 * M));
    if (isB(m) || isT(m) || prev[k] === Infinity) continue;
    if (endZ !== NONE && z !== endZ) continue;
    if (best < 0 || prev[k] < prev[best]) best = k;
  }
  if (best < 0) return { steps: [], profile: null, error: joined ? 'draw-join' : 'draw-height', at: { x: moves[n - 1].x, y: moves[n - 1].y, i: n - 1 } };
  const zs = new Array(n), ms = new Array(n), gs = new Array(n);
  for (let i = n - 1, k = best; i >= 0; i--) {
    const gi = k % 5; gs[i] = GRADES[gi]; ms[i] = ((k - gi) / 5) % M; zs[i] = lo + Math.floor(k / (5 * M));
    k = back[i][k];
  }
  const span = m => isB(m) || isT(m);
  const steps = [];
  for (let i = 0; i < n;) {
    if (span(ms[i])) {
      let j = i; while (span(ms[j])) j++;
      steps.push({ span: isB(ms[i]) ? 'bridge' : 'tunnel', type: null, grade: GS[gs[i]], n: j - i + 1 });
      i = j + 1;
    } else { steps.push([(moves[i].tok ? (moves[i].tok < 0 ? 'L' : 'R') : 'S') + GS[gs[i]]]); i++; }
  }
  const startLand = landAtPoint(map, head.x, head.y, head.side) * 4;
  let s = 0;
  const kind = m => (isB(m) || m === BL ? 'bridge' : isT(m) || m === TL ? 'tunnel' : 'ground');
  const pieces = moves.map((m, i) => { s += info[i].len; return { s, land: info[i].land, z: zs[i], kind: kind(ms[i]) }; });
  return { steps, profile: { start: { land: startLand, z: head.z }, pieces }, error: null };
}
