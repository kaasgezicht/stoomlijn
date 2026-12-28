// People on their way through a station (F3, PLAN §2.5, §36): from the building over the footbridge, down
// the subway or round by the concourse to a place on a platform; there they stand a while and walk back.
// Drawing only: everyone's round follows from the station, their number and the time, so nothing is stored.
// Routes run in the station's own frame: u along it and v across from its first tile's corner, world units.
import { hash } from './voxel.js';
import { figure, KINDS, PLATFORM_TOP as TOP } from './people.js';
import { layoutOf } from '../sim/rail/stations.js';
import { bridgeOf } from '../sim/rail/footbridge.js';
import { across } from '../sim/rail/terminus.js';
import { TILE } from '../sim/map.js';
import { frameOf, slanting } from '../sim/rail/lie.js';
import { houseOf } from './slant.js';

const SPEED = 9, STAND = 25, AWAY = 8, MOST = 36;            // units a second; seconds on the platform and out of sight; most people
const DECK = 22.4, FOOT = 23, GROUND = 26, DOWN = -7;         // the footbridge (models/stations/footbridge.js): its walk, where the stairs end (platform, ground); below a subway's floor

/** The stretch along the station [from, to] that footbridge stairs or subway openings take on its platforms, or null. */
export function stairsOf(s) { const b = bridgeOf(s); return b && [b.i * TILE, b.i * TILE + (b.subway ? 16 : FOOT + 1)]; }

/** The platforms: [{ v (where one walks), pass (past the stairs), foot (its stairs' middle), o, side, isl }]. */
export function platformsOf(s) {
  const { lanes, islands } = layoutOf(s), mid = o => o * TILE + 8;
  return [...lanes.filter(l => !islands.includes(l.o + l.side)).map(l => ({ v: mid(l.o) + l.side * 6, pass: mid(l.o) + l.side * 4.7, foot: mid(l.o) + l.side * 6.4, o: l.o, side: l.side, isl: false })),
    ...islands.map(o => ({ v: mid(o) + 4, pass: mid(o) + 4, foot: mid(o), o, side: 1, isl: true }))].sort((a, b) => a.v - b.v);
}

/** The way from the entrance to place u on platform p: [[u, v, z]], z above the rails. */
export function wayTo(s, p, u, pick = 0) {
  const all = platformsOf(s), site = s.site, end = s.conc > 0 ? s.len * TILE + 5 : -5, home = site && !site.head ? all.find(q => !q.isl && q.side === site.side && q.o === (site.side > 0 ? Math.max(...s.tracks) : Math.min(...s.tracks))) : null;
  const slant = slanting(s.axis), hs = slant && houseOf(s), run = frameOf(s).L;
  const door = hs ? hs.u0 + hs.n * TILE / 2 : site ? (site.a + (site.n > 2 && !site.head ? (site.n - 1) >> 1 : (site.n - 1) / 2) + 0.5) * TILE : 0, out = [], br = bridgeOf(s);
  if (home) out.push([door, home.v + 3 * home.side, TOP], [door, home.v, TOP]);                                   // out of the building's door onto its platform
  if (p === home || (home && p.o === home.o && !p.isl)) return [...out, [u, p.v, TOP]];
  if (s.conc) {
    if (home) out.push([end, home.v, TOP]);
    else if (site?.head) { const v = across(s)[0] * TILE + door; out.push([end + 5 * s.conc, v, TOP], [end, v, TOP]); }
    else { const [lo, n] = across(s), v = (site?.side ?? s.side) > 0 ? (lo + n) * TILE - 1 : lo * TILE + 1; out.push([end, v, TOP]); }
    return [...out, [end, p.v, TOP], [u, p.v, TOP]];
  }
  if (!br) { const e = pick < 0.5 ? 1 : run - 1; return [...out, [e, p.v, TOP], [u, p.v, TOP]]; }      // no way across: up the ramp at an end
  const i = br.i * TILE;
  if (br.subway) {                                                                                          // down one stair, up the other; the opening's step is at one end of it
    const step = q => (((q.isl ? 1 : q.side) > 0) !== !!s.axis ? -1 : 1), hole = q => [[i + 8 + 7.5 * step(q), q.foot, TOP], [i + 8 - 3 * step(q), q.foot, DOWN]];
    if (home) { const [a, b] = hole(home); out.push([a[0], home.v, TOP], a, b); }
    const [a, b] = hole(p); return [...out, [b[0], b[1], b[2], !home || 'under'], a, [a[0], p.v, TOP], [u, p.v, TOP]];
  }
  const ground = br.feet.find(f => f.kind === 'ground'), from = ground ? { foot: ground.o * TILE + 8 - 1.6 * ground.side } : home || all.find(q => q !== p && q.o !== p.o);
  const up = ground ? i + GROUND : i + FOOT;
  if (ground) out.push([up + 6, from.foot, 0], [up, from.foot, 0]);
  else { if (!home) out.push([s.len * TILE - 1, from.v, TOP]); else out.push([i - 2, home.v, TOP], [i, home.pass, TOP], [up, home.pass, TOP]); out.push([up, from.foot, TOP]); }
  out.push([i + 4, from.foot, DECK], [i + 2, from.foot, DECK], [i + 2, p.foot, DECK], [i + 4, p.foot, DECK], [i + FOOT, p.foot, TOP]);
  return [...out, [i + FOOT, p.pass, TOP], [i, p.pass, TOP], [u, p.v, TOP]];
}

/** The length of a way (a stretch under the ground counts too). */
export function wayLength(way) { let n = 0; for (let k = 1; k < way.length; k++) n += Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]); return n; }
/** The place d along a way: { u, v, z, du, dv } (du, dv: the way they face), or null while they are under the ground. */
export function onWay(way, d) {
  for (let k = 1; k < way.length; k++) {
    const [u0, v0, z0] = way[k - 1], [u1, v1, z1, under] = way[k], n = Math.hypot(u1 - u0, v1 - v0);
    if (d <= n || k === way.length - 1) { const f = n ? Math.min(1, d / n) : 1; return under === 'under' ? null : { u: u0 + (u1 - u0) * f, v: v0 + (v1 - v0) * f, z: z0 + (z1 - z0) * f, du: u1 - u0, dv: v1 - v0 }; }
    d -= n;
  }
  return null;
}

/** How many people are on their way about a station: by the passengers a day it gets. */
export const walkersAt = rate => (rate ? Math.min(MOST, Math.round(2 + rate * 0.5)) : 0);

/** The people walking about station s at t seconds: add(figure, X, Y, Z). */
export function walkerSprites(world, s, t, add) {
  const n = walkersAt(world.passengers.rateAt(s.id)); if (!n) return;
  const f = frameOf(s), Z = world.stations.railZ(s) * 2, ps = platformsOf(s), st = stairsOf(s), L = f.L;
  for (let k = 0; k < n; k++) {
    const r = j => hash(s.id * 613 + k, 40 + j), p = ps[k % ps.length], free = st && (p.isl || st[0] > 20) ? st[0] - 6 : L - 4;      // a place clear of the stairs
    const way = wayTo(s, p, 4 + r(1) * Math.max(1, free - 4), r(2)), len = wayLength(way) / SPEED, round = 2 * len + STAND + AWAY, at = (t + r(3) * round) % round;
    const back = at > len + STAND, q = onWay(way, (back ? Math.max(0, 2 * len + STAND - at) : Math.min(at, len)) * SPEED);
    if (!q || at > 2 * len + STAND) continue;
    const goes = at < len || back, [du, dv] = back ? [-q.du, -q.dv] : [q.du, q.dv], dX = f.A[0] * du + f.C[0] * dv, dY = f.A[1] * du + f.C[1] * dv, [X, Y] = f.at(q.u, q.v - TILE / 2);
    const th = goes ? Math.atan2(dY, dX) : Math.floor(r(4) * 4) * Math.PI / 2;
    add(figure(Math.floor(r(5) * KINDS) % KINDS, th, goes ? (t * 2 + r(6)) % 1 : null), X, Y, Z + q.z);
  }
}
