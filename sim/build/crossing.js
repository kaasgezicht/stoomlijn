// Straight on over water (PLAN §84): the bridge a sensible builder puts there when a line comes to a river or
// a lake. It looks at the way ahead, weighs where to land and at which grade, and gives the spans:
//   - the deck keeps LOW quarters above the water; from a bank lower than that the first pieces climb;
//   - it lands on the first good spot beyond, also where the land there lies lower or higher than the deck (the
//     next piece of track then gets a bank or a cutting: `shape`);
//   - wider than the longest bridge: more spans in a row, a pier in the water between them (at most PARTS).
import { FLAG } from '../map.js';
import { DX, DY, opposite, otherSide } from '../track/bits.js';
import { straightPiece } from '../track/spans.js';
import { maxRise } from '../track/track.js';
import { PRICES } from '../data.js';
import { landAtPoint, longest, planSpan, LOW, AIR } from './bridges.js';

export const PARTS = 3;                  // spans in a row, at most
const NEAR = 3, BEYOND = 4, FAR = 12;    // tiles before the water it may begin; tiles past it to land on; quarters the land there may differ
const GRADE = { '+': 1, '++': 2, '-': -1, '--': -2 }, NAME = { 0: '', 1: '+', 2: '++', '-1': '-', '-2': '--' };

/** The way straight on from a head: per piece { wet, land (quarters, at its end), track (height of a line that begins there, or null) }, until it is BEYOND the water. */
function ahead(o, { x, y, side, h }, max) {
  const out = [], m = o.map; let first = -1, dry = 0;
  while (out.length < max + BEYOND && dry <= BEYOND) {
    if (x < 1 || y < 1 || x >= m.w - 1 || y >= m.h - 1) return { way: out, first, edge: true };
    const p = straightPiece(side, h); if (p < 0) return { way: out, first };
    const wet = (m.flagsAt(x, y) & FLAG.water) !== 0, s = otherSide(p, side);
    if (wet) { if (first < 0) first = out.length; dry = 0; } else if (first >= 0) dry++; else if (out.length >= NEAR) return { way: out, first };
    const land = landAtPoint(m, x, y, s) * 4; x += DX[s]; y += DY[s]; side = opposite(s);
    out.push({ wet, land, built: !wet && (m.flagsAt(x, y) & FLAG.built) !== 0, track: o.sideUsed(x, y, side) ? o.sideZ(x, y, side) : null });
  }
  return { way: out, first };
}

/** Is there water in the first tiles straight on from a head? */
export const waterNear = (o, head) => ahead(o, head, NEAR + 1).first >= 0;

/**
 * The bridge from head over the water ahead. type: a bridge type or null; grade: 'auto': the best one; another one ('': level)
 * is kept to if it reaches the other side well. Returns { spans: [planSpan results], head, shape (the land beyond must be shaped), even (the grade asked for
 * was not kept) } or { why: 'water' (no land ahead) | 'water-wide' | 'edge' | a code of the type }.
 */
export function crossing(o, head, type = null, grade = '') {
  const L = longest('bridge', o.map), most = maxRise(straightPiece(head.side, head.h)), { way, first, edge } = ahead(o, head, PARTS * L + 2 * NEAR);
  if (first < 0) return { why: 'span-nothing' };
  const wetAt = k => way[k - 1].wet || !!way[k]?.wet, need = (k, n) => way[k - 1].land + (wetAt(k) ? (k === 1 || k === n - 1 ? 1 : LOW) : AIR);
  let ends = []; for (let k = first + 1; k < way.length; k++) if (way[k - 1].wet || ends.length) if (!way[k].wet) ends.push(k);
  if (!ends.length) return { why: edge ? 'edge' : way.length > PARTS * L ? 'water-wide' : 'water' };
  ends = ends.filter((k, i) => i === ends.length - 1 || !way[k + 1]?.wet || !way.slice(k + 1).some((q, j) => !q.wet && j > 0));      // not on one tile between two waters
  const asked = grade === 'auto' ? null : Math.max(-most, Math.min(most, GRADE[grade] || 0)), all = Array.from({ length: 2 * most + 1 }, (_, i) => i - most);
  const best = grades => {
    let b = null;
    for (const n of ends) for (const g of grades) for (let m = 0; m <= 6 && m < n; m++) {
      if (m && g === most) break;                                                        // m pieces that climb first, from a low bank
      const at = k => head.z + (k <= m ? k * most : m * most + (k - m) * g), z = at(n), to = way[n - 1];
      if (z < 0 || z > 120) continue;
      let ok = true; for (let k = 1; k < n && ok; k++) ok = at(k) >= need(k, n); if (!ok || (wetAt(n) && z < to.land)) continue;
      const off = z - (to.track ?? to.land), next = way[n] ? Math.abs(way[n].land - z) : 0; if (to.track === null ? Math.abs(off) > FAR : off) continue;
      const cost = n + (Math.abs(off) < 4 ? Math.abs(off) / 4 : 4 + Math.abs(off)) + Math.max(0, next - 4) / 2 + Math.abs(g) * (2 + n / 6) + (m ? 5 + m : 0) + (to.built ? 40 : 0);
      if (!b || cost < b.cost) b = { n, g, m, cost, off };
    }
    return b;
  };
  // a slope asked is kept, unless it ends in a cutting below the next bank
  const free = best(all), own = asked === null ? free : best([asked]), kept = own && (!free || own.off >= -4 || own.cost <= free.cost + 12) ? own : null, b = kept || free; if (!b) return { why: 'water-high' };
  const spans = []; let h = head; const max = type && PRICES.bridges[type] ? PRICES.bridges[type].maxLen : L;
  if (type && b.n > max) return { why: 'type-long' };
  for (const [n, g] of [[b.m, most], [b.n - b.m, b.g]]) for (let left = n, parts = Math.ceil(n / L); left > 0; parts--) {
    const k = Math.ceil(left / parts), r = planSpan(o, h, 'bridge', type, NAME[g], k); if (!r.span) return { why: r.why };
    spans.push(r); h = r.head; left -= k;
  }
  return { spans, head: h, shape: Math.abs(b.off) >= 4, even: asked !== null && (!kept || b.m > 0) };
}
