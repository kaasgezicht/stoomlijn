// The cases of the rail survey on lands made for it (PLAN §82.1): every stand x piece x slope, every
// piece after every other, rivers of every width, hills, banks, stations, joints. Each group yields
// { what, verdict, fault, codes } for tools/rails.js (all of them, with counts) and the tests
// (`few`: some sizes in between, sides and lands are left out). Real maps and random lines: railmaps.js.
import { field, RailPlayer, TRACK, SLOPES, STANDS, WAY, TURN } from './railplayer.js';
import { judgeTrack, judgeBridge, longestBridge, built, right, wrong } from './railjudge.js';
import { FLAG } from '../../sim/map.js';
import { STATION_CLASSES } from '../../sim/data.js';
import { BRIDGE_TYPES } from '../../sim/build/bridges.js';
import { TEMPLATE_NAMES, anchorAt, planTemplate } from '../../sim/build/templates.js';
import { LOOP_SIZES, planLoop } from '../../sim/build/turnloop.js';

const C = 32, codesOf = r => r.codes.join('+');
const row = (what, r, j) => ({ what, ...j, codes: codesOf(r), says: r.says });
/** Lands: level, and rising 1 level in 4 tiles towards each side. */
export const LANDS = { level: () => 10, east: x => 10 + (x - C) / 4, west: x => 10 - (x - C) / 4, south: (x, y) => 10 + (y - C) / 4, north: (x, y) => 10 - (y - C) / 4 };

/** A line of n straights built up to about the middle, following the land; the player stands at its end. */
export function standAt(w, h, n, f = LANDS.level) {
  const [dx, dy] = WAY[h], p = new RailPlayer(w), s = h % 2 ? 0 : Math.sign(f(C + dx * 4, C + dy * 4) - f(C, C));
  p.ground(C - dx * 2, C - dy * 2, h);
  for (let i = 0; i < n; i++) p.press('straight', s > 0 ? '+' : s < 0 ? '-' : '');
  const r = p.build(); if (r.status === 'red') throw new Error(`no line to start from: ${h} ${r.reasons.map(q => q.code)}`);
  const k = p.head; p.ring(k.x, k.y);
  if (p.head.x !== k.x || p.head.y !== k.y || p.head.h !== k.h) throw new Error('the ring is not at the end of the line');
  return p;
}
const undo = (p, r) => { if (r.state !== 'grey' && !r.raw) p.back(); };
const WET = ['water', 'water-wide', 'water-high', 'earth-water'];

/** Every piece at every slope from every stand on every land. */
export function* turns() {
  for (const [land, f] of Object.entries(LANDS)) for (const { h, n } of STANDS) {
    const w = field(f), p = standAt(w, h, n, f);
    for (const e of TRACK) for (const s of SLOPES) { const r = p.press(e, s); yield row(`${land}: ${e}${s} from heading ${h}, point ${n}`, r, judgeTrack(w, r, e, s)); undo(p, r); }
  }
}

/** Every piece after every other piece, at every slope of both. */
export function* pairs({ few = false } = {}) {
  for (const [land, f] of Object.entries(LANDS)) for (const { h, n } of few && land !== 'level' ? [] : STANDS) {
    const w = field(f), p = standAt(w, h, n, f);
    for (const a of TRACK) for (const sa of SLOPES) {
      const first = p.press(a, sa); if (first.state !== 'ok') { undo(p, first); continue; }         // counted in turns()
      for (const b of TRACK) for (const sb of SLOPES) { const r = p.press(b, sb); yield row(`${land}: ${b}${sb} after ${a}${sa}, heading ${h}, point ${n}`, r, judgeTrack(w, r, b, sb)); undo(p, r); }
      p.back();
    }
  }
}

/** Every row of up to `long` lefts, straights and rights on level land. A press that fails ends its row. */
export function* chains({ long = 6 } = {}) {
  for (const { h, n } of STANDS) {
    const w = field(), p = standAt(w, h, n), go = function* (d, word) {
      for (const e of ['left', 'straight', 'right']) {
        const r = p.press(e), j = judgeTrack(w, r, e, ''), t = word + e[0]; yield row(`${t} from heading ${h}, point ${n}`, r, j);
        if (j.verdict === 'built' && d > 1) yield* go(d - 1, t);
        undo(p, r);
      }
    };
    yield* go(long, '');
  }
}

/** A river `wide` along coordinate c = a x + b y from c0; banks near and far (levels above the water). */
export function river(a, b, c0, wide, near, far, level = 8) {
  const ext = Math.abs(a) + Math.abs(b) - 1, c = (x, y) => a * x + b * y, lo = c0;
  const wet = (x, y) => { const v = Math.min(c(x, y), c(x + 1, y), c(x, y + 1), c(x + 1, y + 1)); return v >= lo && v < lo + wide; };
  return field((x, y) => { const v = c(x, y); return v < lo ? level + near : v > lo + wide + ext ? level + far : level; }, wet, 80);
}
/** Walk straight to the water, then press bridge there, or up to two pieces before; the best answer counts. */
export function bridgeAt(w, h, n, type = null, slope = '') {
  const [dx, dy] = WAY[h], p = new RailPlayer(w); p.ground(20 * (dx > 0) + 40 * (dx === 0) + 59 * (dx < 0) - dx * 6, 20 * (dy > 0) + 40 * (dy === 0) + 59 * (dy < 0) - dy * 6, h);
  for (let i = 0; i < n; i++) p.press('straight');
  let ahead = null;
  for (let i = 0; i < 30 && !ahead; i++) { const r = p.press('straight'); if (r.state !== 'ok' || r.notes.includes('over')) { ahead = r; if (!r.raw) p.back(); } }
  const z = p.plan.head.z; let best = null, wet = 0;
  { const q = new RailPlayer(w); q.head = p.plan.head; for (let i = 0; i < 70; i++) q.steps.push(['S']); for (const s of q.plan.pieces) if (w.map.inside(s.x, s.y) && w.map.flagsAt(s.x, s.y) & FLAG.water) wet++; }
  for (let i = 0; i < 3; i++) { const r = p.press('bridge', slope, type); if (!best || r.state === 'ok') best = r; undo(p, r); if (best.state === 'ok') break; p.back(); }
  return { r: best, ahead, wet, z, p };
}
const coordOf = (h, slant) => { const [dx, dy] = WAY[h]; return h % 2 ? (slant ? [dx, 0] : [dx, dy]) : slant ? (dx ? [dx, 1] : [1, dy]) : [dx, dy]; };
const riverFor = (h, slant, ...size) => { const [a, b] = coordOf(h, slant), [dx, dy] = WAY[h], at = v => 20 * (v > 0) + 40 * (v === 0) + 59 * (v < 0); return river(a, b, a * at(dx) + b * at(dy), ...size); };
/** Rivers: every stand x straight on or slanting x width x bank heights x type of bridge; and the straight that meets the water. */
export function* rivers({ few = false } = {}) {
  const wides = few ? [1, 3, 9, 26] : Array.from({ length: 26 }, (_, i) => i + 1), nears = few ? [0, 1, 2] : [0, 1, 2, 3], fars = few ? [0, 1, 3] : [0, 1, 2, 3, 4];
  for (const slant of [false, true]) for (const { h, n } of STANDS) for (const wide of wides) for (const near of nears) for (const far of fars) {
    const w = riverFor(h, slant, wide, near, far), name = `${slant ? 'slanting ' : ''}river ${wide} wide, banks ${near} and ${far}, heading ${h}, point ${n}`;
    const tries = [[null, ''], ...(near === far ? BRIDGE_TYPES.map(t => [t, '']) : [[null, far > near ? '+' : '-'], [null, far > near ? '++' : '--']])];
    for (const [type, slope] of tries) {
      w.map.steel = type === 'steel';                                                             // bought or not (the store)
      const { r, ahead, wet, z } = bridgeAt(w, h, n, type, slope); if (!wet) continue;
      if (!type && !slope && ahead) yield row(`straight on into a ${name}`, ahead, ahead.codes.some(c => WET.includes(c)) ? (ahead.codes.includes('water-wide') && wet + 1 > 3 * longestBridge(w.map) ? right : wrong('water-ahead')) : judgeTrack(w, ahead, 'straight', ''));
      yield row(`${type || 'bridge'}${slope} over a ${name}`, r, judgeBridge(w, r, { n: wet, deck: z / 4 - 8, bank: far - near, type, slope }));
    }
  }
}

/** Ridges of every width and height, straight across: a tunnel, or a cutting. */
export function* hills({ few = false } = {}) {
  for (const { h, n } of STANDS) for (const wide of few ? [2, 6, 14] : Array.from({ length: 14 }, (_, i) => i + 1)) for (let high = 1; high <= 8; high++) for (const s of ['', '+']) {
    const [dx, dy] = WAY[h], c0 = dx * C + dy * C + 3, w = field((x, y) => { const c = dx * x + dy * y, d = Math.min(c - c0, c0 + wide * (h % 2 ? 2 : 1) - c); return d < 0 ? 6 : 6 + high; });
    const p = standAt(w, h, n); let best = null;
    for (let i = 0; i < 9; i++) { const r = p.press('tunnel', s); if (!best || r.state === 'ok') best = r; undo(p, r); if (r.state === 'ok' || p.press('straight').state !== 'ok') break; }
    const q = standAt(field(w.map.corner.bind(w.map)), h, n); let cut = true;
    for (let i = 0; i < 6 + 2 * wide && cut; i++) { const a = q.plan.head; if (Math.min(a.x, a.y) < 3 || Math.max(a.x, a.y) > 60) break; cut = q.press('straight').state === 'ok'; }
    yield row(`tunnel${s} through a ridge ${wide} wide, ${high} high, heading ${h}, point ${n}`, best, best.state === 'ok' ? built : cut || s ? right : wrong('untrue'));
  }
}

/** Along water: 8 straights at a slope, at 0 to 3 tiles from it, on low and higher banks. */
export function* banks() {
  for (const { h, n } of STANDS) for (const side of [-1, 1]) for (let off = 1; off <= 4; off++) for (const near of [0, 1, 2]) for (const s of SLOPES) {
    const [dx, dy] = WAY[h], ax = -dy * side, ay = dx * side, c0 = ax * C + ay * C + off + (h % 2 ? 1 : 0), c = (x, y) => ax * x + ay * y;
    const w = field((x, y) => (c(x, y) < c0 ? 8 + near : 8), (x, y) => Math.min(c(x, y), c(x + 1, y), c(x, y + 1), c(x + 1, y + 1)) >= c0), p = new RailPlayer(w); p.ground(C - dx * 4, C - dy * 4, h);
    for (let i = 0; i < n; i++) p.press('straight');
    if (p.look(p.plan).state !== 'ok') { yield row(`level beside water, ${off} off, bank ${near}, heading ${h}, point ${n}`, p.look(p.plan), wrong('bank-earth')); continue; }
    let r = null, j = built; for (let i = 0; i < 8 && j.verdict === 'built'; i++) { r = p.press('straight', s); j = judgeTrack(w, r, 'straight', s); if (r.codes.includes('earth-water') && r.after.z < 32) j = right; }
    yield row(`8 straight${s} beside water, ${off} off, bank ${near}, heading ${h}, point ${n}`, r, j);
  }
}

/** Stations: every class tapped on every tile of straights of every length between curves, and of every row of four slopes; slanting straights too. */
export function* stations({ few = false } = {}) {
  const classes = Object.keys(STATION_CLASSES).filter(k => !STATION_CLASSES[k].industries);
  const taps = function* (p, tiles, what, bad) { for (const cls of classes) for (const [i, [x, y]] of tiles.entries()) { const r = p.station(cls, x, y); yield row(`${cls} on tile ${i + 1} of ${what}`, r, r.state === 'ok' ? built : bad(r)); } };
  for (const h of [0, 2]) {
    for (const len of few ? [1, 2, 5] : Array.from({ length: 18 }, (_, i) => i + 1)) {
      const w = field(), p = new RailPlayer(w); p.ground(20, 20, h + 1); p.press('straight'); if (p.press('left').state !== 'ok') { p.press('straight'); p.press('left'); }
      const n = p.plan.pieces.length; for (let i = 1; i < len; i++) p.press('straight');
      const tiles = p.plan.pieces.slice(n - 1).map(q => [q.x, q.y]); p.press('left'); p.build();
      yield* taps(p, tiles, `a straight of ${len} between curves, heading ${h}`, r => (r.codes.includes('tooShort') || r.codes.includes('noLonger') ? wrong('station-short') : right));
    }
    for (let k = 0; k < 81; k++) {
      const w = field(), p = new RailPlayer(w), word = [k % 3, Math.floor(k / 3) % 3, Math.floor(k / 9) % 3, Math.floor(k / 27)].map(i => ['', '+', '-'][i]); p.ground(20, 20, h);
      for (const s of word) p.press('straight', s);
      const tiles = p.plan.pieces.map(q => [q.x, q.y]); if (p.build().status === 'red') throw new Error(`slopes ${word}`);
      yield* taps(p, tiles, `slopes ${word.map(s => s || '0').join('')}, heading ${h}`, r => (r.codes.some(c => ['notLevel', 'noLevel', 'tooShort', 'noLonger'].includes(c)) ? wrong('station-slope') : right));
    }
  }
  for (const h of [1, 3]) { const w = field(), p = new RailPlayer(w); p.ground(20 + 20 * (h === 3), 20, h); for (let i = 0; i < 8; i++) p.press('straight'); const t = p.plan.pieces.map(q => [q.x, q.y]); p.build(); yield* taps(p, t, `a slanting straight, heading ${h}`, () => right); }
}

/** Does the plan end where other track goes on? */
const joined = p => { const h = p.plan.head; return !!(p.w.track.bitsAt(h.x, h.y) & 63) && p.w.track.sideZ(h.x, h.y, h.side) === h.z; };

/** Joints: a branch off every kind of line with every piece at every slope, crossings at every angle and height, depots at every kind of end. */
export function* joints() {
  for (let h = 0; h < 8; h++) for (const ls of h % 2 ? [''] : ['', '+', '-']) {
    const line = () => { const w = field(), p = new RailPlayer(w); p.ground(C - WAY[h][0] * 4, C - WAY[h][1] * 4, h); for (let i = 0; i < 9; i++) p.press('straight', ls); if (p.build().status === 'red') throw new Error('line'); return p; };
    const p = line(), w = p.w, name = `a line${ls} heading ${h}`, mids = p.w.builder.undoList[0].pieces.slice(3, 5);
    for (const q of mids) for (const k of [0, 1]) for (const e of TRACK) for (const s of SLOPES) {
      p.branch(q.x, q.y, k); if (e === 'straight') continue;                                      // straight on is walking the line
      const r = p.press(e, s), j = judgeTrack(w, r, e, s); yield row(`branch ${e}${s} off ${name}, point ${k}`, r, r.codes.includes('grade') || j.fault === 'slope-turn' ? wrong('slope-joint') : j);
    }
    for (let g = 0; g < 8; g++) if (g % 4 !== h % 4) for (const dz of [-8, -4, -1, 0, 1, 4, 8]) {
      const c = new RailPlayer(w), q = mids[1]; c.ground(q.x - WAY[g][0] * 5, q.y - WAY[g][1] * 5, g); c.head.z = w.track.pieceZ(q.x, q.y, q.p)[0] + dz; let r = null;
      for (let i = 0; i < 20; i++) { r = c.press('straight'); if (r.state !== 'ok') break; }
      const half = r.codes.includes('angle') && c.press('straight').state === 'ok';
      yield row(`crossing ${name} at heading ${g}, ${dz} quarters off`, r, r.state === 'ok' ? built : half ? wrong('half-way') : Math.abs(dz) > 4 ? right : r.codes.includes('grade') ? wrong('slope-joint') : Math.abs(dz) > 1 ? right : wrong(dz || ls ? 'height-near' : 'untrue'));
    }
    if (!ls) for (let g = 0; g < 8; g++) if (g % 4 !== h % 4) {                                    // over the line: up beside it, then a bridge
      const c = new RailPlayer(w), q = mids[1]; c.ground(q.x - WAY[g][0] * 12, q.y - WAY[g][1] * 12, g); let r = null, best = null;
      for (let i = 0; i < 6 && best?.state !== 'ok'; i++) { r = c.press('straight', '++'); if (r.state !== 'ok') { best = r; break; } if (i > 3) for (const s of ['', '-', '--']) if (best?.state !== 'ok') { best = c.press('bridge', s); undo(c, best); } }
      yield row(`over ${name} at heading ${g}, on a bridge`, best, best.state === 'ok' ? built : best.codes.includes('grade') ? wrong('slope-diagonal') : wrong('bank-high'));
    }
  }
  for (let h = 0; h < 8; h++) for (const dz of [-4, -1, 0, 1, 4]) {                                 // two ends that look at each other
    const w = field(), [dx, dy] = WAY[h], a = new RailPlayer(w), b = new RailPlayer(w); a.ground(C - dx * 8, C - dy * 8, h); b.ground(C - dx * 8, C - dy * 8, h);
    for (let i = 0; i < 16; i++) b.press('straight'); const { head: k } = b.plan; b.ground(k.x, k.y, h); Object.assign(b.head, k, { z: k.z + dz }); for (let i = 0; i < 4; i++) b.press('straight'); b.build();
    a.ground(C - dx * 8, C - dy * 8, h); for (let i = 0; i < 3; i++) a.press('straight'); a.build(); let r = null; for (let i = 0; i < 13; i++) { r = a.press('straight'); if (r.state !== 'ok') break; }
    yield row(`two ends that meet, heading ${h}, ${dz} quarters off`, r, r.state === 'ok' && joined(a) ? built : Math.abs(dz) > 1 ? right : wrong(dz ? 'height-near' : 'untrue'));
  }
  for (const { h, n } of STANDS) for (const e of TRACK) for (const s of SLOPES) {
    const p = standAt(field(), h, n); if (p.press(e, s).state !== 'ok') continue;
    p.build(); const { from: [x, y] } = p.ring(p.head.x, p.head.y), r = p.depot(x, y); yield row(`depot after ${e}${s}, heading ${h}, point ${n}`, r, r.state === 'ok' ? built : wrong('untrue'));
  }
}

/** Junctions tool: every layout, both sides, on a line at every heading, level and sloping; turning loops at every end. */
export function* layouts({ few = false } = {}) {
  for (let h = 0; h < 8; h++) for (const ls of h % 2 ? [''] : ['', '+']) for (const name of TEMPLATE_NAMES) for (const mirror of [false, true]) for (const dir of few ? [0] : [0, 1, 2, 3]) {
    const p = new RailPlayer(field()); p.ground(C - WAY[h][0] * 14, C - WAY[h][1] * 14, h); for (let i = 0; i < (h % 2 ? 56 : 28); i++) p.press('straight', ls);
    const q = p.plan.pieces[h % 2 ? 28 : 14]; if (p.build().status === 'red') throw new Error('line');
    const a = anchorAt(p.w.track, q.x, q.y, dir), t = a ? planTemplate(p.w.track, a, name, mirror) : { error: 'noAnchor' };
    const r = t.error ? { codes: [t.error], says: '' } : p.look(t); yield row(`${name}${mirror ? ' mirrored' : ''} on a line${ls} heading ${h}, turned ${dir}`, r, r.state === 'ok' ? built : t.error === 'layout-slope' ? right : ls ? wrong('slope-joint') : wrong('untrue'));
  }
  for (const { h, n } of STANDS) for (const size of Object.keys(LOOP_SIZES)) for (const side of [false, true]) {
    const p = standAt(field(), h, n), t = planLoop(p.w.track, p.head, Array.isArray(LOOP_SIZES) ? LOOP_SIZES[size] : size, side), r = t.error ? { codes: [t.error], says: '' } : p.look(t);
    yield row(`turning loop ${size}, side ${side}, heading ${h}, point ${n}`, r, r.state === 'ok' ? built : wrong('turn-side'));
  }
}
