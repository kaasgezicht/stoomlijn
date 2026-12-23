// Planning a bridge or a tunnel from a build head (PLAN §4.2, §15): the span runs straight on at
// the head's heading and the chosen grade, and finds its own length. A bridge leaves the land and
// ends where the land comes up to its deck again; a tunnel enters a hill and ends where it comes
// out. The bridge type is chosen from what it crosses, its length and its height, unless the
// player picked one. Land heights are read at the points (side midpoints: the higher corner).
import { FLAG } from '../map.js';
import { PIECES, DX, DY } from '../track/bits.js';
import { CLEARANCE } from '../track/track.js';
import { spanPieces } from '../track/spans.js';
import { PRICES, VILLAGES } from '../data.js';

export const BRIDGE_TYPES = ['trestle', 'girder', 'viaduct', 'steel'];
/** The types this company can build: steel once it is bought (`map.steel`, upgrades.js). */
export const typesFor = map => (map.steel ? BRIDGE_TYPES : BRIDGE_TYPES.slice(0, 3));
const GRADE = { '': 0, '+': 1, '++': 2, '-': -1, '--': -2 };
// the two corners [dx, dy] at the midpoint of each side
const SIDE_CORNERS = [[[1, 0], [1, 1]], [[0, 1], [1, 1]], [[0, 0], [0, 1]], [[0, 0], [1, 0]]];

/** Land height (levels) at side s of tile (x, y): the higher of the side's two corners. */
export function landAtPoint(map, x, y, s) {
  return Math.max(...SIDE_CORNERS[s].map(([dx, dy]) => map.corner(x + dx, y + dy)));
}

/** Least land over a drawn tunnel's inner points (quarters, 1 level): it stays under in a dip of the
 *  hill. Its ends, and a tunnel the Pieces tool sizes itself, keep the full CLEARANCE. */
export const COVER = 4;
/** Room under a deck (quarters): over land, and over water, where half a level will do. */
export const AIR = 4, LOW = 2;
/** The least a deck must lie above the land at the point where piece q ({ x, y, sOut }) ends; edge: the first or last point under it. */
export function roomUnder(map, { x, y, sOut }, edge = false) {
  const wet = (i, j) => map.inside(i, j) && (map.flagsAt(i, j) & FLAG.water) !== 0;
  return wet(x, y) || wet(x + DX[sOut], y + DY[sOut]) ? (edge ? 1 : LOW) : AIR;
}

/** The longest span of a kind (pieces). */
export const longest = (kind, map) => (kind === 'tunnel' ? PRICES.tunnel.maxLen : Math.max(...typesFor(map).map(t => PRICES.bridges[t].maxLen)));

/**
 * Plan a span from head { x, y, side, h, z } on track view o.
 * kind: 'bridge' | 'tunnel'; type: a bridge type or null (automatic); grade: '' | '+' | '++' | '-' | '--';
 * fixedN: a length in pieces chosen by the caller (0: find it).
 * Returns { span, pieces (layer 1, as spans.js), head (after it), why: null | code, height (levels
 * of the deck above the lowest ground under it; tunnels: the least cover), over: { water, track } }.
 * The span is returned also when why is set, if its length was found (so it can be shown red).
 */
export function planSpan(o, head, kind, type = null, grade = '', fixedN = 0) {
  const map = o.map, g = Math.max(-1 - (1 - head.h % 2), Math.min(2 - head.h % 2, GRADE[grade] || 0)), out = { span: null, pieces: [], head, why: null, height: 0, over: { water: false, track: false } };
  if (fixedN > longest(kind, map)) return { ...out, why: kind === 'bridge' ? 'span-long' : 'tunnel-long' };
  const probe = spanPieces({ ...head, n: fixedN || longest(kind, map), g });
  if (!probe) return { ...out, why: 'turn' };
  let n = 0, lowest = Infinity;
  for (let k = 1; k <= probe.pieces.length; k++) {
    const q = probe.pieces[k - 1], z = head.z + g * k;
    if (!map.inside(q.x, q.y) || q.x < 1 || q.y < 1 || q.x >= map.w - 1 || q.y >= map.h - 1) return { ...out, why: 'edge' };
    const land = landAtPoint(map, q.x, q.y, q.sOut) * 4;
    if (fixedN) {                                   // a given length (the Draw tool): the inner points must be clear
      const clear = kind === 'bridge' ? land <= z - roomUnder(map, q, k === 1 || k === fixedN - 1) : land >= z + COVER;
      if (k < fixedN && !clear) return { ...out, why: kind === 'bridge' ? 'span-hill' : 'tunnel-air' };
      if (k < fixedN) lowest = Math.min(lowest, kind === 'bridge' ? z - land : land - z);
      else n = fixedN;
      continue;
    }
    if (kind === 'bridge' ? land <= z - 4 : land >= z + CLEARANCE) { lowest = Math.min(lowest, kind === 'bridge' ? z - land : land - z); continue; }
    n = k;
    if (k < 2) return { ...out, why: kind === 'bridge' ? 'span-nothing' : 'tunnel-nothing' };
    if (kind === 'bridge' && [[q.x, q.y], [q.x + DX[q.sOut], q.y + DY[q.sOut]]].some(([i, j]) => map.flagsAt(i, j) & FLAG.water)) return { ...out, why: 'span-low' };      // it would come down in the water
    if (kind === 'bridge' && land > z + 4) return { ...out, why: 'span-hill' };
    if (kind === 'tunnel' && land < z - 4) return { ...out, why: 'tunnel-air' };
    break;
  }
  if (!n) return { ...out, why: kind === 'bridge' ? 'span-long' : 'tunnel-long' };
  const pieces = probe.pieces.slice(0, n), over = { water: false, track: false };
  let why = null;
  for (const q of pieces) {
    const f = map.flags[q.y * map.w + q.x];
    if (f & FLAG.water) over.water = true;
    if (o.bitsAt(q.x, q.y) & 63) over.track = true;
    if (kind === 'bridge' && f & FLAG.built) why = why || 'span-built';
    if (map.sites && industryAt(map, q.x, q.y)) why = why || 'industry';
  }
  const height = lowest === Infinity ? 0 : Math.floor(lowest / 4);
  if (kind === 'tunnel') type = 'tunnel';
  else if (!type) type = autoType(n, height, over, map.steel);
  else if (!['tunnel', ...typesFor(map)].includes(type)) why = why || 'type-locked';
  else if (n > PRICES.bridges[type].maxLen) why = why || 'type-long';
  else if (height > PRICES.bridges[type].maxHeight) why = why || 'type-high';
  const span = { kind, type, x: head.x, y: head.y, side: head.side, h: head.h, n, z: head.z, g };
  const lay = spanPieces(span);
  return { span, pieces: lay.pieces, head: lay.end, why, height, over };
}

/** The bridge type for a span: girder over track and water, trestle low and short, else viaduct, or steel where that is too short. */
export function autoType(n, height, over, steel = false) {
  const fits = t => n <= PRICES.bridges[t].maxLen && height <= PRICES.bridges[t].maxHeight;
  if ((over.track || over.water) && fits('girder')) return 'girder';
  if (fits('trestle')) return 'trestle';
  return steel && !fits('viaduct') ? 'steel' : 'viaduct';
}

/** A village house on tile (x, y) that comes down for a line, at a price (a church or a town hall doesn't): it, or null. */
export function razable(map, x, y) {
  const h = map.flagsAt(x, y) & FLAG.built ? map.houseAt?.(x, y) : null;
  return h && !VILLAGES.kinds[h.kind].keep ? h : null;
}
/** The price of taking it down. */
export const razeCost = h => VILLAGES.raze * Math.max(1, VILLAGES.kinds[h.kind].homes);

/** Price of a span: per tile of length by type, plus the portals of a tunnel. */
export function spanCost(span) {
  const len = spanPieces(span).pieces.reduce((a, q) => a + PIECES[q.p].len, 0);
  return span.kind === 'tunnel' ? Math.round(len * PRICES.tunnel.perTile + 2 * PRICES.tunnel.portal) : Math.round(len * PRICES.bridges[span.type].perTile);
}

/** Is the span long enough to make the ghost amber? */
export const spanLong = span => span.n > PRICES.long[span.kind];

function industryAt(map, x, y) {
  for (const s of map.sites.industries || []) if (x >= s.x && y >= s.y && x < s.x + s.w && y < s.y + s.h) return true;
  return false;
}
