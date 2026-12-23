// One press of a piece in the Pieces tool (PLAN §83): what a sensible builder lays for it. The button says where the
// line turns and how it should climb; the rest is done here, piece by piece, and told in notes:
//   lead    a slanting line can only turn to a side at every other point: a short straight first
//   across  a line that comes slanting onto another at right angles goes on over it, so the crossing is whole
//   even    the last pieces before other track rise or fall to meet it
//   yard    along an industry's yard the track lies at the yard's height, and comes to it before
//   along   it runs over track that is there, at that track's slope
//   over    at water a bridge goes straight over it (crossing.js); a turn comes after it
//   high    it doesn't fall as far as asked at water: it stays above it, and a deck can still go over
//   shape   beyond it the land is raised or cut to meet the deck
//   joint   at a switch or crossing the slope keeps to the track there; the chosen one goes on after it
// Slopes: '', '+', '++', '-', '--', or 'auto': with the land. Nothing is stored but the press, so a plan that is
// laid again elsewhere finds its own way.
import { PIECES, DX, DY, opposite, otherSide, isAxis, piecesOf, endsAt, partnersAt } from '../track/bits.js';
import { NONE, maxRise } from '../track/track.js';
import { pieceFor, walkOver } from '../track/lay.js';
import { landAtPoint, planSpan, LOW } from './bridges.js';
import { crossing } from './crossing.js';
import { industryTiles, yardLevel } from './plan.js';
import { FLAG } from '../map.js';

const GRADE = { '': 0, '+': 1, '++': 2, '-': -1, '--': -2 }, TURN = { S: 0, L: 7, R: 1 };
const AHEAD = 5, EVEN = 5;               // pieces looked ahead for other track; quarters evened out before it (a level and a bit)

/** The height at which a line could meet other track at the point it enters tile (x, y) by, or cross the piece there; null: none there. */
function meetsAt(o, x, y, side, p, z) {
  if (o.sideUsed(x, y, side)) return o.sideZ(x, y, side);
  if (!isAxis(p)) return null;
  const q = piecesOf(o.bitsAt(x, y) & 3).find(q => q !== p); if (q === undefined) return null;
  const [a, b] = o.pieceZ(x, y, q), c = (a + b) / 2;
  return z < c ? Math.floor(c) : Math.ceil(c);
}

/** Other track straight ahead of the head: { n (pieces from here to it), z (its height) }, or null. */
function trackAhead(o, { x, y, side, h, z }) {
  for (let n = 1; n <= AHEAD; n++) {
    const p = pieceFor(side, h), out = otherSide(p, side), beside = o.inside(x, y) && (o.bitsAt(x, y) & 63) !== 0;
    if (!o.inside(x, y) || (o.map.flagsAt(x, y) & FLAG.water)) return null;
    x += DX[out]; y += DY[out]; side = opposite(out);
    if (!o.inside(x, y)) return null;
    const t = meetsAt(o, x, y, side, pieceFor(side, h), z);
    if (t !== null && t !== NONE) return { n: beside ? Math.max(1, n - 1) : n, z: t };      // on this tile already beside that track: at its height one piece sooner
  }
  return null;
}

/** An industry's yard straight ahead along its track row, or beside this tile: { n, z (its height), yard: true }, or null. */
function yardAhead(o, { x, y, side, h }) {
  if (h % 2) return null;
  for (let n = 1; n <= AHEAD; n++, x += DX[opposite(side)], y += DY[opposite(side)]) {
    const row = industryTiles(o.map).get(y * o.map.w + x) === 'row' && o.map.sites.industries.find(i => x >= i.track[0] && x <= i.track[2] && y >= i.track[1] && y <= i.track[3]);
    if (row) return (row.rot ? 1 : 0) === (side & 1) ? { n: Math.max(1, n - 1), z: yardLevel(o.map, row) * 4, yard: true } : null;
  }
  return null;
}

/** Water within `far` pieces straight on: how much piece p must rise at least, so that a deck can still go over it; null: none. */
function forWater(o, { x, y, side, h, z }, p, far) {
  for (let k = 0; k < far && o.inside(x, y); k++) {
    const q = pieceFor(side, h), e = q < 0 ? opposite(side) : otherSide(q, side);
    if (o.map.flagsAt(x, y) & FLAG.water) return landAtPoint(o.map, x, y, e) * 4 + LOW + 1 - z - (k - 1) * maxRise(p);      // k pieces are left before it
    x += DX[e]; y += DY[e]; side = opposite(e);
  }
  return null;
}

/** The lowest height (quarters) for track on tile (x, y): no cutting below the water beside it. */
function besideWater(map, x, y) {
  let lo = 0; const off = v => (v < 0 ? -v : v > 1 ? v - 1 : 0);                       // corners away from the tile: the slope beside the bed falls a level each
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if ((i || j) && map.inside(x + i, y + j) && map.flagsAt(x + i, y + j) & FLAG.water) {
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lo = Math.max(lo, (map.corner(x + i + a, y + j + b) - off(i + a) - off(j + b)) * 4);
  }
  return lo;
}

/** With the land: the rise that brings piece p nearest to the ground where it ends; towards water no fall, and up from a low bank (a bridge needs the height). */
function withLand(o, { x, y, side, h, z }, p) {
  const out = otherSide(p, side), d = Math.round(landAtPoint(o.map, x, y, out) * 4 - z);
  const need = forWater(o, { x, y, side, h, z }, p, 5);
  if (need > 0) return Math.min(maxRise(p), need); if (need !== null && d < 0) return 0;
  const most = Math.abs(d) >= 4 ? maxRise(p) : 1;
  return Math.max(-most, Math.min(most, d));
}

/** Lay one piece turning by t ('S', 'L', 'R') from head at; returns the head after it. */
function layOne(o, at, t, grade, note, then = null) {
  const { x, y, side, z } = at, h = (at.h + TURN[t]) % 8, p = pieceFor(side, h);
  if (p < 0) throw Object.assign(new Error('no piece'), { code: 'turn' });
  const out = otherSide(p, side), on = walkOver(o, x, y, p, side, z), next = { x: x + DX[out], y: y + DY[out], side: opposite(out), h };
  if (on !== null) { note('along'); return { ...next, z: on }; }
  if (!o.inside(x - 1, y - 1) || !o.inside(x + 1, y + 1)) throw Object.assign(new Error('off the map'), { code: 'edge' });
  const most = maxRise(p), clamp = v => Math.max(-most, Math.min(most, v)), free = grade === 'auto' || !grade;
  let want = grade === 'auto' ? withLand(o, { x, y, side, h, z }, p) : clamp(GRADE[grade]);
  if (want < 0) {
    const need = Math.max(forWater(o, { x, y, side, h, z }, p, 3) ?? want, Math.min(0, besideWater(o.map, x, y) - z));
    if (need > want) { want = Math.min(most, need); note('high'); }
  }
  const yard = yardAhead(o, { x, y, side, h });
  if (free || yard) {
    const t = trackAhead(o, { x, y, side, h, z }) || yard, d = t ? t.z - z : 0, need = Math.abs(d) - (t ? t.n - 1 : 0) * most;
    if (t && Math.abs(d) <= (t.yard ? 2 * AHEAD : EVEN)) {
      const far = (t.n - 1) * most, to = t.yard ? clamp(Math.max(d - far, Math.min(d + far, want))) : need > 0 ? Math.sign(d) * Math.min(most, need) : grade === 'auto' && Math.abs(t.z - z - want) > (t.n - 1) * most ? 0 : want;
      if (to !== want && (need > 0 || t.yard)) note(t.yard ? 'yard' : 'even');
      want = to;
    }
  }
  if (then) {                                                                  // the second half of a tight turn: does it end at other track?
    const s = next.side, q = pieceFor(s, (h + TURN[then]) % 8), e = q < 0 ? -1 : otherSide(q, s), i = next.x + DX[e], j = next.y + DY[e];
    if (e >= 0 && o.inside(i, j) && o.sideUsed(i, j, opposite(e))) { const need = o.sideZ(i, j, opposite(e)) - z, m2 = maxRise(q); if (Math.abs(need - want) > m2 && Math.abs(need) <= most + m2) { want = clamp(need - Math.sign(need) * m2); note('even'); } }
  }
  if (yard?.n === 1 && Math.max(z, z + want) < yard.z) throw Object.assign(new Error('below the yard'), { code: 'yard-low' });
  const lay = dz => (PIECES[p].sides[0] === side ? [z, z + dz] : [z + dz, z]), fits = dz => o.whyNot(x, y, p, ...lay(dz));
  let dz = want; const why = fits(dz);
  if (why === 'grade' || why === 'height') {
    const others = [-2, -1, 0, 1, 2].filter(v => Math.abs(v) <= most && v !== want).sort((a, b) => Math.abs(a - want) - Math.abs(b - want) || Math.abs(a) - Math.abs(b));
    const v = others.find(v => fits(v) === null);
    if (v !== undefined) { dz = v; note(free ? 'even' : 'joint'); }
  }
  o.lay(x, y, p, ...lay(dz));
  return { ...next, z: z + dz };
}

/** Lay the spans of a crossing (crossing.js), and where the land beyond has to be shaped to it, the first piece there. Returns the head after it. */
export function layCrossing(o, c, grade, notes) {
  const note = code => { if (!notes.some(n => n.code === code && n.step === undefined)) notes.push({ code }); };
  for (const r of c.spans) o.span(r);
  note('over'); if (c.even) note('even'); if (!c.shape) return { ...c.head };
  note('shape'); return layOne(o, c.head, 'S', grade === 'auto' ? 'auto' : '', note);
}
/** Is the head at water, with no track over it yet? */
const atWater = (o, { x, y }) => o.inside(x, y) && (o.map.flagsAt(x, y) & FLAG.water) !== 0;
/** Over the water the head stands at: as the bridge button would if that works, else as crossing.js finds it. Throws when it can't. */
function goOver(o, h, grade, notes) {
  const r = grade === 'auto' ? null : planSpan(o, h, 'bridge', null, grade), c = r && !r.why ? { spans: [r], head: r.head } : crossing(o, h, null, grade);
  if (c.why) throw Object.assign(new Error(`no bridge: ${c.why}`), { code: c.why });
  return layCrossing(o, c, grade, notes);
}

/** Does the line end at a point of other track that it can't run into, but where straight on makes it whole (half-way over a slanting crossing)? */
function halfWay(o, { x, y, side, h, z }) {
  const s = opposite(side), i = x + DX[side], j = y + DY[side], ends = endsAt(o.bitsAt, i, j, s, o.sideZ), p = pieceFor(side, h);
  if (ends.length < 2 || p < 0 || !partnersAt(ends).some((q, k) => !q.length && ends[k].x === i && ends[k].y === j && ends[k].z === z)) return false;
  return partnersAt([...ends, { x, y, p, s: side, h: (h + 4) % 8, z }]).every(q => q.length);
}

/** Lay a press { press: ['L', ...], grade } from head on overlay o. notes: gets { code } for what was done besides. Returns the head after it. */
export function layPress(o, head, { press, grade }, notes = []) {
  let h = { ...head };
  const note = code => { if (!notes.some(n => n.code === code && n.step === undefined)) notes.push({ code }); };
  const over = a => { for (let i = 0; i < 3 && atWater(o, a); i++) a = goOver(o, a, grade, notes); return a; };     // (the piece that shapes the far bank may reach the next water)
  for (const [k, t] of press.entries()) {
    if (atWater(o, h)) { h = over(h); if (t === 'S') continue; }
    if (pieceFor(h.side, (h.h + TURN[t]) % 8) < 0) { h = layOne(o, h, 'S', grade, note); note('lead'); h = over(h); if (pieceFor(h.side, (h.h + TURN[t]) % 8) < 0) h = over(layOne(o, h, 'S', grade, note)); }
    h = layOne(o, h, t, grade, note, press[k + 1]);
  }
  for (let k = 0; k < 3 && o.inside(h.x, h.y) && halfWay(o, h); k++) { h = layOne(o, h, 'S', grade, note); note('across'); }
  return h;
}
