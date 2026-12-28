// "Connect automatically" (PLAN §2.4, §34): the loose tracks of a station are led into the nearest
// track that runs on as a line, by a ladder: each leaves its platform, slants over and joins further
// along than the one before, so the slanting tracks never cross. It starts past the longest train that
// calls there, so the end of a train too long for the platform doesn't stand on the switches. With it come path signals: at each
// platform's end, for trains that leave, and before the first switch, for trains that come, where more
// than one track runs on. On single track not: a train waiting there would keep the ones in the station
// from leaving, while without it a train only sets off when a platform is free. An end of the station where no track runs on is a terminus and stays as it is.
import { BIT, endsAt, partnersAt, otherSide } from '../track/bits.js';
import { checkPlan, overlay } from '../build/plan.js';
import { planPieces } from '../build/pieces.js';
import { laneTile } from './stations.js';
import { MARGIN } from './path.js';
import { isYard } from './yardplan.js';
import { slanting } from './lie.js';

const LINE = 8;                                            // a track that runs on this far past the platform is a line
const BACK = 4;                                            // the ladder may start this many tiles further out than it needs to

/** Tile k past end e (-1/+1) of lane o. */
export const past = (s, o, e, k) => laneTile(s, o, e > 0 ? s.len + k : -1 - k);
/** The side a train leaves a lane by at end e, and its heading. */
const outSide = (s, e) => (s.axis ? (e > 0 ? 1 : 3) : (e > 0 ? 0 : 2));
const heading = (s, e) => (s.axis ? (e > 0 ? 2 : 6) : (e > 0 ? 0 : 4));

/** Does lane o run on past end e as part of a line (a switch, a depot, or far enough)? tr: the track, or an overlay of it. */
export function runsOn(st, tr, s, o, e) {
  let [x, y] = past(s, o, e, -1), p = s.axis, out = outSide(s, e);
  for (let n = 0; n < LINE; n++) {
    const ends = endsAt((a, b) => tr.bitsAt(a, b), x, y, out, (a, b, q, l) => tr.sideZ(a, b, q, l)), i = ends.findIndex(q => q.x === x && q.y === y && q.p === p), on = partnersAt(ends)[i] || [];
    if (!on.length) return false;
    if (on.length > 1 || ends.length > 2) return true;
    ({ x, y, p } = ends[on[0]]); if (st.blocks(x, y)) return true;
    out = otherSide(p, ends[on[0]].s);
  }
  return true;
}
/** Tile k past the end of lane o is straight level track of the lane at height z (a switch on it is fine). */
function plainAt(tr, s, o, e, k, z) {
  const [x, y] = past(s, o, e, k), sd = outSide(s, e);
  return !!(tr.bitsAt(x, y) & (s.axis ? BIT.Y : BIT.X)) && tr.sideZ(x, y, sd) === z && tr.sideZ(x, y, (sd + 2) & 3) === z;
}

/** Lane `a` led into lane `b` from tile k past end e, on overlay tr: { pieces, meet (the tile past the end where it has joined) } or { why, at }. */
function slant(st, tr, s, a, b, e, k, z) {
  const d = b - a, meet = k + Math.abs(d), h = heading(s, e), [x, y] = past(s, a, e, 0);
  for (let i = 0; i <= meet; i++) if (!plainAt(tr, s, b, e, i, z) || st.blocks(...past(s, b, e, i))) return { why: 'throatLine', at: past(s, b, e, i) };
  const right = (d > 0) === (h === 0 || h === 6), [t, u] = right ? ['R', 'L'] : ['L', 'R'];
  const r = planPieces(tr, { x, y, side: (outSide(s, e) + 2) & 3, h, z }, [[...(k ? [`${k}S`] : []), t, `${2 * Math.abs(d) - 1}S`, u]]);
  if (r.error) return { why: 'throatRoom', at: past(s, a, e, k) };
  const bad = r.pieces.find(q => st.blocks(q.x, q.y)); if (bad) return { why: 'taken', at: [bad.x, bad.y] };
  return { pieces: r.pieces, meet };
}

/**
 * The connections of station s (as it will be), when `laid` ([{ x, y, p, za, zb }]) has been laid for its new
 * tracks. Returns { pieces, signals: [{ x, y, p, s, kind (null: taken away) }], joined (tracks joined, both ends together),
 * short (a train that calls here will stand on the switches), bad: [{ why, at }] (what can't be joined) } or null when no track is loose at an end where a line goes on.
 */
export function planThroat(st, s, laid = []) {
  if (isYard(s.cls) || slanting(s.axis)) return null;
  const z = st.railZ(s), base = overlay(st.track), out = { pieces: [], signals: [], joined: 0, short: false, bad: [] };
  const longest = Math.max(0, ...st.world.trains.all().filter(t => t.orders.some(o => o.id === s.id && o.mode !== 'pass')).map(t => t.len)), over = Math.max(1, Math.ceil(longest + MARGIN - s.len));      // a train keeps MARGIN of track behind it
  let any = false; for (const q of laid) base.add(q.x, q.y, q.p, q.za, q.zb);
  for (const e of [-1, 1]) {
    const on = s.tracks.filter(o => runsOn(st, base, s, o, e)), loose = s.tracks.filter(o => !on.includes(o));
    if (!on.length || !loose.length) continue;
    any = true;
    const first = o => { for (let i = 0; i < LINE + BACK; i++) if (!plainAt(base, s, o, e, i, z)) return i; return -1; };      // where a lane leaves the straight (-1: it doesn't)
    const from = Math.max(over, ...on.filter(o => first(o) >= 0 && loose.some(a => on.some(b => (o - a) * (o - b) < 0))).map(first));      // not across an earlier ladder
    let best = null;
    for (const k of [...Array.from({ length: BACK + 1 }, (_, i) => from + i), ...Array.from({ length: from }, (_, i) => from - 1 - i)]) {
      if (best?.n === loose.length) break;
      const tr = overlay(base), t = { k, n: 0, pieces: [], meets: new Map(), ways: [], bad: [] };
      for (const a of [...loose].sort((p, q) => Math.min(...on.map(o => Math.abs(o - p))) - Math.min(...on.map(o => Math.abs(o - q))))) {
        let bad = null;
        for (const b of [...on].sort((p, q) => Math.abs(p - a) - Math.abs(q - a) || p - q)) {
          const r = slant(st, tr, s, a, b, e, k, z), why = r.why ? { code: r.why, x: r.at[0], y: r.at[1] } : r.pieces.length ? checkPlan(st.track, [...laid, ...out.pieces, ...t.pieces, ...r.pieces]).reasons[0] : null;
          if (why) { bad = !bad || bad.why === 'throatLine' ? { why: why.code, at: [why.x, why.y] } : bad; continue; }
          for (const q of r.pieces) tr.add(q.x, q.y, q.p, q.za, q.zb);
          t.pieces.push(...r.pieces); t.n++; t.ways.push(a, b); t.meets.set(b, Math.max(r.meet, t.meets.get(b) || 0)); bad = null; break;
        }
        if (bad) t.bad.push(bad);
      }
      if (!best || t.n > best.n) best = { ...t, tr };
    }
    out.pieces.push(...best.pieces); out.joined += best.n; out.bad.push(...best.bad);
    if (!best.n) continue;
    if (best.k < over) out.short = true;
    const side = outSide(s, e), free = (x, y, sd) => {      // plain track goes on there, and no signal stands there yet
      const ends = endsAt((a, b) => best.tr.bitsAt(a, b), x, y, sd, (a, b, q, l) => best.tr.sideZ(a, b, q, l));
      return ends.length === 2 && partnersAt(ends)[0].length === 1 && !st.world.signals.get(x, y, s.axis, sd);
    };
    const put = ([x, y], sd) => { if (!free(x, y, sd)) return false; out.signals.push({ x, y, p: s.axis, s: sd, kind: 'path' }); return true; };
    const leaving = (o, to) => { for (let i = -1; i <= to; i++) if (st.world.signals.get(...past(s, o, e, i), s.axis, side)) return true; return false; };
    for (const o of s.tracks) {                            // for trains that leave: where the slant begins; an earlier ladder's own track: where that one begins
      const at = best.ways.includes(o) ? best.k : on.includes(o) ? first(o) : -1; if (at < 0 || leaving(o, Math.max(at, best.meets.get(o) || 0))) continue;
      for (let i = at - 1; i >= -1; i--) if (put(past(s, o, e, i), side)) break;
    }
    for (const [b, meet] of best.meets) for (let k = 0; k <= meet; k++) {      // a signal for trains that come, from an earlier ladder, would stand between the switches
      const [x, y] = past(s, b, e, k), old = st.world.signals.get(x, y, s.axis, (side + 2) & 3); if (old) out.signals.push({ x, y, p: s.axis, s: (side + 2) & 3, kind: null });
    }
    if (on.filter(o => first(o) < 0).length > 1) for (const [b, meet] of best.meets) for (let k = meet + 1; k <= meet + 3; k++) if (plainAt(best.tr, s, b, e, k, z) && !st.blocks(...past(s, b, e, k)) && put(past(s, b, e, k), (side + 2) & 3)) break;
  }
  return any ? out : null;
}

/** The connections alone, for a station that stands: { kind: 'join', id, result, pieces, signals, throat, tiles, cost: 0, why } or null. */
export function planJoin(st, s) {
  const t = planThroat(st, s); if (!t) return null;
  return { kind: 'join', id: s.id, result: { ...s, tracks: [...s.tracks] }, tiles: [], islands: [], bad: t.bad, pieces: t.pieces, signals: t.signals, throat: t, cost: 0, why: t.joined ? null : t.bad[0]?.why || 'throatRoom' };
}
