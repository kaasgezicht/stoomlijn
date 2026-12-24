// The cases of the rail survey for the Route tool at other track (PLAN §82.1, §102): a tap on it or 1 to 3
// tiles beside it, at the end and at the start, on level land, hills, at stations, curves, open ends and
// other ends of a line; a route back to its own line. `built` only if the new track is really one with the old.
import { field, RailPlayer, WAY } from './railplayer.js';
import { built, right, wrong } from './railjudge.js';

const C = 40, SIZE = 80;
const HILLS = { level: () => 10, slope: (x, y) => 10 + (x + y - 2 * C) / 14, waves: (x, y) => 10 + 1.6 * Math.sin(x / 6) + 1.6 * Math.cos(y / 7) };
/** A line about the middle: 24 pieces at heading h, with a bend in it, or cut off at the middle. */
function lineOf(land, h, shape) {
  const w = field(HILLS[land], null, SIZE), p = new RailPlayer(w), [dx, dy] = WAY[h], n = h % 2 ? 16 : 12; p.ground(C - dx * (h % 2 ? 8 : 12), C - dy * (h % 2 ? 8 : 12), h);
  for (let i = 0; i < n; i++) if (p.press('straight').state !== 'ok') { p.back(); break; }
  if (shape === 'curve') { p.press('left'); p.press('straight'); }
  if (shape !== 'end') for (let i = 0; i < n; i++) if (p.press('straight').state !== 'ok') { p.back(); break; }
  const pieces = p.plan.pieces; if (p.build().status === 'red') return null;
  if (shape === 'station') { const r = p.station('station', C, C, undefined, undefined, true); if (r.state !== 'ok') return null; }
  return { w, pieces };
}
/** Tiles d beside the middle of the line, on both sides (d 0: on it; at an open end also beyond it). */
function besides(l, h, d, shape) {
  const q = shape === 'end' ? l.pieces.at(-1) : l.pieces.reduce((a, b) => (Math.hypot(b.x - C, b.y - C) < Math.hypot(a.x - C, a.y - C) ? b : a)), [dx, dy] = WAY[h];
  if (!d) return [[q.x, q.y]];
  if (h % 2) d = Math.round(d / Math.SQRT2);                                                    // tiles from it, not steps aslant
  const out = [[q.x - dy * d, q.y + dx * d], [q.x + dy * d, q.y - dx * d]]; if (shape === 'end') out.push([q.x + dx * d, q.y + dy * d]);
  return out;
}
/** How many separate lines the track makes. */
const lines = w => w.track.count && [...w.graph.nodes.values()].reduce((a, n) => { const seen = a.seen; if (seen.has(n.id)) return a; const todo = [n.id]; seen.add(n.id); while (todo.length) { const i = todo.pop(); for (const e of w.graph.edges.values()) { const o = e.a === i ? e.b : e.b === i ? e.a : null; if (o !== null && !seen.has(o)) { seen.add(o); todo.push(o); } } } a.n++; return a; }, { n: 0, seen: new Set() }).n;
function outcome(w, p, r, fault, was) {
  if (r.state !== 'ok') return { ...r, j: wrong(fault), codes: r.codes };
  const b = p.build(); if (b.status === 'red') return { ...r, j: wrong(fault), codes: ['built-red'] };
  const n = lines(w); w.builder.undo(); return { ...r, j: n <= was ? built : wrong(fault), codes: n <= was ? [] : ['apart'] };
}
export function* ends({ few = false, lands = Object.keys(HILLS) } = {}) {
  const row = (what, r) => ({ what, ...r.j, codes: r.codes.join('+'), says: r.says });
  for (const land of lands) for (const shape of ['line', 'curve', 'station', 'end']) for (const h of few ? [0, 3] : [0, 1, 2, 3, 4, 5, 6, 7]) {
    const l = lineOf(land, h, shape); if (!l) continue; const { w } = l;
    for (let d = 0; d <= 3; d++) for (const [i, [x, y]] of besides(l, h, d, shape).entries()) for (const [fx, fy] of few ? [[16, 14], [66, 30]] : [[16, 14], [66, 30], [40, 14], [14, 60], [64, 66]]) {
      if (w.track.bitsAt(fx, fy)) continue;
      const name = `${land}, ${shape} at heading ${h}, ${d} beside (${i})`;
      let p = new RailPlayer(w); yield row(`to ${name}, from ${fx},${fy}`, outcome(w, p, p.route([fx, fy], [x, y]), 'route-join', 1));
      p = new RailPlayer(w); yield row(`from ${name}, to ${fx},${fy}`, outcome(w, p, p.route([x, y], [fx, fy]), 'route-start', 1));
    }
  }
  if (lands.includes('level')) for (const h of few ? [0, 3] : [0, 1, 2, 3, 4, 5, 6, 7]) for (const back of [4, 8, 14]) for (const d of [0, 2]) {      // from its end back to its own line: a loop
    const l = lineOf('level', h, 'end'), { w } = l, q = l.pieces.at(-1 - back), p = new RailPlayer(w), e = p.rings().sort((a, b) => Math.hypot(a.x - C, a.y - C) - Math.hypot(b.x - C, b.y - C))[0]; if (!q) continue;
    const r = p.route([e.x, e.y], [q.x - WAY[h][1] * d, q.y + WAY[h][0] * d]), ends0 = p.rings().length;
    let out = { ...r, j: wrong('route-loop'), codes: r.codes };
    if (r.state === 'ok') { const b = p.build(), left = p.rings().length; if (b.status === 'red') out.codes = ['built-red']; else { w.builder.undo(); out = left < ends0 ? { ...r, j: built, codes: [] } : { ...out, codes: ['apart'] }; } }
    yield row(`back to its own line, heading ${h}, ${back} from the end, ${d} beside`, out);
  }
}
