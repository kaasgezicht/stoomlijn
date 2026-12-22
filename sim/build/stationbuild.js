// Changes to a station that stands, through the builder (PLAN §32, §33): one end moved, more tracks, a
// higher class. price() adds the track such a plan lays to the platforms' price; carry() does it all, as one
// undo entry ('works': the track, then the station).
import { planResize } from '../rail/stationsize.js';
import { planTracks, planUpgrade } from '../rail/stationtracks.js';
import { claimSite, withoutSite } from '../rail/stationsite.js';

const CASH = ['money', 'wood', 'iron'];

/** What a plan costs with its track: { ...p, cost, bill, track (the track's check or null), why }. */
function price(b, s, p) {
  const { stations: st, money: m, stores } = b.world;
  if (!p || p.kind === 'same') return p || null;
  const track = p.pieces?.length ? withoutSite(st, s, () => b.check(p.pieces)) : null, own = st.priced(p), cost = own.cost + (track?.cost.total || 0), bill = { ...own.bill };
  for (const k in track?.bill || {}) bill[k] = (bill[k] || 0) + track.bill[k];
  return { ...p, result: own.result, cost, bill, track, why: p.why || track?.reasons.find(r => !CASH.includes(r.code))?.code || (m.can(cost) ? stores.short(bill) : 'money') || null };
}
const plans = {
  resize: (st, s, end, n) => planResize(st, s, end, n),
  tracks: (st, s, dir, n) => planTracks(st, s, dir, n),
  upgrade: (st, s) => planUpgrade(st, s),
};
/** The plan of a change ('resize': end, n; 'tracks': dir, n; 'upgrade') with its price; null when there is no such station or change. */
export function planWorks(b, id, what, ...args) {
  const st = b.world.stations, s = st.list.get(id);
  return s ? price(b, s, plans[what](st, s, ...args)) : null;
}
/** Do it, planned again (a train may have come). Returns the station or { why }. */
export function doWorks(b, id, what, ...args) {
  const st = b.world.stations, s = st.list.get(id), p = planWorks(b, id, what, ...args);
  if (!p || p.why || p.kind === 'same' || (what === 'resize' && p.result.len !== args[1])) return { why: p?.why || p?.stop?.why || 'noTrack' };
  const raw = plans[what](st, s, ...args), laid = raw.pieces?.length;
  if (laid) { claimSite(st, s, false); b.build(raw.pieces); claimSite(st, s, true); }          // the building makes room for the track
  const r = b.station(raw);
  if (laid && !r.why) { const y = b.undoList.pop(), x = b.undoList.pop(); b.push({ kind: 'works', parts: [x, y] }); }
  return r;
}
/** Undo a 'works' entry; b.undo's result. */
export function undoWorks(b, a) {
  const why = b.undoStop(a.parts[0], true); if (why) return why;
  b.undoList.pop(); b.undoList.push(...a.parts); b.undo(); b.undo();
  const st = b.world.stations, s = st.list.get(a.parts[1].id); if (s) claimSite(st, s, true);     // the land came back without its building's mark
  return a.kind;
}
