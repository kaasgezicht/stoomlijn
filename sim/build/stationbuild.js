// Changes to a station that stands, through the builder (PLAN §32-§34): one end moved, more tracks, a
// higher class, its tracks joined to the line. price() adds the track and signals such a plan lays to the
// platforms' price; doWorks() does it all, as one undo entry ('works': parts, in the order they were built).
import { planResize } from '../rail/stationsize.js';
import { planTracks, planUpgrade } from '../rail/stationtracks.js';
import { planTerminus } from '../rail/terminus.js';
import { planJoin } from '../rail/stationthroat.js';
import { claimSite, withoutSite } from '../rail/stationsite.js';

const CASH = ['money', 'wood', 'iron'];

/** What a plan costs with its track: { ...p, cost, bill, track (the track's check or null), signalCost, why }. */
function price(b, s, p) {
  const { stations: st, money: m, stores } = b.world;
  if (!p || p.kind === 'same') return p || null;
  const track = p.pieces?.length ? withoutSite(st, s, () => b.check(p.pieces)) : null, own = p.kind === 'join' ? { result: { ...p.result, site: s.site }, cost: 0, bill: {} } : st.priced(p);
  const signalCost = p.signals?.length ? b.signalCost(p.signals) : 0, cost = own.cost + (track?.cost.total || 0) + signalCost, bill = { ...own.bill };
  for (const k in track?.bill || {}) bill[k] = (bill[k] || 0) + track.bill[k];
  return { ...p, result: own.result, cost, bill, track, signalCost, why: p.why || track?.reasons.find(r => !CASH.includes(r.code))?.code || (m.can(cost) ? stores.short(bill) : 'money') || null };
}
const plans = { resize: planResize, tracks: planTracks, upgrade: planUpgrade, join: planJoin, terminus: planTerminus };
/** The plan of a change ('resize': end, n; 'tracks': dir, n, join; 'upgrade'; 'join'; 'terminus') with its price; null when there is no such station or change. */
export function planWorks(b, id, what, ...args) {
  const st = b.world.stations, s = st.list.get(id);
  return s ? price(b, s, plans[what](st, s, ...args)) : null;
}
/** Do it, planned again (a train may have come). Returns the station or { why }. */
export function doWorks(b, id, what, ...args) {
  const st = b.world.stations, s = st.list.get(id), p = planWorks(b, id, what, ...args);
  if (!p || p.why || p.kind === 'same' || (what === 'resize' && p.result.len !== args[1])) return { why: p?.why || p?.stop?.why || 'noTrack' };
  const raw = plans[what](st, s, ...args), parts = [], stood = b.world.signals.note(), did = () => parts.push(b.undoList.pop());
  const gone = (raw.signals || []).filter(g => !g.kind), sig = (raw.signals || []).filter(g => g.kind);
  if (gone.length) { b.signals(gone); did(); }
  if (raw.pieces?.length) { claimSite(st, s, false); b.build(raw.pieces); claimSite(st, s, true); did(); }          // the building makes room for the track
  if (what !== 'join') { const r = b.station(raw); if (r.why) { b.undoList.push(...parts); return r; } did(); }
  if (sig.length && !b.signals(sig).why) did();
  if (parts.length === 1) b.undoList.push(parts[0]); else if (parts.length) b.push({ kind: 'works', id, parts, signals: stood });
  return st.list.get(id);
}
/** Undo a 'works' entry; b.undo's result. */
export function undoWorks(b, a) {
  const laid = a.parts.find(p => p.kind === 'build' || p.kind === 'relay'), why = laid ? b.undoStop(laid, a.parts.some(p => p.kind === 'station')) : null; if (why) return why;
  b.undoList.pop(); b.undoList.push(...a.parts); for (let n = a.parts.length; n--;) b.undo();
  b.world.signals.restore(a.signals);                     // those that new switches took away
  const st = b.world.stations, s = st.list.get(a.id); if (s) claimSite(st, s, true);     // the land came back without its building's mark
  return a.kind;
}
