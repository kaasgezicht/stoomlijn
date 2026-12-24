// The rail survey on generated worlds (PLAN §82.1): random presses with the Pieces tool, strokes as a
// finger draws them, routes from tap to tap, and the yard stations, on hills, banks, coast, woods,
// beside villages and industries, from open ground and from track already there. All from seeds.
import { generate } from '../../sim/gen/index.js';
import { PRESETS } from '../../sim/gen/params.js';
import { World } from '../../sim/world.js';
import { Rng } from '../../sim/rng.js';
import { FLAG } from '../../sim/map.js';
import { setUnlimited } from '../../sim/testing.js';
import { PRICES, VILLAGES } from '../../sim/data.js';
import { yardLevel } from '../../sim/build/plan.js';
import { RailPlayer, TRACK, SLOPES, WAY } from './railplayer.js';
import { sunken, judgeTrack, longestBridge, waterAhead, built, right, wrong } from './railjudge.js';

/** The generator the counts in railrecord.json were taken on: the same land, so they stay comparable. */
const LAND = 3;

const row = (what, r, j) => ({ what, ...j, codes: r.codes.join('+'), says: r.says });
const made = new Map();
/** A world of a preset (256 tiles), as the game makes it; each is made once. */
export function world(preset, seed = 'r1') {
  const map = generate(256, seed, { v: LAND, ...PRESETS[preset] }), w = new World(seed, { map }); setUnlimited(w, true); return w;
}
const shared = preset => { if (!made.has(preset)) made.set(preset, world(preset)); return made.get(preset); };

/** Kinds of place to begin, and is tile (x, y) such a place? */
const near = (m, x, y, r, bit) => { for (let j = -r; j <= r; j += r) for (let i = -r; i <= r; i += r) if (m.inside(x + i, y + j) && m.flagsAt(x + i, y + j) & bit) return true; return false; };
const span = (m, x, y, r) => { const a = [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]].map(([i, j]) => m.corner(Math.max(0, Math.min(m.w, x + i)), Math.max(0, Math.min(m.h, y + j)))); return Math.max(...a) - Math.min(...a); };
export const PLACES = {
  flat: (m, x, y) => span(m, x, y, 5) <= 1, hills: (m, x, y) => span(m, x, y, 4) >= 3,
  water: (m, x, y) => near(m, x, y, 2, FLAG.water), woods: (m, x, y) => near(m, x, y, 1, FLAG.treeMask),
  village: (m, x, y) => m.sites.villages.some(v => x >= v.x - 4 && y >= v.y - 4 && x < v.x + v.w + 4 && y < v.y + v.h + 4),
  industry: (m, x, y) => m.sites.industries.some(v => x >= v.x - 4 && y >= v.y - 4 && x < v.x + v.w + 4 && y < v.y + v.h + 4),
};
function placeFor(w, rng, kind) {
  const m = w.map;
  for (let k = 0; k < 4000; k++) {
    const x = 12 + rng.int(m.w - 24), y = 12 + rng.int(m.h - 24);
    if (!(m.flagsAt(x, y) & (FLAG.water | FLAG.built)) && PLACES[kind](m, x, y)) return [x, y];
  }
  return null;
}
/** Every start: a preset, a kind of place, a random number stream of its own. */
function* starts(label, each) {
  for (const preset of Object.keys(PRESETS)) for (const kind of Object.keys(PLACES)) {
    const rng = new Rng(`${label} ${preset} ${kind}`), w = shared(preset);
    for (let i = 0; i < each; i++) { const at = placeFor(w, rng, kind); if (at) yield { w, rng, at, name: `${preset}, ${kind}, ${i}` }; }
  }
}

/** The slope a player picks: with the land ahead, or now and then any. */
function slopeFor(w, h, rng) {
  if (rng.next() < 0.15) return SLOPES[rng.int(5)];
  const [dx, dy] = WAY[h.h], m = w.map, x = Math.max(0, Math.min(m.w, h.x + dx * 4)), y = Math.max(0, Math.min(m.h, h.y + dy * 4)), d = m.corner(x, y) * 4 - h.z;
  return d > 5 ? '++' : d > 1 ? '+' : d < -5 ? '--' : d < -1 ? '-' : '';
}
/** Pieces tool: 14 presses a line, straight on more often than not; what is refused is noted and something else is pressed. */
export function* walks({ few = false } = {}) {
  for (const { w, rng, at, name } of starts('walk', few ? 2 : 30)) {
    const p = new RailPlayer(w); p.ground(...at, rng.int(8));
    for (let i = 0; i < 14; i++) {
      const e = rng.next() < 0.5 ? 'straight' : TRACK[1 + rng.int(4)], h = p.plan.head, s = slopeFor(w, h, rng), r = p.press(e, s);
      if (r.codes.includes('angle')) r.next = () => { const ok = p.press('straight').state === 'ok'; p.back(); return ok; };
      const j = judgeTrack(w, r, e, s);
      yield row(`${name}: ${e}${s} at press ${i + 1}, ${h.x},${h.y} heading ${h.h}`, r, j);
      if (r.state !== 'ok') { if (r.state === 'red' && !r.raw) p.back(); if (i === 0) break; }
      if (r.codes.includes('water')) { const b = p.press('bridge'); yield row(`${name}: bridge at ${h.x},${h.y} heading ${h.h}`, b, bridged(w, h, b)); if (b.state !== 'ok') { if (!b.raw) p.back(); } }
    }
    if (!p.steps.length || p.look(p.plan).state !== 'ok') continue;                                // what the ghost promised can be built, hangs together and can be undone
    const ends = p.rings().length, was = w.track.hash(), r = p.build(), now = p.rings().length, whole = r.status !== 'red' && now >= ends && now <= ends + 2; w.builder.undo();
    yield row(`${name}: built`, { codes: r.reasons.map(q => q.code), says: '' }, whole && w.track.hash() === was ? built : wrong('untrue'));
  }
}
function bridged(w, h, r) {
  if (r.state === 'ok') return built;
  if (r.codes.some(c => ['edge', 'span', 'span-built', 'industry', 'built'].includes(c))) return right;
  const a = waterAhead(w.map, h, { reach: 2 }), wide = a.n * (h.h % 2 ? 2 : 1);
  if (!a.land) return right;
  if (wide + 1 > longestBridge(w.map)) return wrong('water-wide');
  const [dx, dy] = WAY[h.h]; let x = h.x, y = h.y; while (w.map.inside(x, y) && !(w.map.flagsAt(x, y) & FLAG.water)) { x += dx; y += dy; }
  const level = Math.max(...w.map.tileCorners(Math.min(x, w.map.w - 1), Math.min(y, w.map.h - 1)));
  return wrong(h.z / 4 - level < 1 ? 'bank-low' : r.codes.includes('earth-water') ? 'bank-earth' : 'bank-high');
}

/** A stroke of a finger from (x, y): 1 to 4 legs with corners between, not straight, points about a third of a tile apart. */
export function finger([x, y], rng, size) {
  const pts = [[x + 0.5, y + 0.5]]; let a = rng.next() * Math.PI * 2, [X, Y] = pts[0];
  for (let legs = 1 + rng.int(4); legs > 0; legs--) {
    const n = 12 + rng.int(48), bend = (rng.next() - 0.5) * 0.03;
    for (let i = 0; i < n; i++) { a += bend; X += Math.cos(a) * 0.33; Y += Math.sin(a) * 0.33; if (X < 3 || Y < 3 || X > size - 3 || Y > size - 3) return pts; pts.push([X + (rng.next() - 0.5) * 0.25, Y + (rng.next() - 0.5) * 0.25]); }
    a += (rng.next() - 0.5) * 2.4;
  }
  return pts;
}
/** What lies under a line of points: the longest run over water (tiles), and is there something it can't pass? */
function under(w, pts) {
  const m = w.map; let run = 0, wet = 0, stop = false, house = false, last = pts[0], ends = false;
  for (const [i, q] of pts.entries()) {
    const f = m.flagsAt(Math.floor(q[0]), Math.floor(q[1])), d = Math.hypot(q[0] - last[0], q[1] - last[1]); last = q;
    if (f & FLAG.water) { run += d; wet = Math.max(wet, run); if (i > pts.length - 4) ends = true; } else run = 0;
    if (f & FLAG.built) { const h = m.houseAt(Math.floor(q[0]), Math.floor(q[1])); if (h && !VILLAGES.kinds[h.kind].keep) house = true; else stop = true; }
    if (m.sites.industries.some(s => q[0] >= s.x && q[1] >= s.y && q[0] < s.x + s.w && q[1] < s.y + s.h)) stop = true;
  }
  return { wet, stop, house, ends };
}
/** Can one straight bridge, in one of the 8 ways track runs, stay within 2.2 tiles of the line over each stretch of water on it, and reach land there? */
function straightOver(w, pts, ring = null) {
  const m = w.map, wet = (x, y) => m.inside(x, y) && (m.flagsAt(x, y) & FLAG.water) !== 0, at = q => q.map(Math.floor), near = (x, y) => pts.some(q => Math.hypot(q[0] - x - 0.5, q[1] - y - 0.5) <= 2.2);
  if (ring && wet(ring.x, ring.y)) { const q = pts[Math.min(9, pts.length - 1)], a = Math.atan2(q[1] - pts[0][1], q[0] - pts[0][0]) - Math.atan2(WAY[ring.h][1], WAY[ring.h][0]); if (Math.cos(a) < 0.8) return false; }      // the end of a line at the water, and the stroke bends away at once
  for (let i = 0; i < pts.length; i++) {
    if (!wet(...at(pts[i]))) continue;
    let j = i; while (j < pts.length - 1 && (wet(...at(pts[j + 1])))) j++;
    const [a, b] = [ring && i < 6 ? [ring.x - WAY[ring.h][0], ring.y - WAY[ring.h][1]] : at(pts[Math.max(0, i - 1)]), pts[Math.min(pts.length - 1, j + 1)]]; let ok = false;
    for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2 && !ok; dx++) for (const [k, [vx, vy]] of WAY.entries()) {
      if (ring && i < 6 && (k !== ring.h || dx || dy)) continue;                                                       // from a line that ends at the water it only goes on straight
      let x = a[0] + dx, y = a[1] + dy, n = 0; if (wet(x, y) || !near(x, y)) continue;
      do { x += vx; y += vy; n++; } while (n < 30 && near(x, y) && wet(x, y));
      if (n > 1 && near(x, y) && !wet(x, y) && !(m.flagsAt(x, y) & FLAG.built) && Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]) <= 3.5) { ok = true; break; }
    }
    if (!ok) return false;
    i = j;
  }
  return true;
}
/** Does the line end on track that lies right at the water? No switch lies on a bridge. */
function joinsAtBank(w, pts) {
  const m = w.map, x = Math.floor(pts.at(-1)[0]), y = Math.floor(pts.at(-1)[1]), any = (i, j, r, f) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (m.inside(i + a, j + b) && f(i + a, j + b)) return true; return false; };
  return any(x, y, 3, (i, j) => w.track.bitsAt(i, j) & 63 && any(i, j, 1, (a, b) => m.flagsAt(a, b) & FLAG.water));
}
/** A drawn line or a route that failed: was it wrong to fail, and over what? */
function lineFault(w, pts, r, ring = null) {
  const u = under(w, pts), c = r.codes;
  if (r.state === 'ok') return built;
  if (c.some(k => ['draw-self', 'draw-short', 'draw-far', 'route-far', 'route-long', 'edge'].includes(k))) return right;
  if (u.stop || u.ends || u.wet > PRICES.bridges.viaduct.maxLen) return right;                   // through a church, a farm or a yard, ending in water, or wider than any bridge
  if (c.some(k => /^draw-/.test(k)) && !straightOver(w, pts, ring)) return right;                       // it bends over the water: no bridge does, and the sentence says so
  if (c.includes('earth-water') && sunken(w, { ...r, before: { x: -9, y: -9, z: Math.max(...r.plan.pieces.filter(q => r.check.reasons.some(e => Math.abs(e.x - q.x) < 2 && Math.abs(e.y - q.y) < 2)).map(q => q.za), 0) } })) return right;
  if (c.includes('draw-join') && joinsAtBank(w, pts)) return right;
  if (u.house) return wrong('line-house');                                                       // the Pieces tool takes houses down for a price
  if (!c.some(k => /^(draw|route)-/.test(k))) return wrong('line-red');
  // water beside the stroke counts: the line may swing two tiles either way
  const near = pts.some(([x, y]) => [-2, -1, 0, 1, 2].some(i => [-2, -1, 0, 1, 2].some(j => w.map.inside(Math.floor(x) + i, Math.floor(y) + j) && w.map.flagsAt(Math.floor(x) + i, Math.floor(y) + j) & FLAG.water)));
  return wrong(near ? 'line-water' : c.includes('draw-join') ? 'line-join' : 'line-land');
}
/** Seven straights where a stroke ends, across it or along: true if they could be built there. */
function target(w, pts, rng) {
  const [X, Y] = pts.at(-1), h = rng.int(8), q = new RailPlayer(w), x = Math.floor(X) - WAY[h][0] * (h % 2 ? 1 : 3), y = Math.floor(Y) - WAY[h][1] * (h % 2 ? 1 : 3);
  if (Math.hypot(X - pts[0][0], Y - pts[0][1]) < 9 || x < 8 || y < 8 || x > w.map.w - 9 || y > w.map.h - 9) return false;
  q.ground(x, y, h); for (let i = 0; i < 7; i++) if (q.press('straight').state !== 'ok') return false;
  if (q.plan.spans.length) return false;                                                            // no switch on a bridge
  return q.build().status !== 'red';
}
/** Draw tool: crooked strokes, half of them from the end of a line that was built first; both modes. */
export function* strokes({ few = false } = {}) {
  let k = 0;
  for (const { w, rng, at, name } of starts('stroke', few ? 2 : 40)) {
    const p = new RailPlayer(w), pts = finger(at, rng, w.map.w), mode = k++ % 2 ? 'level' : 'follow';
    const line = rng.next() < 0.5 && p.ground(...at, rng.int(8)) && ['straight', 'straight', 'straight'].every(e => p.press(e).state === 'ok') && p.build().status !== 'red';
    const ring = { ...p.head };
    if (line) { const { x, y } = p.head; for (const q of pts) { q[0] += x - at[0]; q[1] += y - at[1]; } }
    if (pts.length < 5) { if (line) w.builder.undo(); continue; }
    const goal = rng.next() < 0.4 && target(w, pts, rng);                                          // it ends on another line
    const r = p.draw(pts, mode), j = lineFault(w, pts, r, line ? ring : null); yield row(`${name}: ${mode} stroke of ${pts.length} points from ${pts[0].map(v => v.toFixed(1))}${line ? ' (a ring)' : ''}${goal ? ' on to track' : ''}`, r, j.verdict !== 'right' && goal && (r.joined === false || r.codes.includes('draw-none')) ? wrong('line-join') : j);
    for (const _ of [line, goal]) if (_) w.builder.undo();
  }
}
/** Route tool: from tap to tap, 10 to 50 tiles apart; at the end land that isn't water or built on. */
export function* routes({ few = false } = {}) {
  for (const { w, rng, at, name } of starts('route', few ? 1 : 14)) {
    const a = rng.next() * Math.PI * 2, d = 10 + rng.int(40), to = [Math.round(at[0] + Math.cos(a) * d), Math.round(at[1] + Math.sin(a) * d)];
    if (!w.map.inside(...to) || Math.min(...to) < 4 || Math.max(...to) > w.map.w - 5 || w.map.flagsAt(...to) & (FLAG.water | FLAG.built)) continue;
    const r = new RailPlayer(w).route(at, to), line = Array.from({ length: 60 }, (_, i) => [at[0] + (to[0] - at[0]) * i / 59 + 0.5, at[1] + (to[1] - at[1]) * i / 59 + 0.5]);
    yield row(`${name}: route to ${to}`, r, r.state !== 'ok' && w.map.sites.industries.some(s => to[0] >= s.x && to[1] >= s.y && to[0] < s.x + s.w && to[1] < s.y + s.h) ? right : r.state === 'ok' ? built : lineFault(w, line.map(q => [...q]), r));
  }
}

/** Yard stations: track over each industry's row with the Pieces tool, following the land and level, then its station. */
export function* yards({ few = false } = {}) {
  for (const preset of Object.keys(PRESETS)) for (const seed of few ? ['r1'] : ['r1', 'r2', 'r3', 'r4']) {
    const w = seed === 'r1' ? shared(preset) : world(preset, seed);
    for (const i of w.map.sites.industries) for (const how of ['level', 'land', 'row']) {
      const [x0, y0, x1, y1] = i.track, h = i.rot ? 2 : 0, n = Math.max(x1 - x0, y1 - y0) + 1, p = new RailPlayer(w), cls = ['sawmill', 'workshop'].includes(i.type) ? 'wood' : 'bulk', what = `${preset} ${seed}, ${i.type} at ${x0},${y0}${{ level: ', level from beside it', land: ', with the land', row: ', from the row itself' }[how]}`;
      const back = how === 'row' ? 0 : 3; p.ground(x0 - WAY[h][0] * back, y0 - WAY[h][1] * back, h); let r = null; const low = p.head.z, past = q => (i.rot ? q.y - y1 : q.x - x1);      // beyond the row other buildings may be in the way; from too far below no slope reaches the yard
      for (let k = 0; k < n + 2 * back && (!r || r.state === 'ok'); k++) r = p.press('straight', how !== 'land' ? '' : slopeFor(w, p.plan.head, { next: () => 1 }));
      if (r.state !== 'ok') { yield row(`track along the ${what}`, r, r.codes.includes('water') ? wrong('water-ahead') : r.codes.includes('earth-water') ? wrong('bank-earth') : r.codes.includes('yard-low') ? (yardLevel(w.map, i) * 4 - low > 2 * back ? right : wrong('yard-height')) : r.codes.includes('earth-built') && past(r.before) <= 0 ? wrong('yard-height') : right); continue; }
      p.build(); r = p.station(cls, x0, y0); yield row(`station along the ${what}`, r, r.state === 'ok' ? built : r.codes.some(c => ['yardRowTrack', 'notLevel', 'noLevel'].includes(c)) ? wrong('station-slope') : right);
      w.builder.undo();
    }
  }
}
