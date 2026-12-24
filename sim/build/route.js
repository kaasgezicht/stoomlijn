// The Route tool's search (PLAN §4.2, §9.3): an A* over (tile, entry side, heading, last turn, must go
// straight) on a cut-out of the world (routemap.js), from a start to a tile or onto track there.
// The cost of each piece is its length, its turn (wide curves cheap, a tight curve or a wiggle
// dearer), and the climb the land asks of it: easy grades cheap, steep dearer, more than the track
// can climb (earthworks, a bridge or a tunnel) dearest; water only straight across on a bridge no
// longer than the longest, other track only straight across (a 90-degree diamond, or a bridge over
// it); never through houses or industry yards. Weights
// per preference (prefs.js). The heights come after (heights.js) on the found run of pieces.
import { PIECES, DX, DY, MID, opposite, otherSide, isAxis, headingOut } from '../track/bits.js';
import { FLAG } from '../map.js';
import { landAtPoint } from './bridges.js';
import { PROFILES, SLANT, bridgeMax } from './prefs.js';

export const MAX_REACH = 400;         // tiles from start to goal for one search (a waypoint helps)
const MAX_NODES = 1200000, WEIGHT = 2.5, PROGRESS_EVERY = 20000;

// piece entering through side s at heading h (layer 0), -1 if none
const PF = [0, 1, 2, 3].map(s => Array.from({ length: 8 }, (_, h) => { for (let p = 0; p < 6; p++) if (PIECES[p].sides.includes(s) && headingOut(p, otherSide(p, s)) === h) return p; return -1; }));
const PERP = [2, 1], STUB = 6;
const HOUSE = 6000;                   // a village house that would have to come down: only where the way round is long
const SHUN = 3000;                    // per piece on a tile to keep away from                  // the bit of the other axis piece (X crosses Y)

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(f, v) {
    const k = this.k, a = this.v; k.push(f); a.push(v); let i = k.length - 1;
    while (i) { const p = (i - 1) >> 1; if (k[p] <= f) break; k[i] = k[p]; a[i] = a[p]; i = p; }
    k[i] = f; a[i] = v;
  }
  pop() {
    const k = this.k, a = this.v, top = a[0], lf = k.pop(), lv = a.pop(), n = k.length;
    if (n) {
      let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = l; if (l >= n) break; if (r < n && k[r] < k[l]) m = r; if (k[m] >= lf) break; k[i] = k[m]; a[i] = a[m]; i = m; }
      k[i] = lf; a[i] = lv;
    }
    return top;
  }
}

/** Is there track at the point (side s of tile x, y) that a piece arriving at heading h runs on into? */
function joinsAt(rm, x, y, s, h, trap) {
  const nx = x + DX[s], ny = y + DY[s], o = opposite(s), bits = rm.bitsAt(nx, ny) & 63;
  const ways = [h, (h + 1) % 8, (h + 7) % 8].map(h2 => PF[o][h2]).filter(p => p >= 0 && bits & PIECES[p].bit);
  if (!ways.length || trap && ways.every(p => trap.has(`${nx},${ny},${otherSide(p, o)}`))) return false;
  const on = runOn(rm, nx, ny, o, h);                                       // not onto a stub too short for a train, while the line lies the other way
  return on >= STUB || on >= runOn(rm, x, y, s, (h + 4) % 8);
}
/** How many tiles of track lie on from side s of tile (x, y), entered at about heading h (up to STUB; a station counts as enough). */
function runOn(rm, x, y, s, h) {
  for (let n = 0; n < STUB; n++) {
    const bits = rm.bitsAt(x, y) & 63, p = [h, (h + 1) % 8, (h + 7) % 8].map(h2 => PF[s][h2]).find(q => q >= 0 && bits & PIECES[q].bit); if (p === undefined) return n;
    if (rm.blocked(x, y)) return STUB;
    const out = otherSide(p, s); h = headingOut(p, out); x += DX[out]; y += DY[out]; s = opposite(out);
  }
  return STUB;
}

/**
 * rm: a RouteMap; starts: heads { x, y, side, h } (one for a ring or a branch, eight on open ground);
 * goal: { x, y, track } (track: join the track at or next to that tile; or on one of `tiles`, Map of tile id -> what
 * it costs more there; or only at the open end `only`, a head; never on a way off a tile in `trap`); pref: a profile name.
 * A start with `line` leaves a line that goes on: its first piece turns off, a switch; `extra`: what it costs more.
 * opts: { avoid: Set of tile ids (y * W + x) it may not use, shun: Map of tile id -> how strongly it should keep
 * away from (where an earlier plan could not be built), onProgress(fraction), maxNodes, cross (false: never
 * over or across other track) }.
 * Returns { moves: [{ tok, x, y, p, sIn, sOut, h }], start (the head used), end (the head after the
 * last piece), joined, error: null | 'route-none' | 'route-long', nodes }.
 */
export function searchRoute(rm, starts, goal, pref = 'cheapest', opts = {}) {
  const P = PROFILES[pref] || PROFILES.cheapest, W = rm.W, avoid = opts.avoid, maxNodes = opts.maxNodes || MAX_NODES;
  const gx = goal.x + 0.5, gy = goal.y + 0.5;
  const dist = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy); };
  const hOf = (x, y) => WEIGHT * P.len * Math.max(0, dist(x, y) - 1);
  // nodes in flat arrays: tile x, y, side, heading, last turn, lock, cost, parent, piece, tok
  const X = [], Y = [], SD = [], HD = [], LT = [], LK = [], Gc = [], PR = [], PC = [], TK = [], RN = [], AX = [];   // pieces in the air so far, tiles behind it (up to 3) in which it can have climbed
  const maxRun = bridgeMax(P, rm);
  const closed = new Uint8Array(Math.ceil(rm.w * rm.h * 192 / 8));
  const open = new Heap();
  // next to water or buildings (within 2 tiles) the land can't be reshaped: a slope there is dear
  const near = new Int8Array(rm.w * rm.h);
  const nearLock = (x, y) => {
    const t = (y - rm.y0) * rm.w + x - rm.x0;
    if (!near[t]) {
      near[t] = 1;
      for (let dy = -2; dy <= 2 && near[t] === 1; dy++) for (let dx = -2; dx <= 2; dx++) if (rm.inside(x + dx, y + dy) && rm.flagsAt(x + dx, y + dy) & (FLAG.water | FLAG.built)) { near[t] = 2; break; }
    }
    return near[t] === 2;
  };
  const corners = (x, y) => [rm.corner(x, y), rm.corner(x + 1, y), rm.corner(x, y + 1), rm.corner(x + 1, y + 1)];
  const add = (x, y, s, h, l, k, g, parent, p, tok, run = 0, go = true) => {
    const i = X.length; RN.push(run); AX.push(parent >= 0 ? Math.min(3, AX[parent] + PIECES[p].len) : 0); X.push(x); Y.push(y); SD.push(s); HD.push(h); LT.push(l); LK.push(k); Gc.push(g); PR.push(parent); PC.push(p); TK.push(tok);
    const m = MID[s]; if (go) open.push(g + hOf(x + m[0], y + m[1]), i);
  };
  for (const hd of starts) add(hd.x, hd.y, hd.side, hd.h, 0, 0, hd.extra || 0, -1, -1, 0);
  const far = (x, y, out, nx, ny) => (goal.only ? (x === goal.only.x && y === goal.only.y && out === goal.only.side ? 0 : -1) : goal.tiles ? goal.tiles.get(ny * W + nx) ?? -1 : Math.max(Math.abs(nx - goal.x), Math.abs(ny - goal.y)) <= 2 ? 0 : -1);
  const tapped = !!(goal.only || goal.tiles);                           // a line tapped: the piece that comes on to it may turn, and share its tile
  const d0 = Math.max(1, dist(starts[0].x + 0.5, starts[0].y + 0.5));
  let goalNode = -1, joined = false, nodes = 0, bestD = d0;
  while (open.size) {
    const i = open.pop(), x = X[i], y = Y[i], s = SD[i], h = HD[i], last = LT[i], lock = LK[i];
    if (PC[i] === -2) { goalNode = PR[i]; joined = TK[i] === 1; break; }   // a goal marker
    const key = (((((y - rm.y0) * rm.w + x - rm.x0) * 4 + s) * 8 + h) * 3 + last + 1) * 2 + lock;
    if (closed[key >> 3] & (1 << (key & 7))) continue;
    closed[key >> 3] |= 1 << (key & 7);
    if (++nodes > maxNodes) break;
    if (opts.onProgress && nodes % PROGRESS_EVERY === 0) opts.onProgress(Math.min(0.99, 1 - bestD / d0));
    if (!rm.inside(x, y) || rm.blocked(x, y) || avoid?.has(y * W + x)) continue;
    const shun = SHUN * (opts.shun?.get(y * W + x) || 0) + (rm.house(x, y) ? HOUSE : 0);
    const f = rm.flagsAt(x, y), bits = rm.bitsAt(x, y), b0 = bits & 63;
    if (bits >> 6) continue;                                            // a bridge or tunnel is here already
    const wet = (f & FLAG.water) !== 0;
    for (let tok = -1; tok <= 1; tok++) {
      if ((lock || wet) && tok) continue;
      const h2 = (h + tok + 8) & 7, p = PF[s][h2];
      if (p < 0) continue;
      const out = otherSide(p, s), len = PIECES[p].len, nx = x + DX[out], ny = y + DY[out];
      let g = Gc[i] + P.len * len + shun, k = 0, run = 0;
      if (tok) g += P.turn + (tok === last ? P.tight : tok === -last ? P.wiggle : 0);
      const off = goal.track && !wet ? far(x, y, out, nx, ny) : -1, on = off >= 0 && !(b0 & PIECES[p].bit) && joinsAt(rm, x, y, out, h2, goal.trap);      // on to the track it should join
      const g0 = g, leaves = b0 && PR[i] < 0 && starts[i].line, only = b0 && !leaves && (tok || opts.cross === false);
      if (b0 && !leaves) {                                              // other track: a diamond or over it
        if (b0 & PIECES[p].bit || only && !(on && tapped)) continue;
        if (isAxis(p) && b0 === PERP[p]) g += P.diamond; else { g += P.water * 1.5 * len; k = 1; run = RN[i] + 1; }
      }
      if (wet) {
        // onto a bridge: the deck must clear the water by a level, so the land here is that high or
        // the line had two tiles to climb in
        if (!RN[i] && AX[i] < 2 && landAtPoint(rm, x, y, s) < Math.min(rm.corner(x, y), rm.corner(x + 1, y), rm.corner(x, y + 1), rm.corner(x + 1, y + 1)) + 1) continue;
        g += P.water * len; k = 1; run = RN[i] + 1;
      }
      if (leaves && (b0 & PIECES[p].bit || !tok)) continue;
      if (run >= maxRun) continue;                                      // longer than the longest bridge
      else if (!b0) {                                                   // the climb the land asks for
        if (nearLock(x, y)) { const c = corners(x, y); g += (Math.max(...c) - Math.min(...c)) * 4 * P.excess; }
        const dz = Math.abs(landAtPoint(rm, x, y, out) - landAtPoint(rm, x, y, s)) * 4 / len, can = isAxis(p) ? 1 : SLANT;      // quarters a tile past easy
        const easy = Math.min(dz, 1), steep = Math.min(Math.max(dz - 1, 0), can);
        g += easy * P.slope[0] + steep * P.slope[1] + (dz - easy - steep) * P.excess;
      }
      const ex = x + MID[out][0], ey = y + MID[out][1], d = dist(ex, ey);
      if (d < bestD) bestD = d;
      const atGoal = goal.track ? on
        : x === goal.x && y === goal.y && !wet && !b0;
      add(nx, ny, opposite(out), h2, tok, k, g, i, p, tok, run, !only);
      if (atGoal) {
        if (tapped) g = (b0 ? g0 + P.diamond : g) + off;                  // a switch in the tile it shares, not a way over it
        // turning onto track in a cut or on a bank, beside water or buildings: the land there can't follow (straight on, a bridge or a tunnel can end there)
        if (goal.track && (tok || !isAxis(p)) && nearLock(x, y)) { const bed = Math.min(...corners(nx, ny)); g += SHUN * corners(x, y).reduce((a, c) => a + Math.abs(c - bed), 0); }
        const c = X.length - 1; X.push(0); Y.push(0); SD.push(0); HD.push(0); LT.push(0); LK.push(0); RN.push(0); AX.push(0); Gc.push(g); PR.push(c); PC.push(-2); TK.push(goal.track ? 1 : 0); open.push(g, X.length - 1);
      }
    }
  }
  if (goalNode < 0) return { moves: [], start: null, end: null, joined: false, error: nodes > maxNodes ? 'route-long' : 'route-none', nodes };
  const moves = [];
  let i = goalNode;
  for (; PR[i] >= 0; i = PR[i]) {
    const q = PR[i], p = PC[i];
    moves.push({ tok: TK[i], x: X[q], y: Y[q], p, sIn: SD[q], sOut: otherSide(p, SD[q]), h: HD[i] });
  }
  moves.reverse();
  const start = starts.find(hd => hd.x === X[i] && hd.y === Y[i] && hd.side === SD[i] && hd.h === HD[i]);
  return { moves, start, end: { x: X[goalNode], y: Y[goalNode], side: SD[goalNode], h: HD[goalNode] }, joined, error: null, nodes };
}
