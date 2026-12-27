// The build bar's status line (PLAN §4.3): the tool's hint, what a tap would lift, or the plan's
// state (green, amber, red with the reasons) and its price with the breakdown.
import { T } from './strings.js';
import { MONEY } from '../sim/data.js';
import { placeBill } from '../sim/stores.js';
import { goodsList } from './market.js';

const B = T.build;

/** "Track 1,200 · Earthworks 300 · …" for a check result. */
export const costList = c => ['track', 'joint', 'earth', 'clear', 'houses', 'bridge', 'tunnel', 'signals'].filter(k => c.cost[k]).map(k => `${B.cost[k]} ${B.money(c.cost[k])}`).join(' · ');

/** The status line's HTML. st: the build bar's state; w: the world; route: the Route tool. */
export function statusHtml(st, w, route, planning) {
  if (st.msg) return st.msg;
  if (st.tool === 'depot') return B.hintDepot(w ? `${B.money(w.money.cost(MONEY.depot))}, ${goodsList(placeBill('depot', w.money.costs))}` : B.money(MONEY.depot));
  if (st.tool === 'demolish') {
    const h = st.hover, d = h && w ? w.builder.demolishInfo(h.x, h.y) : null;
    if (d?.station) return B.liftsStation(d.station);
    if (d?.depot) return B.liftsDepot;
    if (d?.lineside) return B.line.lifts[d.lineside];
    if (d?.train) return B.underTrain;
    if (d?.stored) return T.storage.full1(d.stored);
    return d?.pieces ? B.lifts(d.pieces, B.money(d.refund), d.span && B.spanInfo[d.span === 'tunnel' ? 'tunnel' : w.track.spanAt(h.x, h.y).type]) : B.hintDemolish;
  }
  if (!planning) return '';
  if (st.tool === 'route' && route.busy) return B.searching(route.progress);
  if (st.drawErr) return `<b class="red">${B.reasons[st.drawErr] || st.drawErr}</b>`;
  if (!st.head) return st.tool === 'draw' ? B.hintDraw : st.tool === 'route' ? (route.start ? B.hintRouteEnd : B.hintRoute) : B.hintPieces;
  if (st.plan?.error) return `<b class="red">${B.reasons[st.plan.error] || B.reasons.turn}</b>`;
  if (!st.check) return B.hintHead;
  return checkHtml(st, st.check, st.plan);
}

/** A track plan's check: green, amber or red with the reasons, its last bridge or tunnel, the price. */
export function checkHtml(st, c, plan) {
  const cost = costList(c), notes = (st.tool === 'draw' && st.eased ? `${B.notes.eased} ` : '') + (plan.notes || []).filter(n => n.step === st.steps.length - 1).map(n => B.notes[n.code]).join(' ');   // of the last press
  const last = plan.spans[plan.spans.length - 1], span = last ? B.spanLen(B.spanInfo[last.span.type], last.span.n) + ' ' : '';
  const j = st.tool === 'route' && st.joins, joins = !j ? '' : ` <b class="${j.apart ? 'red' : ''}">${j.apart ? B.ends.apart : j.joined ? B.ends.joins : B.ends.open}</b>${j.apart ? ` ${j.apart === 'route-none' ? B.ends.noWay : B.reasons[j.apart] || B.ends.noWay}` : ''}`;
  const why = c.reasons.map(r => B.reasons[r.code] || r.code).filter((t, i, a) => a.indexOf(t) === i).join(' ');
  const hint = st.tool === 'route' ? ` <span class="cost">${B.hintRouteDrag}</span>` : '';
  return `${st.repeat ? `<b>${B.repeat}</b> ` : ''}<b class="${c.status}">${c.houses?.length && c.status !== 'red' ? B.razes(c.houses.length) : B.status[c.status]}</b>${joins} ${span}${why} ${notes} <span class="cost">${cost} · <b>${B.cost.total} ${B.money(c.cost.total)} · ${goodsList(c.bill)}</b></span>${hint}`;
}
