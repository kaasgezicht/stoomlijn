// A station where the track isn't level, or its straight is too short (PLAN §85, R3b): the track is laid level for it and
// the land with it, for a price. planLevelled looks for the stretch and the height that disturb the line least:
//   - the platforms' tiles lie at one height; beyond them the line rises or falls back to where it was, as steeply as it may.
//     Switches, bridges, stations and trains keep their height: the line must be back at its own before them;
//   - too short a straight runs on past a line's end, or into its curve: then the line beyond is led another way, back
//     to itself (rejoin);
//   - beside or in line with a station (that it joins) it takes that station's height, along a yard one height for the row.
// The rest is planned as for level track, on a view of the track as it will be. The plan's `relay` is what must be laid
// first (sim/build/relay.js does it): { keep: pieces that change height, lift, lay, z, check (checkPlan's), tiles }.
import { STATION_CLASSES as C } from '../data.js';
import { FLAG } from '../map.js';
import { PIECES, DX, DY, opposite, otherSide, headingOut, turn, piecesOf } from '../track/bits.js';
import { NONE, maxRise } from '../track/track.js';
import { pieceFor } from '../track/lay.js';
import { checkPlan, overlay, yardLevel } from '../build/plan.js';
import { axisOf, placeOf, alongOf, cellAt, originOf, sidesOf, piecesFor } from './lie.js';
import { planStation, joinable } from './stationplan.js';
import { isYard, rowIndustry } from './yardplan.js';

const MENDS = new Set(['notLevel', 'tooShort', 'joinGap', 'sideTrack', 'sideHeight', 'yardRowTrack']);
const AWAY = 14, TRIES = 6, RAMP = 60;               // pieces of the line that may be led another way; heights tried; pieces a slope may take
const FUNDS = ['money', 'wood', 'iron'];

/** A view of the track without some pieces. */
function without(track, lift) {
  const v = Object.create(track), gone = new Map(); v.base = track;
  for (const q of lift) { const t = q.y * track.w + q.x; gone.set(t, (gone.get(t) || 0) | PIECES[q.p].bit); }
  v.bitsAt = (x, y) => track.bitsAt(x, y) & ~(gone.get(y * track.w + x) || 0);
  return v;
}
const zOf = (p, side, near, far) => (PIECES[p].sides[0] === side ? { za: near, zb: far } : { za: far, zb: near });

/** The piece the line goes on with from head { x, y, side, h }: { p, z (its far height) }, null at its end, 'fixed' where it can't be moved. */
function onward(st, { x, y, side, h }) {
  const tr = st.track, bits = tr.bitsAt(x, y), here = piecesOf(bits).filter(p => PIECES[p].sides.includes(side));
  if (!here.length) return null;
  const [p] = here, out = otherSide(p, side);
  if (piecesOf(bits).length > 1 || PIECES[p].layer || st.blocks(x, y) || Math.abs(turn(h, headingOut(p, out))) > 1) return 'fixed';
  return { p, z: tr.sideZ(x, y, out) };
}
const step = ({ x, y, side }, p) => { const out = otherSide(p, side); return { x: x + DX[out], y: y + DY[out], side: opposite(out), h: headingOut(p, out) }; };

/** From head, at height z where the line has another: the pieces that bring it back to its own height, or null if there is no room. */
function ramp(st, head, z) {
  const out = []; let h = head;
  for (let k = 0; k < RAMP; k++) {
    const q = onward(st, h); if (q === null || st.track.sideZ(h.x, h.y, h.side) === z) return out;
    if (q === 'fixed') return null;
    const r = maxRise(q.p), far = Math.max(z - r, Math.min(z + r, q.z));
    out.push({ x: h.x, y: h.y, p: q.p, ...zOf(q.p, h.side, z, far) }); h = step(h, q.p); z = far;
  }
  return null;
}

/** The line from `from` led anew to the old line, which it left at head `old`: { lift, lay, head, z } (z: the height it comes to), or null. */
function rejoin(st, from, old, z) {
  const tr = st.track, m = tr.map, line = [], goals = new Map(), key = q => ((q.y * m.w + q.x) * 4 + q.side) * 8 + q.h;
  let h = old;
  for (let k = 0; k <= AWAY; k++) {
    const q = onward(st, h); goals.set((h.y * m.w + h.x) * 4 + h.side, { k, h, q });
    if (!q || q === 'fixed') break;
    line.push({ x: h.x, y: h.y, p: q.p, z: q.z }); h = step(h, q.p);
  }
  const nth = new Map(line.map((q, i) => [q.y * m.w + q.x, i]));
  const free = ({ x, y }) => x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1 && !st.blocks(x, y) && !(m.flagsAt(x, y) & (FLAG.water | FLAG.built)) && (!tr.bitsAt(x, y) || nth.has(y * m.w + x));
  const open = [{ ...from, cost: 0, was: null, p: -1 }], best = new Map([[key(from), 0]]);
  for (let n = 0; open.length && n < 1500; n++) {
    let i = 0; for (let j = 1; j < open.length; j++) if (open[j].cost < open[i].cost) i = j;
    const a = open.splice(i, 1)[0]; if (a.cost > best.get(key(a))) continue;
    const g = a.was && goals.get((a.y * m.w + a.x) * 4 + a.side);
    if (g && (!g.q || g.q === 'fixed' ? Math.abs(turn(a.h, g.h.h)) < 1 : Math.abs(turn(a.h, headingOut(g.q.p, otherSide(g.q.p, a.side)))) < 2)) {
      const path = []; for (let b = a; b.was; b = b.was) path.unshift({ x: b.was.x, y: b.was.y, side: b.was.side, p: b.p });
      if (path.every(q => (nth.get(q.y * m.w + q.x) ?? -1) < g.k) && new Set(path.map(q => q.y * m.w + q.x)).size === path.length) {
        const goal = tr.sideZ(g.h.x, g.h.y, g.h.side), lay = [];
        for (const q of path) { const r = maxRise(q.p), far = goal === NONE ? z : Math.max(z - r, Math.min(z + r, goal)); lay.push({ x: q.x, y: q.y, p: q.p, ...zOf(q.p, q.side, z, far) }); z = far; }
        return { lift: line.slice(0, g.k), lay, head: { ...g.h, h: a.h }, z };
      }
    }
    if (Math.abs(a.x - from.x) + Math.abs(a.y - from.y) > AWAY || !free(a)) continue;
    for (const t of [0, 1, 7]) {
      const p = pieceFor(a.side, (a.h + t) % 8); if (p < 0) continue;
      const b = { ...step(a, p), cost: a.cost + PIECES[p].len + (t ? 1.5 : 0), was: a, p }, k = key(b);
      if (b.cost < (best.get(k) ?? Infinity)) { best.set(k, b.cost); open.push(b); }
    }
  }
  const last = goals.get((h.y * m.w + h.x) * 4 + h.side);                             // a loose end near by: all of it moves along
  if (!last || last.q || !line.length) return null;
  const lay = []; let a = { ...from };
  for (const q of line) {
    const p = q.p, r = maxRise(p), far = Math.max(z - r, Math.min(z + r, q.z));
    if (!free(a)) return null;
    lay.push({ x: a.x, y: a.y, p, ...zOf(p, a.side, z, far) }); a = step(a, p); z = far;
  }
  return { lift: line, lay, head: a, z, loose: true };
}

/** The line with tiles lo..hi of a row level at z: { keep, lift, lay, tiles } or null. nat: the straight there is now, `ends`: is it a line's end there. */
function relay(st, { axis, cell, nat, ends }, lo, hi, z) {
  const keep = [], lift = [], lay = [];
  for (let k = lo; k <= hi; k++) { const [x, y, p] = cell(k); (k >= nat[0] && k <= nat[1] ? keep : lay).push({ x, y, p, za: z, zb: z }); }
  for (const sg of [-1, 1]) {
    const far = sg < 0 ? lo : hi, edge = nat[sg < 0 ? 0 : 1], head = k => { const [x, y, p] = cell(k + sg), { into, h } = sidesOf(axis, p, sg); return { x, y, side: into, h }; };
    if (sg * (far - edge) <= 0) { const r = ramp(st, head(far), z); if (!r) return null; keep.push(...r); continue; }
    if (ends[sg < 0 ? 0 : 1]) continue;                                             // past the end of a line
    const r = rejoin(st, head(far), head(edge), z), on = r && (r.loose ? [] : ramp(st, r.head, r.z)); if (!on) return null;
    lift.push(...r.lift); lay.push(...r.lay); keep.push(...on);
  }
  return { keep, lift, lay, z };
}

/** Stretches of n tiles round tile k within [a, b], the most central first. */
function* windows(k, n, a, b) {
  const mid = k - ((n - 1) >> 1), los = []; for (let lo = Math.max(a, k - n + 1); lo <= Math.min(k, b - n + 1); lo++) los.push(lo);
  yield* los.sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid) || p - q);
}

/** The plan of a station for spec, with the line levelled or lengthened for it, or `plain` (planStation's) when that isn't what stops it. */
export function planLevelled(st, spec, plain = planStation(st, spec)) {
  const drag = spec.x2 !== undefined, { x, y, cls = 'station' } = spec, tr = st.track, b = tr.bitsAt(x, y), axis = axisOf(b);
  if (axis < 0 || st.blocks(x, y) || (axis > 1 && isYard(cls))) return plain;
  const along = (px, py) => alongOf(axis, px, py), [k0, across] = placeOf(axis, x, y, piecesOf(b)[0]), cell = k => cellAt(axis, k, across), at = k => cell(k).slice(0, 2), end = drag ? along(spec.x2, spec.y2) : k0;
  const got = plain.why ? 0 : plain.result.len, asked = Math.min(Math.abs(end - k0) + 1, piecesFor(axis, C[cls].maxLen));
  if (plain.why ? !MENDS.has(plain.why) : !drag || got >= asked || plain.kind !== 'new') return plain;
  const axial = k => { const [i, j, p] = cell(k); return tr.inside(i, j) && tr.bitsAt(i, j) === 1 << p && !st.blocks(i, j); };
  const nat = [k0, k0]; while (axial(nat[0] - 1)) nat[0]--; while (axial(nat[1] + 1)) nat[1]++;
  const isEnd = (k, sg) => { const [i, j, p] = cell(k + sg), { into } = sidesOf(axis, p, sg); return !tr.sideUsed(i, j, into) || !piecesOf(tr.bitsAt(i, j)).some(q => PIECES[q].sides.includes(into)); };
  const row = { axis, cell, nat, ends: [isEnd(nat[0], -1), isEnd(nat[1], 1)] }, min = piecesFor(axis, C[cls].minLen), most = piecesFor(axis, C[cls].maxLen), heights = (lo, hi) => { const s = []; for (let k = Math.max(lo, nat[0]); k <= Math.min(hi, nat[1]); k++) s.push(...tr.pieceZ(...cell(k))); return s; };

  /** Tiles lo..hi at height z (null: the best): the station's plan with the relay, or null. */
  const attempt = (lo, hi, want = null) => {
    const zs = heights(lo, hi), away = z => zs.reduce((a, v) => a + Math.abs(v - z), 0), list = want !== null ? [want] : [...new Set(zs)].sort((a, c) => away(a) - away(c) || a - c);
    for (const z of list.slice(0, TRIES)) {
      const r = relay(st, row, lo, hi, z); if (!r) continue;
      r.keep = r.keep.filter(q => { const [za, zb] = tr.pieceZ(q.x, q.y, q.p); return za !== q.za || zb !== q.zb; });
      const moved = [...r.keep, ...r.lift], pieces = [...r.keep, ...r.lay], base = without(tr, moved);
      if (!pieces.length || moved.some(q => st.world.trains?.occupied(q.x, q.y))) continue;
      r.check = checkPlan(base, pieces); if (r.check.status === 'red') continue;
      const view = overlay(base); for (const q of pieces) view.add(q.x, q.y, q.p, q.za, q.zb);
      const st2 = Object.create(st, { track: { value: view } }), [ax, ay] = at(lo), [bx, by] = at(hi);
      let p = planStation(st2, isYard(cls) ? spec : { ...spec, x: ax, y: ay, x2: bx, y2: by }); if (p.why) continue;
      return { ...p, relay: r, view: st2 };
    }
    return null;
  };

  if (isYard(cls)) {
    const i = rowIndustry(st.world, x, y, cls), [a, c] = i ? [along(i.track[0], i.track[1]), along(i.track[2], i.track[3])] : [1, 0];
    if (a > c || a < nat[0] || c > nat[1]) return plain;
    return attempt(a, c, yardLevel(st.world.map, i) * 4) || attempt(a, c) || plain;
  }
  const dir = Math.sign(end - k0), room = [row.ends[0] ? nat[0] - min : nat[0], row.ends[1] ? nat[1] + min : nat[1]];
  // a station it would join: that one's height, and all the way to it or beside it
  const j = spec.separate ? null : joinable(st, { axis, across, lo: Math.min(k0, end), hi: Math.max(k0, end) }), s = j?.s || j;
  if (s) {
    const a0 = originOf(s)[0], a1 = a0 + s.len - 1, z = st.railZ(s);
    const [lo, hi] = j.how === 'track' ? [a0, a1] : k0 < a0 ? [Math.min(k0, end), a0 - 1] : [a1 + 1, Math.max(k0, end)];
    return (lo >= nat[0] && hi <= nat[1] && attempt(lo, hi, z)) || plain;
  }
  if (drag) {
    for (let n = asked; n > Math.max(got, min - 1); n--) { const lo = dir < 0 ? k0 - n + 1 : k0, hi = lo + n - 1; if (lo < nat[0] || hi > nat[1]) continue; const p = attempt(lo, hi); if (p) return p; }
    if (got) return plain;
  }
  const want = drag ? min : Math.max(min, Math.min(spec.len ?? piecesFor(axis, C[cls].defLen), most, nat[1] - nat[0] + 1));
  for (let n = want; n >= min; n--) for (const lo of windows(k0, n, ...room)) { const p = attempt(lo, lo + n - 1); if (p) return p; }
  for (const lo of windows(k0, min, k0 - min + 1, k0 + min - 1)) { const p = attempt(lo, lo + min - 1); if (p) return p; }      // into the curves
  return { why: plain.why === 'tooShort' ? 'noLonger' : plain.why === 'notLevel' ? 'noLevel' : plain.why, at: plain.at };
}

/** Is it only the cash or the goods that stop this plan? */
export const canStand = p => !!p && (!p.why || FUNDS.includes(p.why));
