// The ground of a farm (PLAN §79): which of its tiles are field, which a machine can cross, where the machines stand at night and how
// they get from there to the work. Everything follows from the map as it is now, so nothing is stored: track laid through a field takes
// that part out of work, and a farm whose yard is cut off stays at home. Distances in world units, from the farm's own corner.
import { TILE, GROUND, FLAG } from '../../sim/map.js';

const isField = g => g === GROUND.wheat || g === GROUND.plough;
/** The largest block of whole tiles in a list [[x, y]], as [x, y, w, h]; null when there is none of at least 2 by 2. */
export function largest(tiles) {
  const has = new Set(tiles.map(([x, y]) => `${x},${y}`)); let best = null;
  for (const [x, y] of tiles) for (let w = 2; w <= 9; w++) {
    let h = 0; for (; h < 9; h++) { let full = true; for (let i = 0; i < w && full; i++) full = has.has(`${x + i},${y + h}`); if (!full) break; }
    if (h >= 2 && (!best || w * h > best[2] * best[3])) best = [x, y, w, h];
  }
  return best;
}

/** What lies on a farm: { x, y, w, h, fields: [{ x, y, w, h (tiles, from the farm's corner), along (rows along x: 0, y: 1) }], free(x, y), parks }. */
export function groundOf(map, farm) {
  const { x: fx, y: fy, w, h } = farm, site = `f${farm.id}`, t = (x, y) => (fy + y) * map.w + fx + x, objs = map.objectsIn(fx, fy, fx + w - 1, fy + h - 1).filter(o => o.site === site), house = objs.find(o => o.kind === 'farmhouse'), barn = objs.find(o => o.kind === 'barn');
  const taken = new Set(); for (const o of map.objectsIn(fx, fy, fx + w - 1, fy + h - 1)) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) taken.add(`${o.x + i - fx},${o.y + j - fy}`);
  const clear = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !taken.has(`${x},${y}`) && !(map.flags[t(x, y)] & (FLAG.water | FLAG.rockMask)) && !(map.flags[t(x, y)] & FLAG.built && map.ground[t(x, y)] !== GROUND.lane) && !map.track?.bitsAt(fx + x, fy + y);
  const steep = (x, y) => { const [lo, hi] = map.tileRange(fx + x, fy + y); return hi - lo > 1; }, tree = (x, y) => (map.flags[t(x, y)] & FLAG.treeMask) > 0, pass = (x, y) => clear(x, y) && !steep(x, y), free = (x, y) => pass(x, y) && !tree(x, y), field = (x, y) => isField(map.ground[t(x, y)]);
  if (!house || !barn) return null;
  // the two fields lie in the half of the farm away from the yard, one above the other
  const flipX = house.x !== fx, flipY = house.y !== fy, fields = [], spare = [];                // spare: corners of field too small to work
  for (const [lx, ly, fw, fh] of [[4, 0, 5, 4], [5, 4, 4, 4]]) {
    const x0 = flipX ? w - lx - fw : lx, y0 = flipY ? h - ly - fh : ly, own = [];
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) if (field(x0 + i, y0 + j) && free(x0 + i, y0 + j)) own.push([x0 + i, y0 + j]);
    const b = largest(own); for (const [x, y] of own) if (!b || x < b[0] || y < b[1] || x >= b[0] + b[2] || y >= b[1] + b[3]) spare.push([x, y]); if (b) fields.push({ x: b[0], y: b[1], w: b[2], h: b[3], along: map.flags[t(b[0], b[1])] & FLAG.rowsY ? 1 : 0, id: fields.length });
  }
  // two stands near the barn: two free tiles in a row each, not in a field; those in front of the buildings first
  const spots = [], bx = barn.x - fx + 1, by = barn.y - fy + 0.5, open = (x, y) => free(x, y) && !field(x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) if (open(x, y) && open(x + dx, y + dy)) {
    const cx = x + (1 + dx) / 2, cy = y + (1 + dy) / 2, d = Math.hypot(cx - bx, cy - by); if (d > 5) continue;
    const hid = cx < bx + 1 && cy < by ? 1.6 : 0; spots.push({ x, y, dx, dy, d: d + hid });
  }
  // of both ways to face there, those from which the fields can be reached
  const g = { x: fx, y: fy, w, h, fields, free, pass, tree, field, parks: [], spare }, reach = (s, q) => wayOver(g, [s.x + s.dx, s.y + s.dy], [q.x, q.y], [s.x, s.y]).length;
  const good = spots.flatMap(s => [s, { ...s, x: s.x + s.dx, y: s.y + s.dy, dx: -s.dx, dy: -s.dy }]).map(s => ({ ...s, n: fields.filter(q => reach(s, q)).length })).filter(s => s.n).sort((a, b) => b.n - a.n || a.d - b.d);
  // the engine with what it pulls takes the first, the combine another where it stands clear of that
  const room = (s, a, b, c) => { const x = (s.x + (1 + s.dx) / 2) * TILE, y = (s.y + (1 + s.dy) / 2) * TILE, p = [x + s.dx * a - Math.abs(s.dy) * c, y + s.dy * a - Math.abs(s.dx) * c], q = [x + s.dx * b + Math.abs(s.dy) * c, y + s.dy * b + Math.abs(s.dx) * c]; return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; };
  const first = good[0]; if (first) { const a = room(first, -24, 14, 6.5); g.parks.push(first); const next = good.find(s => { const b = room(s, -11, 20, 8.5); return b[0] >= a[2] || b[2] <= a[0] || b[1] >= a[3] || b[3] <= a[1]; }); if (next) g.parks.push(next); }
  return g;
}

/** Tiles from a to b (both [x, y]) over free ground, round what stands there: grass before fields, between trees only when a farm lies in the woods; [] when there is no way; not: a tile it keeps off. */
export function wayOver(g, a, b, not = null) {
  // what a tile costs, once for a farm: 0 where nothing passes
  const { w, h } = g, n = w * h, toll = g.toll ||= Float32Array.from({ length: n }, (_, k) => { const x = k % w, y = (k - x) / w; return !g.pass(x, y) ? 0 : g.tree(x, y) ? 9 : g.field(x, y) ? 1.8 : 1; });
  const cost = new Float32Array(n).fill(1e9), from = new Int16Array(n).fill(-1), open = [a[1] * w + a[0]], end = b[1] * w + b[0], off = not ? not[1] * w + not[0] : -1; let guard = 400; cost[open[0]] = 0;
  while (open.length && guard--) {
    let m = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[m]]) m = i;
    const k = open[m], x = k % w, y = (k - x) / w; open.splice(m, 1); if (k === end) break;
    for (let d = 0; d < 4; d++) {
      const dx = d === 0 ? 1 : d === 2 ? -1 : 0, dy = d === 1 ? 1 : d === 3 ? -1 : 0, X = x + dx, Y = y + dy, q = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || !toll[q] || q === off) continue;
      const c = cost[k] + toll[q] + (from[k] >= 0 && k - from[k] !== q - k ? 0.4 : 0); if (c < cost[q] - 1e-4) { cost[q] = c; from[q] = k; open.push(q); }
    }
  }
  if (cost[end] >= 1e9) return []; const out = [b]; for (let k = end; from[k] >= 0 && k !== a[1] * w + a[0];) { k = from[k]; out.unshift([k % w, Math.floor(k / w)]); } return out;
}

/** A path through points, its corners rounded with radius r, as points every `step` units: { x, y, th (Float32Array), n, step, length }. */
export function smoothPath(pts, r = 9, step = 0.5) {
  const line = []; pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01);
  pts.forEach((p, i) => {
    const a = pts[i - 1], b = pts[i + 1]; if (!a || !b || p[2]) { line.push(p); return; }                        // p[2]: a point to go through as it is
    const l0 = Math.hypot(p[0] - a[0], p[1] - a[1]), l1 = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(r, l0 * 0.5, l1 * 0.5), u = [(a[0] - p[0]) / l0, (a[1] - p[1]) / l0], v = [(b[0] - p[0]) / l1, (b[1] - p[1]) / l1];
    for (let k = 0; k <= 8; k++) { const t = k / 8, m = (1 - t) ** 2, n = t * t; line.push([p[0] + (u[0] * m + v[0] * n) * q, p[1] + (u[1] * m + v[1] * n) * q]); }
  });
  const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const length = at.at(-1), n = Math.max(2, Math.ceil(length / step) + 1), x = new Float32Array(n), y = new Float32Array(n);
  for (let k = 0, i = 1; k < n; k++) { const s = Math.min(length, k * step); while (i < line.length - 1 && at[i] < s) i++; const f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); x[k] = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f; y[k] = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f; }
  return { x, y, n, step, length };
}
/** Where a path is at s units from its start; before it and past it straight on. */
export function along(p, s) {
  const k = s / p.step, i = Math.max(0, Math.min(p.n - 2, Math.floor(k))), f = k - i, a = Math.max(0, Math.min(p.n - 2, i)), last = a === p.n - 2 && p.n > 2 ? a - 1 : a;
  if (f >= 0 && f <= 1) return [p.x[i] + (p.x[i + 1] - p.x[i]) * f, p.y[i] + (p.y[i + 1] - p.y[i]) * f];
  const e = f < 0 ? 0 : last, dx = p.x[e + 1] - p.x[e], dy = p.y[e + 1] - p.y[e], l = Math.hypot(dx, dy) || 1, o = f < 0 ? s : s - p.length, b = f < 0 ? 0 : p.n - 1; return [p.x[b] + dx / l * o, p.y[b] + dy / l * o];
}

/** The shortest way from one place and heading to another ([x, y, heading]) with turns of radius r (Dubins), as points to go through. */
export function turnTo(p, q, r = 5.5) {
  const T = 2 * Math.PI, wrap = a => ((a % T) + T) % T, dx = (q[0] - p[0]) / r, dy = (q[1] - p[1]) / r, D = Math.hypot(dx, dy), th = Math.atan2(dy, dx), a = wrap(p[2] - th), b = wrap(q[2] - th), sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b), all = [];
  const csc = (m, k2, first, last, sides) => { if (k2 >= 0) all.push([first(Math.sqrt(k2)), Math.sqrt(k2), last(Math.sqrt(k2)), sides]); };
  { const t = Math.atan2(cb - ca, D + sa - sb); csc(0, 2 + D * D - 2 * cab + 2 * D * (sa - sb), () => wrap(t - a), () => wrap(b - t), 'LSL'); }
  { const t = Math.atan2(ca - cb, D - sa + sb); csc(0, 2 + D * D - 2 * cab + 2 * D * (sb - sa), () => wrap(a - t), () => wrap(t - b), 'RSR'); }
  { const f = k => Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, k); csc(0, -2 + D * D + 2 * cab + 2 * D * (sa + sb), k => wrap(f(k) - a), k => wrap(f(k) - b), 'LSR'); }
  { const f = k => Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, k); csc(0, -2 + D * D + 2 * cab - 2 * D * (sa + sb), k => wrap(a - f(k)), k => wrap(b - f(k)), 'RSL'); }
  for (const [s, sides] of [[1, 'RLR'], [-1, 'LRL']]) {
    const c = (6 - D * D + 2 * cab + s * 2 * D * (sa - sb)) / 8; if (Math.abs(c) > 1) continue; const m = wrap(T - Math.acos(c)), t = s > 0 ? wrap(a - Math.atan2(ca - cb, D - sa + sb) + m / 2) : wrap(-a - Math.atan2(ca - cb, D + sa - sb) + m / 2);
    all.push([t, m, s > 0 ? wrap(a - b - t + m) : wrap(b - a - t + m), sides]);
  }
  for (const [t, m, u, sides] of all.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])) {      // drive them, the shortest first: the first that ends where it should
    let [x, y, h] = p; const out = [[x, y, 1]]; [t, m, u].forEach((l, i) => { const k = sides[i], n = Math.max(1, Math.ceil(l * r / 0.8)), d = l / n; for (let j = 0; j < n; j++) { const g = k === 'S' ? 0 : k === 'L' ? d : -d, f = k === 'S' ? d * r : 2 * r * Math.sin(d / 2); x += Math.cos(h + g / 2) * f; y += Math.sin(h + g / 2) * f; h += g; out.push([x, y, 1]); } });
    if (Math.hypot(x - q[0], y - q[1]) < 0.5) return out;
  }
  return [[p[0], p[1], 1], [q[0], q[1], 1]];
}
