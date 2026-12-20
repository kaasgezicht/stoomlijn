// Checking a plan before it is built (PLAN §4.3): the new pieces, in order, against the track as
// it is plus the pieces before them (an overlay, so nothing changes until Build). Each problem is
// a reason with the tile it is on; any reason makes the plan red. Heavy earthworks make it amber.
// The price comes with a breakdown: track, switch and crossing work, earthworks, clearing.
import { PIECES, piecesOf, endsAt, partnersAt } from '../track/bits.js';
import { NONE } from '../track/track.js';
import { earthworks } from './earth.js';
import { COSTS, HEAVY } from './costs.js';

/** A view of `track` with extra pieces added: the Track interface (bitsAt, sideZ, whyNot...). */
export function overlay(track) {
  const o = Object.create(track), bits = new Map(), zs = new Map();
  const key = (x, y, s) => { const sl = track.slot(x, y, s); return sl ? [sl, (sl[0] === track.zE ? 0 : 1) + 2 * sl[1]] : [null, -1]; };
  o.base = track;
  o.bitsAt = (x, y) => track.bitsAt(x, y) | (bits.get(y * track.w + x) || 0);
  o.sideZ = (x, y, s) => { const [sl, k] = key(x, y, s); return !sl ? NONE : zs.has(k) ? zs.get(k) : sl[0][sl[1]]; };
  o.add = (x, y, p, za, zb) => {
    const t = y * track.w + x, [sa, sb] = PIECES[p].sides;
    bits.set(t, (bits.get(t) || 0) | PIECES[p].bit);
    zs.set(key(x, y, sa)[1], za); zs.set(key(x, y, sb)[1], zb);
  };
  return o;
}

/** Tiles of industry yards (no track) and their track rows (track allowed), for a map. */
function industryTiles(map) {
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
 * Check new pieces [{ x, y, p, za, zb }] (za, zb: quarter levels at PIECES[p].sides[0] and [1]).
 * Returns { status: 'green' | 'amber' | 'red', reasons: [{ code, x, y }], cost: { track, joint,
 * earth, clear, total }, earth (see earthworks), pieces }.
 */
export function checkPlan(track, pieces) {
  const o = overlay(track), reasons = [], map = track.map, ind = industryTiles(map);
  const cost = { track: 0, joint: 0, earth: 0, clear: 0, total: 0 };
  const red = (code, x, y) => { if (!reasons.some(r => r.code === code && r.x === x && r.y === y)) reasons.push({ code, x, y }); };
  if (!pieces.length) red('empty', -1, -1);
  for (const { x, y, p, za, zb } of pieces) {
    const why = o.whyNot(x, y, p, za, zb);
    if (why) { red(why, x, y); continue; }
    if (ind.get(y * map.w + x) === 'industry') { red('industry', x, y); continue; }
    if (o.bitsAt(x, y)) cost.joint += COSTS.joint;
    cost.track += COSTS.track * PIECES[p].len;
    o.add(x, y, p, za, zb);
  }
  // every point a new piece touches: no two ends that meet at a bad angle
  for (const { x, y, p } of pieces) for (const s of PIECES[p].sides) {
    if (!(o.bitsAt(x, y) & PIECES[p].bit)) continue;
    const ends = endsAt(o.bitsAt, x, y, s);
    if (ends.length >= 2 && partnersAt(ends).some(ps => ps.length === 0)) red('angle', x, y);
  }
  let earth = { corners: [], clear: [], bare: [], volume: 0, depth: 0, why: null };
  if (!reasons.length) {
    earth = earthworks(o, pieces.filter(q => o.bitsAt(q.x, q.y) & PIECES[q.p].bit));
    if (earth.why) { const q = pieces[0]; red(earth.why === 'earth' ? 'earth' : `earth-${earth.why}`, q.x, q.y); }
  }
  cost.earth = earth.volume * COSTS.earth;
  cost.clear = earth.clear.length * COSTS.clear;
  for (const k of ['track', 'joint', 'earth', 'clear']) cost[k] = Math.round(cost[k]);
  cost.total = cost.track + cost.joint + cost.earth + cost.clear;
  const heavy = earth.volume > HEAVY.volume || earth.depth >= HEAVY.depth;
  return { status: reasons.length ? 'red' : heavy ? 'amber' : 'green', reasons, cost, earth, pieces, heavy };
}

/** The pieces on a tile with their end heights, for demolishing and undo. */
export function piecesOn(track, x, y) {
  return piecesOf(track.bitsAt(x, y)).map(p => { const [za, zb] = track.pieceZ(x, y, p); return { x, y, p, za, zb }; });
}
