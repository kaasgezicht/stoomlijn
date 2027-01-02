// Reads a measurement (core/perf.js, PLAN §132.2): in which situation the pictures were slowest, and what the time went to. For the line the player sees at the end
// and for tools/perf.js.
export const MOVES = ['still', 'slide', 'zoom', 'after'];
const STEPS = [0.25, 0.5, 1, 2, 4], NAMES = ['1/4', '1/2', '1', '2', '4'];
export const SMOOTH = 20, CALM = 25, LEAST = 8, GONE = 1000;      // ms a picture that nobody notices; and for the slowest tenth, with a picture skipped here and there; pictures that make a situation; longer than that the game was out of sight

/** A zoom by name: '2' at a step, ['1', '2'] between two; further out than the last step: 'map'. */
export function zoomName(z) {
  const i = STEPS.findIndex(s => Math.abs(z / s - 1) < 0.01); if (i >= 0) return NAMES[i]; if (z < STEPS[0]) return 'map';
  const k = STEPS.findIndex(s => s > z); return k < 0 ? NAMES[NAMES.length - 1] : [NAMES[k - 1], NAMES[k]];
}
/** The pictures that count: in the game, not in the menu, not after it was out of sight. Row numbers. */
export const counted = d => d.pictures.dt.map((dt, i) => i).filter(i => d.pictures.dt[i] < GONE && !d.pictures.menu[i]);
const mean = (a, f) => a.reduce((s, i) => s + f(i), 0) / (a.length || 1);
export const share = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;

/** What these rows have in common: { n, ms (mean), p95, parts: { part: ms }, rest (not in the game's own work: the browser, the graphics card, waiting for the screen), most: the part with most of it or 'rest' }. */
export function about(d, rows) {
  const P = d.pictures, parts = Object.fromEntries(d.parts.map(p => [p, mean(rows, i => P[p][i])])), ms = mean(rows, i => P.dt[i]), work = Object.values(parts).reduce((a, b) => a + b, 0), rest = Math.max(0, ms - work);
  const top = Object.entries(parts).sort((a, b) => b[1] - a[1])[0]; return { n: rows.length, ms, p95: share(rows.map(i => P.dt[i]).sort((a, b) => a - b), 0.95), parts, rest, most: ms > SMOOTH && rest > work ? 'rest' : top?.[0] };
}
/** Every situation (how the view moved, at what zoom) with enough pictures: [{ moves, zoom, rows, ...about, worst: about its slowest tenth }], the one with
 * the slowest tenth first: a few long pictures among many short ones are what the player sees as a jerk. */
export function situations(d) {
  const P = d.pictures, by = new Map();
  for (const i of counted(d)) { const moves = MOVES[P.moves[i]], zoom = zoomName(P.zoom[i]), k = `${moves} ${zoom}`; if (!by.has(k)) by.set(k, { moves, zoom, rows: [] }); by.get(k).rows.push(i); }
  return [...by.values()].filter(s => s.rows.length >= LEAST).map(s => { const by = [...s.rows].sort((a, b) => P.dt[b] - P.dt[a]); return { ...s, ...about(d, s.rows), worst: about(d, by.slice(0, Math.max(2, Math.ceil(by.length / 10)))) }; }).sort((a, b) => b.worst.ms - a.worst.ms);
}
/** The one line: { smooth, n, moves, zoom, ms, worst, most } of the slowest situation, or null if there is too little. */
export function verdict(d) { const s = situations(d)[0]; return s ? { smooth: s.worst.ms <= CALM, n: counted(d).length, moves: s.moves, zoom: s.zoom, ms: Math.round(s.ms), worst: Math.round(s.worst.ms), most: s.worst.most } : null; }

/** The worst stretches of a second: [{ t, ms: the longest picture in it, rows, ...about }], apart from each other. */
export function moments(d, most = 8) {
  const P = d.pictures, ok = new Set(counted(d)), by = new Map(), out = []; for (const i of ok) { const k = Math.floor(P.t[i] / 1000); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  for (const [k, rows] of by) { const bad = rows.filter(i => P.dt[i] > SMOOTH * 1.5); if (bad.length) out.push({ t: k, longest: Math.max(...bad.map(i => P.dt[i])), lost: bad.reduce((s, i) => s + P.dt[i] - 1000 / 60, 0), rows: bad, ...about(d, bad) }); }
  return out.sort((a, b) => b.lost - a.lost).slice(0, most);
}
/** How much more often something holds for slow pictures than for the others: [{ what, slow, others } (0..1)], what differs most first. */
export function common(d) {
  const P = d.pictures, rows = counted(d), slow = rows.filter(i => P.dt[i] > SMOOTH * 1.5), fine = rows.filter(i => P.dt[i] <= SMOOTH * 1.5); if (!slow.length || !fine.length) return [];
  const tests = { 'the view zooms': i => P.moves[i] === 2, 'just after zooming': i => P.moves[i] === 3, 'the view slides': i => P.moves[i] === 1, 'between two zoom steps': i => Array.isArray(zoomName(P.zoom[i])), 'closer than 1x': i => P.zoom[i] > 1.01, 'drawn anew': i => P.fresh[i] === 1, 'land missing in view': i => P.missing[i] > 0, 'land being made': i => P.queued[i] + P.busy[i] > 0, 'pictures of buildings or trees being made': i => P.sprites[i] > 0, 'pictures of trains being made': i => P.bodies[i] > 0, 'a save being written': i => P.save[i] > 1, 'something handed in by a worker (over 2 ms)': i => P.arrive[i] > 2, 'the simulation over 6 ms': i => P.sim[i] > 6 };
  const part = (a, f) => a.filter(f).length / a.length; return Object.entries(tests).map(([what, f]) => ({ what, slow: part(slow, f), others: part(fine, f) })).sort((a, b) => (b.slow - b.others) - (a.slow - a.others));
}
