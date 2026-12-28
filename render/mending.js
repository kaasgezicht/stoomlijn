// A repair train at work, to be seen (S3b, PLAN §118.9): the crane lifts the worn rail out and lays a new one, two men knock it loose, guide it and hammer it
// down. All of it follows from the train and its `mending`: the same step gives the same picture, it stops with the pause and nothing of it is saved.
// One rail, the one nearer to the viewer, stands for the whole piece. Between two pieces the men walk along the track before the engine; with nothing to
// mend nearby they ride on it. By hand (no room for the crane, or an old train with a works wagon) they hammer beside the piece.
// A second crew (an upgrade, PLAN §118.7) makes them four, and the work goes twice as fast.
//   mendOf(world, tr, alpha, cars) -> { t (0..1 of a piece, null: none now), short (waits for iron), pose (the crane), rail, men, patch, place, hits } or null
import { TILE } from '../sim/map.js';
import { MID, PIECES } from '../sim/track/bits.js';
import { hasCrane, canRepair } from '../sim/rail/repair.js';
import { TURN_WAIT } from '../sim/rail/orders.js';
import { nextPiece, plen } from '../sim/rail/path.js';
import { Wear } from '../sim/track/wear.js';
import { view, courseOf, curveOf, MEASURE } from './track.js';
import { REST, RACK, RAIL, poseAt, hookAt } from '../models/locos/cranetank.js';
import { HIT, SWING, REACH, handsAt } from '../models/life/crew.js';

const { BED, GAUGE, RAIL_UP, DROP, SHOULDER, HALF } = MEASURE, PI = Math.PI, GRIP = 0.3, HOOK = hookAt(REST), UP = HOOK.z, SIDE = 15;      // GRIP: how far the hook comes over the rail; UP: how high it hangs; SIDE: how far out it swings round
const deg = v => v * PI / 180, OLD = { a: Math.atan2(RACK.old[1], RACK.old[0]), r: Math.hypot(RACK.old[0], RACK.old[1]) }, NEW = { a: Math.atan2(RACK.fresh[1], RACK.fresh[0]), r: Math.hypot(RACK.fresh[0], RACK.fresh[1]) }, RACK_Z = RACK.old[2] + RAIL.h - GRIP;
/** The parts of a piece's time (0..1). */
export const TIMES = { grip: 0.2, clear: 0.27, stowed: 0.46, take: 0.54, lowers: 0.66, laid: 0.73, fade: 0.8, done: 0.97, leave: 0.86 };
/** When a hammer strikes: [moment, man]. */
export const HITS = [[0.05, 0], [0.1, 1], [0.15, 0], [0.79, 0], [0.84, 1], [0.89, 0], [0.94, 1]], HAND = Array.from({ length: 9 }, (_, i) => [0.1 + i * 0.1, i % 2]);
/** The same with a second crew: the last man goes on at the other rail while the crane is at work. */
export const MORE = [...HITS, [0.07, 2], [0.13, 2], [0.08, 3], [0.16, 3], [0.26, 3], [0.36, 3], [0.46, 3], [0.56, 3], [0.66, 3]].sort((a, b) => a[0] - b[0]);
const HAND2 = Array.from({ length: 16 }, (_, i) => [0.1 + i * 0.053, [0, 2, 1, 3][i % 4]]), LEAVES = [TIMES.leave, TIMES.leave + 0.02, 0.72, 0.74], hitsOf = (world, hand) => (world.upgrades.has('crew') ? (hand ? HAND2 : MORE) : hand ? HAND : HITS);
const FAR = 2.7, CLOSE = 1.6, FALL = 0.03, RISE = 0.05, STRIDE = 5.5;      // tiles to the next piece where the men get down, and by where they are at it; how long a hammer falls and rises; units of a step

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (v, a = 0, b = 1) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, f) => a + (b - a) * f;
const turnTo = (a, b, f, half = false) => { const T = half ? PI : 2 * PI; let d = (b - a) % T; if (d > T / 2) d -= T; if (d < -T / 2) d += T; return a + d * f; };
const EIGHTH = th => Math.round(th / (PI / 4)) * PI / 4;                                                        // the men are made at eight headings

const kept = new WeakMap();
/** The middle of a piece as it is drawn, in world units: { X, Y, Z (top of the ballast), th, k (rise a unit), q, v }. */
export function placeOf(world, x, y, p) {
  let m = kept.get(world.track); if (!m || m.version !== world.graph.version) kept.set(world.track, m = { version: world.graph.version, map: new Map() });
  const key = `${x},${y},${p}`; let s = m.map.get(key); if (s) return s;
  const v = view({ track: world.track.area(x, y, 1, 2), x0: x, y0: y }), q = courseOf(v, x, y, p);
  if (q) { const { pts, acc } = curveOf(q), n = pts.length - 1, h = n / 2, [a, b, c] = [h - 1, h, h + 1].map(i => pts[i]); s = { X: x * TILE + b[0], Y: y * TILE + b[1], Z: mix(q.za, q.zb, acc[h] / acc[n]) + BED, th: Math.atan2(c[1] - a[1], c[0] - a[0]), k: (q.zb - q.za) / acc[n], x, y, p }; }
  else { const [a, b] = PIECES[p].sides.map(i => MID[i]), l = PIECES[p].layer, za = world.track.sideZ(x, y, PIECES[p].sides[0], l) * 2, zb = world.track.sideZ(x, y, PIECES[p].sides[1], l) * 2, dx = (b[0] - a[0]) * TILE, dy = (b[1] - a[1]) * TILE; s = { X: (x + (a[0] + b[0]) / 2) * TILE, Y: (y + (a[1] + b[1]) / 2) * TILE, Z: (za + zb) / 2 + BED, th: Math.atan2(dy, dx), k: (zb - za) / Math.hypot(dx, dy), x, y, p, under: true }; }
  if (m.map.size > 400) m.map.clear(); m.map.set(key, s); return s;
}
/** A place looked at along `th`: its heading that way, its rise, and the side of the rail that is lifted (1: left of that way, -1: right), the one nearer to the viewer. */
function along(s, th) { const back = Math.cos(s.th - th) < 0, h = back ? s.th + PI : s.th; return { ...s, th: h, k: back ? -s.k : s.k, side: Math.cos(h) - Math.sin(h) >= 0 ? 1 : -1, back }; }

/** The next piece of the job ahead of the head, from piece q with `at` tiles to its end: { q, before (the piece before it), at (tiles to it) }, or null. */
function ahead(world, tr, q, at) {
  const C = world.claims; let before = q;
  while (at < FAR) { const n = nextPiece(world, before, tr); if (!n) return null; if (tr.job.has(C.key(n))) return { q: n, before, at }; before = n; at += plen(n); }
  return null;
}
const nearBy = D => 1 - ease(D, CLOSE, FAR);

// Where each man works: out, the side of his rail he stands on (1: away from the other rail, for the rail that is lifted); on, which rail (1: the lifted one); u, how far along; far, how far
// he steps back from the crane. The first two are always there, the others are the second crew's (PLAN §118.7): one with the lifted rail, one at the other.
const POSTS = [{ on: 1, out: 1, u: -5.5, far: 3.4 }, { on: 1, out: -1, u: 5.5, far: 7.6 }, { on: 1, out: 1, u: 2.5, far: 3.4 }, { on: -1, out: -1, u: -1.5, far: 0 }];
const BY_HAND = [{ on: 1, out: 1, u: 3 }, { on: -1, out: -1, u: -3 }, { on: 1, out: 1, u: -4 }, { on: -1, out: -1, u: 4 }].map(p => ({ ...p, far: 0 }));
/** Where the men work at a place: how far along it, how far to the side of the lifted rail, which way they look. back: 0..1 stepped back from it. */
function post(s, m, back = 0, hand = false) {
  const { out, on, u, far: off0 } = (hand ? BY_HAND : POSTS)[m], n = s.side, look = EIGHTH(s.th - n * out * PI / 2);
  // the rail's point he works at, and HIT before it he stands; stepping back, one goes down the bank, the other over to the far side
  const c = on * GAUGE * n, X = s.X + Math.cos(s.th) * u - Math.sin(s.th) * c, Y = s.Y + Math.sin(s.th) * u + Math.cos(s.th) * c, far = back * off0, x = X - Math.cos(look) * (HIT + far), y = Y - Math.sin(look) * (HIT + far);
  const off = Math.abs(-(x - s.X) * Math.sin(s.th) + (y - s.Y) * Math.cos(s.th)); return { X: x, Y: y, Z: s.Z + s.k * u - clamp((off - HALF) * DROP / SHOULDER, 0, DROP), th: look };
}
const between = (a, b, f) => ({ X: mix(a.X, b.X, f), Y: mix(a.Y, b.Y, f), Z: mix(a.Z, b.Z, f), th: f < 0.5 ? a.th : b.th });

/** The crane's way through a piece: [moment, turn, how far out, how high]. a, r, z: where the rail lies, seen from the engine; from, to: how it is turned before and after. */
function keys(a, r, z, from, to, back) {
  const o = back && a > 0 ? a - 2 * PI : a, n = back && a < 0 ? a + 2 * PI : a, T = TIMES;
  return [[0, from, HOOK.x, UP], [0.1, o, r, UP], [T.grip - 0.02, o, r, z], [T.grip, o, r, z], [T.clear, o, r, UP], [0.36, OLD.a, SIDE, UP], [0.43, OLD.a, OLD.r, UP], [0.455, OLD.a, OLD.r, RACK_Z], [T.stowed, OLD.a, OLD.r, RACK_Z],
    [0.48, OLD.a, OLD.r, UP], [0.52, NEW.a, NEW.r, UP], [0.535, NEW.a, NEW.r, RACK_Z], [T.take, NEW.a, NEW.r, RACK_Z], [0.56, NEW.a, NEW.r, UP], [0.6, NEW.a, SIDE, UP], [T.lowers, n, r, UP], [T.laid, n, r, z], [T.laid + 0.02, n, r, z], [T.fade + 0.01, n, r, UP], [0.98, to, HOOK.x, UP], [1, to, HOOK.x, UP]];
}
const at = (list, t) => { let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], f = ease(t, a[0], b[0]); return [1, 2, 3].map(k => mix(a[k], b[k], f)); };

/** How high man m holds his hammer at t (0: on the rail, 1: behind his head), or null when he isn't hammering. */
export function hammer(t, m, hits = HITS) {
  let up = null; for (const [h, who] of hits) { if (who !== m || t < h - 0.09 || t > h + 0.07) continue; const v = t < h ? Math.min(1, (h - t) / FALL) : Math.min(1, (t - h) / RISE); up = up === null ? v : Math.min(up, v); } return up;
}

/** cars: all of the train's, also those already inside a depot; nothing is mended from there. */
export function mendOf(world, tr, alpha = 1, cars) {
  if (!canRepair(tr)) return null;
  const crane = hasCrane(tr), loco = cars.find(c => c.loco), dir = tr.flip ? -1 : 1, way = loco.th + (dir < 0 ? PI : 0), lag = (1 - alpha) * tr.lastMove, R = world.repair, spot = tr.v > 0 || tr.inside ? null : R.spot(tr);
  const short = !!spot && world.stores.short({ iron: R.iron(spot.key) }), still = short || tr.wait > 0 || tr.load || tr.broke > 0, t = spot ? R.part(tr, still ? 1 : alpha) : null, crews = world.upgrades.has('crew') ? 2 : 1;
  const out = { t, short: !!short, pose: REST, rail: null, men: [], patch: null, place: null, hits: hitsOf(world, spot?.hand), key: spot?.key ?? null, hand: !!spot?.hand };
  if (!crane && !spot) return null;
  const world2 = (x, y, z) => ({ X: loco.X + Math.cos(loco.th) * x - Math.sin(loco.th) * y, Y: loco.Y + Math.sin(loco.th) * x + Math.cos(loco.th) * y, Z: loco.Z + z });
  // where they ride: before the smokebox, or on the steps of the cab; while it is about to run back they go round
  const over = tr.turn && tr.wait > 0 ? ease(1 - (tr.wait - alpha) / TURN_WAIT) : 0, front = dir > 0 ? 1 - over : over, near = Math.cos(way) - Math.sin(way) >= 0 ? 1 : -1;
  const ride = m => { const f = m < 2 ? front : 1 - front; return { ...world2(mix(-9.1, 10.7, f), (m % 2 ? -1 : 1) * near * dir * (mix(5.7, 4.15, ease(f, 0.6, 1)) + (over > 0 ? Math.sin(over * PI) * (m < 2 ? 0.8 : 3) : 0)), mix(2, 5.5, ease(f, 0.55, 1))), th: EIGHTH(way) }; };      // a second crew at the other end
  let s = null, k = 0, k2 = 0, move = 0;                                                                         // the place of work, how near they are to it, and how near they will be to the next
  if (spot) {
    const [x, y, p] = Wear.piece(world, spot.key); s = along(placeOf(world, x, y, p), way); k = 1; out.place = s;
    if (spot.q) { const n = ahead(world, tr, spot.q, plen(spot.q)); k2 = n ? nearBy(n.at) : 0; }
  } else if (tr.job.size && !tr.depotRun && !tr.any && !(tr.turn && tr.wait > 0)) {
    const h = tr.path[tr.path.length - 1], n = ahead(world, tr, h, plen(h) - tr.d); if (n) { k = nearBy(n.at + lag); const b = along(placeOf(world, n.before.x, n.before.y, n.before.p), way), c = along(placeOf(world, n.q.x, n.q.y, n.q.p), way); s = [b, c, clamp(1 - (n.at + lag - 0.05) / plen(n.before), 0, 1)]; }
  }
  // the crane: turned the way it works while there is work ahead
  const park = v => (dir < 0 ? -PI * v : 0); let lies = 0;
  if (crane && spot && !spot.hand) {
    const c = s.side * GAUGE, X = s.X - Math.sin(s.th) * c - loco.X, Y = s.Y + Math.cos(s.th) * c - loco.Y, a = turnTo(0, Math.atan2(Y, X) - loco.th, 1), r = Math.hypot(X, Y), z = s.Z - loco.Z + RAIL.h - GRIP, [turn, x, h] = at(keys(a, r, z, park(1), dir < 0 ? 2 * PI + park(k2) : 0, dir < 0), t);
    out.pose = poseAt(turn, x, h, (x * 0.6 + h) / 9); const T = TIMES, has = t >= T.grip && t < T.stowed ? 'old' : t >= T.take && t < T.done ? 'fresh' : null;
    if (has) {
      const down = has === 'fresh' && t > T.laid, f = lies = has === 'old' ? ease(t, T.clear, 0.36) : 1 - ease(t, 0.6, T.lowers), hx = down ? r : x, ht = down ? a : turn, hz = (down ? z : h) + GRIP - RAIL.h;
      out.rail = { fresh: has === 'fresh', X: loco.X + Math.cos(loco.th + ht) * hx, Y: loco.Y + Math.sin(loco.th + ht) * hx, Z: loco.Z + hz, th: turnTo(s.th, loco.th, f, true), k: s.k * (1 - ease(hz - (s.Z - loco.Z), 0, 6)), up: Math.max(0, loco.Z + hz - s.Z) };
    }
  } else if (crane) out.pose = { ...REST, turn: park(k) };
  if (spot && !s.under) { const T = TIMES, bare = !spot.hand && t >= T.grip, fade = ease(t, T.fade, T.done); if (bare || fade > 0) out.patch = { x: s.x, y: s.y, p: s.p, side: s.back ? -s.side : s.side, bare, fade }; }
  // the men
  for (let m = 0; m < crews * 2; m++) {
    let pose = 'stand', q, home = crane ? ride(m) : null;
    if (spot) {
      const step = POSTS[m].far, back = spot.hand || !step ? 0 : m === 1 ? ease(t, 0.18, 0.34) - ease(t, 0.48, 0.63) : ease(t, 0.18, 0.28) - ease(t, 0.52, 0.63), hit = hammer(t, m, out.hits), leaves = home && !spot.hand ? ease(t, LEAVES[m], m < 2 ? 1 : 0.98) * (1 - k2) : 0;
      q = post(s, m, back, spot.hand); const going = back > 0.02 && back < 0.98, high = m < 3 && out.rail && t > 0.62 && t < TIMES.laid + 0.03 ? out.rail.up + RAIL.h / 2 : null;
      if (short) pose = 'lean'; else if (leaves > 0.02 && leaves < 0.98) { const w = between(q, home, leaves); move = Math.hypot(w.X - q.X, w.Y - q.Y); w.th = EIGHTH(Math.atan2(home.Y - q.Y, home.X - q.X)); q = w; pose = 'walk'; } else if (leaves >= 0.98) q = home;
      else if (going) { move = back * step; pose = 'walk'; if (t < 0.4) q = { ...q, th: q.th + (m === 1 ? PI : 0) }; } else if (hit !== null) pose = `swing${Math.round(hit * (SWING - 1))}`;
      else if (high !== null && high < handsAt(REACH - 1) + 1) pose = `reach${clamp(Math.round((high - handsAt(0)) / (handsAt(1) - handsAt(0))), 0, REACH - 1)}`; else if (t < TIMES.grip || spot.hand) pose = 'swing5';
    } else if (k > 0) {
      const w = between(post(s[0], m), post(s[1], m), s[2]); q = between(home, w, k); if (tr.v > 0 && k > 0) { move = tr.odo * TILE - lag * TILE * dir + k * 9 * dir; q.th = EIGHTH(way); pose = 'walk'; } else if (k > 0.5) q.th = w.th;
    } else { q = home; if (over > 0 && over < 1) { move = over * 20; pose = 'walk'; } }
    if (pose === 'walk') pose += ((Math.floor(move / STRIDE * 4) % 4) + 4) % 4;
    out.men.push({ m, pose, ...q });
  }
  return out;
}
/** For the ear (core/soundscape.js): where a repair train is in its piece, when hammers strike, whether its crane is moving. */
export function strokesOf(world, tr) {
  const s = world.repair.spot(tr), t = world.repair.part(tr); return { key: s?.key ?? null, t, short: !s || !!world.stores.short({ iron: world.repair.iron(s.key) }), hits: hitsOf(world, s?.hand), lifts: !!s && !s.hand && t < 0.97 };
}
