// Checking a plan before it is built (PLAN §4.3): the new pieces, in order, against the track as
// it is plus the pieces before them (an overlay, so nothing changes until Build). Each problem is
// a reason with the tile it is on; any reason makes the plan red. Heavy earthworks make it amber.
// The price comes with a breakdown: track, switch and crossing work, earthworks, clearing.
import { PIECES, piecesOf, endsAt, partnersAt, LAYER } from '../track/bits.js';
import { NONE } from '../track/track.js';
import { earthworks } from './earth.js';
import { COSTS, HEAVY } from './costs.js';
import { FLAG } from '../map.js';
import { VILLAGES } from '../data.js';
import { spanCost, spanLong, razeCost } from './bridges.js';

/**
 * A view of `track` with extra pieces (and spans) added: the Track interface (bitsAt, sideZ,
 * whyNot, spanAt...). Nothing changes on the track itself.
 */
export function overlay(track) {
  const o = Object.create(track), bits = new Map(), zs = new Map(), spanTiles = new Map();
  o.base = track;
  o.bitsAt = (x, y) => track.bitsAt(x, y) | (bits.get(y * track.w + x) || 0);
  o.sideZ = (x, y, s, l = 0) => { const sl = track.slot(x, y, s, l); return !sl ? NONE : zs.has(sl[2]) ? zs.get(sl[2]) : track.sideZ(x, y, s, l); };   // an overlay of an overlay sees both
  o.zAt = o.sideZ;
  o.spanAt = (x, y) => spanTiles.get(y * track.w + x) || track.spanAt(x, y);
  o.add = (x, y, p, za, zb) => {
    const t = y * track.w + x, [sa, sb] = PIECES[p].sides, l = PIECES[p].layer;
    bits.set(t, (bits.get(t) || 0) | PIECES[p].bit);
    zs.set(track.slot(x, y, sa, l)[2], za); zs.set(track.slot(x, y, sb, l)[2], zb);
    if (l && o.laying) spanTiles.set(t, o.laying);
  };
  return o;
}

/** The level of an industry's yard. */
export const yardLevel = (map, i) => map.corner(i.x + (i.w >> 1), i.y + (i.h >> 1));

/** Tiles of industry yards (no track) and their track rows (track allowed), for a map. */
export function industryTiles(map) {
  if (map._industryTiles) return map._industryTiles;
  const out = new Map();
  for (const s of map.sites.industries || []) {
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) out.set((s.y + j) * map.w + s.x + i, 'industry');
    const [x0, y0, x1, y1] = s.track;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.set(y * map.w + x, 'row');
  }
  return (map._industryTiles = out);
}

/**
 * Check new pieces [{ x, y, p, za, zb, span? }] (za, zb: quarter levels at PIECES[p].sides[0] and
 * [1]; span: index into spans, for the layer-1 pieces of a bridge or tunnel) and the spans
 * [{ span, why }] (as planPieces gives them). raze: village houses in the way come down, for a price
 * (amber; houses: the buildings); without it, and for a church or town hall, they are a reason.
 * Returns { status: 'green' | 'amber' | 'red', reasons: [{ code, x, y }], cost: { track, joint,
 * earth, clear, bridge, tunnel, total }, earth (see earthworks), pieces, spans, heavy, long }.
 */
export function checkPlan(track, pieces, spans = [], raze = false) {
  const o = overlay(track), reasons = [], map = track.map, ind = industryTiles(map);
  const cost = { track: 0, joint: 0, earth: 0, clear: 0, bridge: 0, tunnel: 0, houses: 0, total: 0 }, houses = [];
  const red = (code, x, y) => { if (!reasons.some(r => r.code === code && r.x === x && r.y === y)) reasons.push({ code, x, y }); };
  if (!pieces.length) red('empty', -1, -1);
  o.razed = new Set();
  if (raze) for (const { x, y, span } of pieces) {
    if (span !== undefined || !map.inside(x, y) || !(map.flagsAt(x, y) & FLAG.built) || o.razed.has(y * map.w + x)) continue;
    const h = map.houseAt(x, y); if (!h) continue;
    if (VILLAGES.kinds[h.kind].keep) { red('landmark', x, y); continue; }
    houses.push(h); cost.houses += razeCost(h);
    for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) o.razed.add((h.y + j) * map.w + h.x + i);
  }
  for (const { x, y, p, za, zb, span } of pieces) {
    o.laying = span === undefined ? null : spans[span].span;
    const why = o.whyNot(x, y, p, za, zb);
    o.laying = null;
    if (why) { if (why !== 'built' || !reasons.some(r => r.code === 'landmark')) red(why, x, y); continue; }
    if (span !== undefined) { o.laying = spans[span].span; o.add(x, y, p, za, zb); o.laying = null; continue; }
    if (ind.get(y * map.w + x) === 'industry') { red('industry', x, y); continue; }
    if (o.bitsAt(x, y) & 63) cost.joint += COSTS.joint;
    cost.track += COSTS.track * PIECES[p].len;
    o.add(x, y, p, za, zb);
  }
  let long = false;
  for (const { span, why } of spans) {
    if (why) red(why, span.x, span.y);
    cost[span.kind] += spanCost(span);
    long = long || spanLong(span);
  }
  // every point a new piece touches: no two ends that meet at a bad angle
  for (const { x, y, p } of pieces) for (const s of PIECES[p].sides) {
    if (!(o.bitsAt(x, y) & PIECES[p].bit)) continue;
    const ends = endsAt(o.bitsAt, x, y, s, o.sideZ);
    if (ends.length >= 2 && partnersAt(ends).some(ps => ps.length === 0)) red('angle', x, y);
  }
  let earth = { corners: [], clear: [], bare: [], volume: 0, depth: 0, why: null };
  if (!reasons.length) {
    const tunnels = pieces.filter(q => q.span !== undefined && spans[q.span].span.kind === 'tunnel').map(q => q.y * map.w + q.x);
    earth = earthworks(o, pieces.filter(q => q.span === undefined && o.bitsAt(q.x, q.y) & PIECES[q.p].bit), tunnels);
    if (earth.why) { const [x, y] = earth.at || [pieces[0].x, pieces[0].y]; red(earth.why === 'earth' ? 'earth' : `earth-${earth.why}`, x, y); }
  }
  cost.earth = earth.volume * COSTS.earth;
  cost.clear = earth.clear.length * COSTS.clear;
  for (const k of ['track', 'joint', 'earth', 'clear']) cost[k] = Math.round(cost[k]);
  cost.total = cost.track + cost.joint + cost.earth + cost.clear + cost.bridge + cost.tunnel + cost.houses;
  const heavy = earth.volume > HEAVY.volume || earth.depth >= HEAVY.depth;
  return { status: reasons.length ? 'red' : heavy || long || houses.length ? 'amber' : 'green', reasons, cost, earth, pieces, spans, heavy, long, houses };
}

/** The ground pieces on a tile with their end heights, for demolishing and undo. */
export function piecesOn(track, x, y) {
  return piecesOf(track.bitsAt(x, y) & 63).map(p => { const [za, zb] = track.pieceZ(x, y, p); return { x, y, p, za, zb }; });
}
