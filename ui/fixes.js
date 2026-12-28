// What helps with an alert (stuck.js), as buttons in the list of trains and the first of them in its message (PLAN §124.2): { act, arg, icon, text, tip }.
// act is the button's data attribute; `doFix` in ui/trains.js does it. Also the words of the alerts about earnings and of trains that send each other back.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { isYard } from '../sim/rail/yardplan.js';
import { canRepair } from '../sim/rail/repair.js';
import { throughOf } from '../sim/rail/earning.js';

const W = T.wrong, U = W.unpaid;
const depot = (tr, text = T.orders.depot, to = 0) => ({ act: 'todepot', arg: to ? `${tr.id},${to}` : tr.id, icon: 'depot', text: `${text} (${tr.name})` });
const route = tr => ({ act: 'route', arg: tr.id, icon: 'route', text: T.orders.title, tip: T.orders.tip });
const drive = tr => ({ act: 'driveout', arg: tr.id, icon: 'drive', text: `${T.drive.out} (${tr.name})`, tip: T.drive.outTip });

/** For a train that stands in others' way. */
function away(w, tr) {
  if (tr.rescue) return []; const go = tr.hold ? [{ act: 'letgo', arg: tr.id, icon: 'play', text: W.go(tr.name), tip: W.goTip }] : w.orders.idle(tr) && !canRepair(tr) ? [route(tr)] : [];
  return [...go, ...(tr.depotRun === 'stay' ? [] : [depot(tr)]), ...(go.length ? [] : [drive(tr)])];
}
/** out: the train that can get to a depot (stuck.wayOut), or 0. */
export function fixesOf(w, a, out) {
  const T1 = w.trains.list, tr = T1.get(a.ids[0]); if (!tr || a.kind === 'failed' || a.kind === 'coal') return [];
  if (a.kind === 'nostops') return [route(tr)];
  if (a.kind === 'held') return away(w, tr);
  if (a.kind === 'lost') return [...(tr.depotRun === 'stay' && !tr.rescue ? [depot(tr, T.storage.other)] : []), drive(tr)];
  if (a.kind === 'unpaid') {
    if (a.reason === 'waits') { const o = T1.get(a.other); return o ? away(w, o) : [route(tr), drive(tr)]; }
    const s = ['one', 'through'].includes(a.reason) && w.stations.list.get(a.station); return [...(s ? [{ act: 'stopat', arg: `${tr.id},${s.id}`, icon: 'station', text: W.stopAt(s.name) }] : []), route(tr)];
  }
  const o = T1.get(out); return [...(o ? [depot(o, T.orders.depot, w.stuck.depotOut(o))] : []), drive(o || tr)];      // a circle, or two that send each other back
}
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const fixHtml = f => `<button class="go" data-${f.act}="${f.arg}" ${f.tip ? `title="${f.tip}"` : ''}>${ICONS[f.icon]}<span>${esc(f.text)}</span></button>`;
/** Stop at station s wherever the route of train tr only leads through it. */
export function stopAt(w, tr, s) { for (let i; (i = tr.orders.findIndex(o => throughOf(w, o)?.id === s)) >= 0;) if (!w.orders.stopAt(tr, i)) return; }

/** Why a train earns nothing, in words. why: what the train in its way does (trainlist.js). */
export function unpaidText(w, a, why) {
  const tr = w.trains.list.get(a.ids[0]), n = tr?.name, s = w.stations.list.get(a.station)?.name, o = w.trains.list.get(a.other), k = a.reason;
  if (k === 'waits') return o ? U.waits(n, o.name, why(w, o.id)) : U.red(n);
  if (k === 'one') { const at = w.stations.list.get(tr?.orders.find(q => q.mode !== 'pass')?.id); return (at && isYard(at.cls) ? U.oneGoods : U.one)(n, s); }
  return U[k](n, s);
}
