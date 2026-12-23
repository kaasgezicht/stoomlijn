// Laying the line level for a station (PLAN §85): what sim/rail/levelplan.js planned is done here, with its land, and undone.
// Track that only changes height stays where it is: its wear and signals are kept.
import { COSTS } from './costs.js';
import { PIECES } from '../track/bits.js';

const LABOUR = 0.5;                     // moving a piece of track up or down costs this share of laying it
const len = ps => ps.reduce((a, q) => a + PIECES[q.p].len, 0);

/** What a relay costs: { cost, bill } (with the Costs slider). */
export function relayPrice(b, r) {
  const raw = r.check.cost.total - COSTS.track * len(r.keep) * (1 - LABOUR), m = b.world.money, bill = b.billOf(r.lay, []), back = b.billOf(r.lift, [], COSTS.refund);
  for (const k in back) bill[k] = Math.max(0, (bill[k] || 0) - back[k]);
  return { cost: Math.max(0, Math.round((m ? m.cost(raw) : raw) - b.refundOf(r.lift))), bill };
}

/** The heights of the sides of pieces, as track.reheight takes them. */
const sidesOf = ps => ps.flatMap(q => PIECES[q.p].sides.map((s, i) => [q.x, q.y, s, i ? q.zb : q.za]));

/** Do it; one undo entry ('relay'). */
export function doRelay(b, r) {
  const w = b.world, tr = w.track, { cost, bill } = relayPrice(b, r), land = b.earthwork(r.check.earth, [...r.keep, ...r.lay]);
  const was = r.keep.map(q => { const [za, zb] = tr.pieceZ(q.x, q.y, q.p); return { ...q, za, zb }; }), lift = r.lift.map(q => { const [za, zb] = tr.pieceZ(q.x, q.y, q.p); return { x: q.x, y: q.y, p: q.p, za, zb }; });
  const worn = w.wear?.note(lift) || [], signals = w.signals?.note() || [];
  for (const q of lift) tr.remove(q.x, q.y, q.p);
  tr.reheight(sidesOf(r.keep));
  for (const q of r.lay) tr.lay(q.x, q.y, q.p, q.za, q.zb);
  b.spend(cost, bill);
  b.push({ kind: 'relay', was, lift, lay: r.lay.map(q => ({ ...q })), worn, signals, ...land, cost, bill });
}

/** Why it can't be undone ('blocked': a train stands there; 'ridden': one ran over new track), or null. */
export function relayStop(b, a) {
  const tr = b.world.trains; if (!tr) return null;
  if ([...a.was, ...a.lay].some(q => tr.occupied(q.x, q.y))) return 'blocked';
  return a.lay.some(q => tr.rodeSince(q.x, q.y, a.tick)) ? 'ridden' : null;
}
export function undoRelay(b, a) {
  const w = b.world, tr = w.track;
  for (const q of a.lay) tr.remove(q.x, q.y, q.p);
  tr.reheight(sidesOf(a.was));
  for (const q of a.lift) tr.lay(q.x, q.y, q.p, q.za, q.zb);
  b.putEarth(a); w.wear?.restore(a.worn); w.signals?.restore(a.signals);
  b.spend(-a.cost, a.bill, -1);
}
