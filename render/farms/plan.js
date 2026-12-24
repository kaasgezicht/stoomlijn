// A farm's year (PLAN §79): which work is done on which field and when, and where the machines are at any moment. It follows from
// the map, the farm's number and the tick alone, so it is not saved and the simulation knows nothing of it.
// One field bears corn while the other lies in grass, and the next year they change places:
//   corn   sown in spring, cut and threshed by the combine in late summer, its straw brought in; grass sown under it takes over
//   grass  mown and brought in as hay in early summer, ploughed in autumn; it lies in furrows till spring
// The machines leave the yard in the morning and are home before dark (sim/clock.js lightHour: a day and a night a month).
import { TICKS_PER_MONTH, TICKS_PER_YEAR } from '../../sim/clock.js';
import { TILE } from '../../sim/map.js';
import { hash } from '../voxel.js';
import { groundOf, wayOver, smoothPath, along, turnTo } from './ground.js';

const M = TICKS_PER_MONTH, TRAVEL = 0.8;                                       // world units a tick on the way
/** Work: the field it is for (0 corn, 1 grass), the month it may start, how wide a strip it does, its pace, how far before (+) or behind the machine's middle the tool is. */
export const JOBS = [
  { kind: 'sow', role: 0, from: 0.05, wide: 16, pace: 0.24, reach: -15, tool: 'farm.drill' },
  { kind: 'mow', role: 1, from: 2.6, wide: 11, pace: 0.216, reach: -13, tool: 'farm.mower' },
  { kind: 'hay', role: 1, from: 3.8, wide: 16, pace: 0.24, reach: -13, tool: 'farm.cart' },
  { kind: 'reap', role: 0, from: 5, wide: 16, pace: 0.204, reach: 12, tool: null },
  { kind: 'straw', role: 0, from: 6.4, wide: 16, pace: 0.24, reach: -13, tool: 'farm.cart' },
  { kind: 'plough', role: 1, from: 7.5, wide: 11, pace: 0.204, reach: -15, tool: 'farm.plough' },
];
const LEAVE = 6.2, HOME = 20.8;                                                // hours of the light
const at = (month, hour) => month * M + (hour - 8) / 24 * M;

/** Rows up and down a field l long and w wide in strips of about `wide`, turning on the headland: points [along, across], as smoothPath takes them. */
export function rowsOver(l, w, wide) {
  const n = Math.max(1, Math.round(w / wide)), b = w / n, r = b / 2, out = []; let up = true;
  for (let i = 0; i < n; i++, up = !up) {
    const c = (i + 0.5) * b, a = up ? 0 : l, z = up ? l : 0, d = up ? 1 : -1; out.push([i ? a + d * b : a, c, 1]);
    if (i === n - 1) { out.push([z, c, 1]); break; }
    for (let k = 0; k <= 14; k++) { const t = -Math.PI / 2 + k / 14 * Math.PI; out.push([z - d * b + d * r * Math.cos(t), c + r + r * Math.sin(t), 1]); }
  }
  return { pts: out, wide: b };
}

/** Which strip each half unit of a field belongs to, for one way of driving over it: how far along the way it is done (`when`), how far to the side of the machine's middle it lies (`side`). */
export function sweep(l, w, wide) { const it = sweepIn(l, w, wide); for (;;) { const r = it.next(); if (r.done) return r.value; } }
/** The same, some of it at a time. */
function* sweepIn(l, w, wide) {
  const { pts, wide: b } = rowsOver(l, w, wide), path = smoothPath(pts, 0, 0.5), nx = l * 2, ny = w * 2, when = new Float32Array(nx * ny).fill(-1), side = new Float32Array(nx * ny); yield;
  for (let k = 0; k < path.n; k++) {
    if (k % 200 === 199) yield;
    const i = Math.max(1, k), dx = path.x[i] - path.x[i - 1], dy = path.y[i] - path.y[i - 1], q = Math.hypot(dx, dy) || 1, sx = -dy / q, sy = dx / q;
    for (let v = -b / 2 + 0.125; v < b / 2; v += 0.25) {
      const X = Math.floor((path.x[k] + sx * v) * 2), Y = Math.floor((path.y[k] + sy * v) * 2); if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
      const c = Y * nx + X; if (when[c] < 0 || Math.abs(v) < Math.abs(side[c]) - 0.3) { if (when[c] < 0) when[c] = k * path.step; side[c] = v; }
    }
  }
  // the corners no turn reaches are done with what lies next to them
  let left = []; for (let c = 0; c < when.length; c++) if (when[c] < 0) left.push(c); yield;
  for (let round = 0; left.length && round < 60; round++) {
    const next = [], from = [], had = left;
    for (const c of had) { const x = c % nx, q = x > 0 && when[c - 1] >= 0 ? c - 1 : x < nx - 1 && when[c + 1] >= 0 ? c + 1 : c >= nx && when[c - nx] >= 0 ? c - nx : c + nx < when.length && when[c + nx] >= 0 ? c + nx : -1; from.push(q); if (q < 0) next.push(c); }
    had.forEach((c, i) => { const q = from[i]; if (q >= 0) { when[c] = when[q]; side[c] = side[q] + (side[q] < 0 ? -0.5 : 0.5); } }); left = next; if (round % 8 === 7) yield;
  }
  return { l, w, nx, ny, when, side, wide: b, length: path.length, pts };
}

const swept = new Map();
export const sweepOf = (l, w, wide) => { const k = `${l} ${w} ${wide}`; let s = swept.get(k); if (!s) swept.set(k, s = sweep(l, w, wide)); return s; };
/** Work it out some at a time, for sweepOf to have it. */
export function* sweepInPieces(l, w, wide) { const k = `${l} ${w} ${wide}`; if (!swept.has(k)) swept.set(k, yield* sweepIn(l, w, wide)); }

/** From along-and-across of a field to units from the farm's corner; which corner the work starts in was chosen when the farm was laid out. */
const placeOf = (f, l, w) => ([a, c, q]) => { if (f.fa) a = l - a; if (f.fc) c = w - c; return f.along ? [f.x * TILE + c, f.y * TILE + a, q] : [f.x * TILE + a, f.y * TILE + c, q]; };
export const sizeOf = f => (f.along ? [f.h * TILE, f.w * TILE] : [f.w * TILE, f.h * TILE]);
const tileOf = p => [Math.floor(p[0] / TILE), Math.floor(p[1] / TILE)], mid = ([x, y]) => [(x + 0.5) * TILE, (y + 0.5) * TILE];

/** The end of every trip: in past the stand, round, and stop facing out. */
function stand(s) {
  const c = [(s.x + (1 + s.dx) / 2) * TILE, (s.y + (1 + s.dy) / 2) * TILE], put = (a, b) => [c[0] + s.dx * a - s.dy * b, c[1] + s.dy * a + s.dx * b, 1], out = [put(12, 4.6), put(-8, 4.6)];
  for (let k = 1; k < 10; k++) { const t = k / 10 * Math.PI; out.push(put(-8 - 4.6 * Math.sin(t), 4.6 * Math.cos(t))); }
  return [...out, put(-8, -4.6), put(-2, -2.6), put(3, 0)];
}

/** Everything about a farm that lasts: its ground, its stands, the days of both kinds of year. */
export function planFarm(map, farm) {
  const g = groundOf(map, farm); if (!g) return null;
  const f = { id: farm.id, ground: g, fields: g.fields, stands: g.parks.map(stand), years: [null, null], late: hash(farm.id, 41) * 0.55, early: (hash(farm.id, 42) - 0.5) * 1.2 };
  if (!f.stands.length) f.fields = [];
  for (const q of f.fields) {                                                  // the corner nearest to the yard, by the way there
    const [l, w] = sizeOf(q), from = [g.parks[0].x + g.parks[0].dx, g.parks[0].y + g.parks[0].dy], stay = [g.parks[0].x, g.parks[0].y]; let best = null;
    for (const fa of [0, 1]) for (const fc of [0, 1]) { q.fa = fa; q.fc = fc; const p = placeOf(q, l, w)([4, 6]), way = wayOver(g, from, tileOf(p), stay); if (way.length && (!best || way.length < best.n)) best = { n: way.length, fa, fc }; }
    if (!best) q.cut = true; else Object.assign(q, { fa: best.fa, fc: best.fc });
  }
  f.fields = f.fields.filter(q => !q.cut);
  return f;
}

/** The trips of a year: [{ job, field, t0 (it leaves), path, s0, s1 (where the work begins and ends on it), done (how far the work was), t1.. }], by time. odd: which field bears corn. */
export function tripsOf(f, odd) { if (!f.years[odd]) for (const _ of tripsInPieces(f, odd)); return f.years[odd]; }
/** The same work, a part of a trip at a time. */
export function* tripsInPieces(f, odd) {
  const out = [], g = f.ground; let free = -1e9;
  for (const job of JOBS) {
    const q = f.fields.find(v => (v.id + odd) % 2 === job.role); if (!q) continue;
    const [l, w] = sizeOf(q); yield* sweepInPieces(l, w, job.wide); const sw = sweepOf(l, w, job.wide), place = placeOf(q, l, w), rows = smoothPath(sw.pts.map(place), 0, 0.5), k = job.kind === 'reap' && f.stands[1] ? 1 : 0, park = g.parks[k], home = f.stands[k], nose = [park.x + park.dx, park.y + park.dy], tail = [park.x, park.y], all = sw.length + Math.max(0, -job.reach);
    yield; let day = Math.floor(job.from + f.late), done = 0; while (at(day, LEAVE + f.early) < Math.max(free, at(job.from + f.late, 8))) day++;
    for (let guard = 0; done < all - 0.01 && guard < 6; guard++, day++) {
      const t0 = at(day, LEAVE + f.early), end = at(day, HOME + f.early), A = leadIn(g, home, nose, tail, poseOn(rows, done)), a0 = smoothPath(home).length, out0 = A.length - a0, can = (end - t0 - (out0 * 2.2 + 120) / TRAVEL) * job.pace;
      const rest = all - done, todo = rest < can + 12 ? rest : Math.max(30, can), stop = done + todo, own = []; yield; for (let s = done + 0.5; s < Math.min(stop, sw.length); s += 0.5) own.push([...along(rows, s), 1]);
      yield; const B = leadHome(g, home, nose, tail, poseOn(rows, Math.min(stop, sw.length))); yield; const path = smoothPath([...pts(A), ...own, ...pts(B)], 0, 0.5);
      const s0 = a0, s1 = A.length, s2 = s1 + todo, t1 = t0 + (s1 - s0) / TRAVEL, t2 = t1 + todo / job.pace, t3 = t2 + (path.length - s2) / TRAVEL;
      out.push({ job, field: q, t0, t1, t2, t3, path, s0, s1, s2, done, stop, stand: k, first: !done, last: stop >= all - 0.01 }); done = stop; free = t3; yield;
    }
  }
  f.years[odd] = out;
}
const poseOn = (rows, s) => { const e = Math.min(s, rows.length), a = along(rows, Math.max(0, e - 0.6)), b = along(rows, Math.max(0.6, e)), c = along(rows, e); return [...c, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
const within = (g, p) => [Math.max(0, Math.min(g.w - 1, Math.floor(p[0] / TILE))), Math.max(0, Math.min(g.h - 1, Math.floor(p[1] / TILE)))], facing = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
/** From the stand (home: its last points) over free tiles to a place and heading in the field. */
function leadIn(g, home, nose, tail, to) {
  const way = wayOver(g, nose, within(g, to), tail).slice(0, -1).map(mid), rest = way.length > 2 ? way.slice(0, -1) : way, a = smoothPath([...home, ...rest], 9), e = a.n - 1;
  return smoothPath([...pts(a), ...turnTo([a.x[e], a.y[e], facing([a.x[e - 1], a.y[e - 1]], [a.x[e], a.y[e]])], to).slice(1)], 0, 0.5);
}
/** And back, round into the stand. */
function leadHome(g, home, nose, tail, from) {
  const way = wayOver(g, within(g, from), nose, tail).slice(1, -1).map(mid), rest = way.length > 2 ? way.slice(1) : way, start = [home[0][0], home[0][1], facing(home[0], home[1])], out = []; let p = from;
  if (rest.length > 1) { const lane = smoothPath(rest, 9), e = lane.n - 1; out.push(...turnTo(p, [lane.x[0], lane.y[0], facing([lane.x[0], lane.y[0]], [lane.x[1], lane.y[1]])]), ...pts(lane).slice(1)); p = [lane.x[e], lane.y[e], facing([lane.x[e - 1], lane.y[e - 1]], [lane.x[e], lane.y[e]])]; }
  out.push(...turnTo(p, start), ...home.slice(1)); return smoothPath(out, 0, 0.5);
}
const pts = p => Array.from({ length: p.n }, (_, i) => [p.x[i], p.y[i], 1]);

export const yearOf = tick => Math.floor(tick / TICKS_PER_YEAR);
/** How far along its path a trip is at a tick of its year. */
export const reachOf = (r, t) => (t <= r.t0 ? r.s0 : t < r.t1 ? r.s0 + (t - r.t0) * TRAVEL : t < r.t2 ? r.s1 + (t - r.t1) * r.job.pace : t < r.t3 ? r.s2 + (t - r.t2) * TRAVEL : r.path.length);

/** What is out or at home at a tick: [{ stand, trip or null, s, moving, working, load (0..1) }], for the engine and the combine. */
export function crewsAt(f, tick) {
  if (!f.stands.length) return [];
  const odd = (yearOf(tick) + f.id) & 1, t = tick - yearOf(tick) * TICKS_PER_YEAR, trips = tripsOf(f, odd), night = M / 4;
  // a job's tools stay on overnight; they are changed in the small hours before a new one
  let now = null; for (const r of trips) if (t >= r.t0 - night && t < r.t3 + night && !(now && t < now.t3 + night && t < r.t0 - night * 0.5)) now = r;
  const res = [];
  for (let k = 0; k < Math.max(1, f.stands.length); k++) {
    const mine = now && (now.stand === k) ? now : null, reap = mine ? mine.job.kind === 'reap' : k === 1; if (!mine && k > 0 && !f.stands[k]) continue;
    const s = mine ? reachOf(mine, t) : 0; res.push({ combine: reap, trip: mine, s, stand: k, moving: !!mine && t > mine.t0 && t < mine.t3, working: !!mine && t >= mine.t1 && t < mine.t2, load: mine ? Math.max(0, Math.min(1, (t - mine.t1) / (mine.t2 - mine.t1))) : 0 });
  }
  return res;
}

/** How far each job on a field has come in the year of a tick: { corn (is it the corn's year), t (ticks into the year), did: { sow, mow... : units along its way, -1 not begun, Infinity done } }. */
export function workOn(f, q, tick) {
  const y = yearOf(tick), odd = (y + f.id) & 1, t = tick - y * TICKS_PER_YEAR, corn = (q.id + odd) % 2 === 0, did = {};
  for (const j of JOBS) if ((j.role === 0) === corn) did[j.kind] = -1;
  for (const r of tripsOf(f, odd)) if (r.field === q && t >= r.t1) did[r.job.kind] = t >= r.t2 && r.last ? Infinity : r.done + Math.min(r.stop - r.done, (t - r.t1) * r.job.pace) + r.job.reach;
  return { corn, t, month: t / M, did };
}
