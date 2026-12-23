// One press of a piece in the Pieces tool (PLAN §83): what a sensible builder lays for it. The button says where the
// line turns and how it should climb; the rest is done here, piece by piece, and told in notes:
//   lead    a slanting line can only turn to a side at every other point: a short straight first
//   across  a line that comes slanting onto another at right angles goes on over it, so the crossing is whole
//   even    the last pieces before other track rise or fall to meet it
//   along   it runs over track that is there, at that track's slope
//   joint   at a switch or crossing the slope keeps to the track there; the chosen one goes on after it
// Slopes: '', '+', '++', '-', '--', or 'auto': with the land. Nothing is stored but the press, so a plan that is
// laid again elsewhere finds its own way.
import { PIECES, DX, DY, opposite, otherSide, isAxis, piecesOf, endsAt, partnersAt } from '../track/bits.js';
import { NONE, maxRise } from '../track/track.js';
import { pieceFor, walkOver } from '../track/lay.js';
import { landAtPoint } from './bridges.js';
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

/** With the land: the rise that brings piece p nearest to the ground where it ends; no fall towards water (a bridge needs the height). */
function withLand(o, { x, y, side, h, z }, p) {
  const out = otherSide(p, side), d = Math.round(landAtPoint(o.map, x, y, out) * 4 - z);
  if (d < 0) for (let k = 0, i = x, j = y, s = side; k < 5 && o.inside(i, j); k++) { if (o.map.flagsAt(i, j) & FLAG.water) return 0; const e = otherSide(pieceFor(s, h), s); i += DX[e]; j += DY[e]; s = opposite(e); }
  const most = Math.abs(d) >= 4 ? maxRise(p) : 1;
  return Math.max(-most, Math.min(most, d));
}

/** Lay one piece turning by t ('S', 'L', 'R') from head at; returns the head after it. */
function layOne(o, at, t, grade, note) {
  const { x, y, side, z } = at, h = (at.h + TURN[t]) % 8, p = pieceFor(side, h);
  if (p < 0) throw Object.assign(new Error('no piece'), { code: 'turn' });
  const out = otherSide(p, side), on = walkOver(o, x, y, p, side, z), next = { x: x + DX[out], y: y + DY[out], side: opposite(out), h };
  if (on !== null) { note('along'); return { ...next, z: on }; }
  if (!o.inside(x - 1, y - 1) || !o.inside(x + 1, y + 1)) throw Object.assign(new Error('off the map'), { code: 'edge' });
  const most = maxRise(p), clamp = v => Math.max(-most, Math.min(most, v)), free = grade === 'auto' || !grade;
  let want = grade === 'auto' ? withLand(o, { x, y, side, h, z }, p) : clamp(GRADE[grade]);
  if (free) {
    const t = trackAhead(o, { x, y, side, h, z }), d = t ? t.z - z : 0, need = Math.abs(d) - (t ? t.n - 1 : 0) * most;
    if (t && Math.abs(d) <= EVEN) {
      const to = need > 0 ? Math.sign(d) * Math.min(most, need) : grade === 'auto' && Math.abs(t.z - z - want) > (t.n - 1) * most ? 0 : want;
      if (to !== want && need > 0) note('even');
      want = to;
    }
  }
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
  for (const t of press) {
    if (pieceFor(h.side, (h.h + TURN[t]) % 8) < 0) { h = layOne(o, h, 'S', grade, note); note('lead'); }
    h = layOne(o, h, t, grade, note);
  }
  for (let k = 0; k < 3 && o.inside(h.x, h.y) && halfWay(o, h); k++) { h = layOne(o, h, 'S', grade, note); note('across'); }
  return h;
}
