// Coal as a resource (PLAN §125) in the interface: the calls in time with a button that buys, what the coal panel shows of it, the colour in the top bar.
// The rules: sim/rail/coaling.js.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { LOTS } from '../sim/stores.js';
import { crewIn } from '../sim/rail/rescue.js';
import { stageWaits } from './upgrades.js';

const C = T.coal, money = T.build.money;
const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** The amount in the top bar: '' enough, 'soon' (orange) for less than six months, 'low' (red) for less than two. */
export const coalLook = w => ['', 'soon', 'low', 'low'][w.stores.have.coal < 0.05 && !w.real ? 3 : w.coaling.level()];
/** How much one tap buys: 50 t, or 10 t when there is no money for that. */
export const lotOf = w => (w.money.can(w.stores.quote('coal', LOTS[1])) ? LOTS[1] : LOTS[0]);
const label = (w, n) => C.buy(n, money(w.stores.quote('coal', n)));
/** Buy n tonnes of coal, told by say. True if it was bought. */
export function buyCoal(w, n, say) { const m = money(w.stores.quote('coal', n)), why = w.stores.buy('coal', n); say(why ? (n > LOTS[0] ? C.dear(n) : C.none) : C.bought(n, m)); return !why; }
/** The button of an alert or a message: { text, act }. */
export const buyButton = (w, say) => { const n = lotOf(w); return { text: label(w, n), act: () => buyCoal(w, n, say) }; };
export const buyHtml = w => { const n = lotOf(w); return `<button class="go" data-buycoal="${n}">${ICONS.coal}<span>${label(w, n)}</span></button>`; };

/** The calls since `had` (coaling.count then), the gravest only: its words, or null. */
export function callText(w, had) {
  const i = [2, 1, 0].find(i => w.coaling.count[i] > had[i]); if (i === undefined) return null;
  const m = w.coaling.lasts(); return i === 0 && !w.stages.has('coal') ? C.early(m) : C.calls[i](m);
}

/** The nearest coal mine and the factory nearest to it: from the company's stations, or from the middle of the map. */
function mineAndFactory(w) {
  const all = w.map.sites?.industries || [], at = [...w.stations.list.values()], far = (i, s) => Math.hypot(i.x - s.x, i.y - s.y), from = i => (at.length ? Math.min(...at.map(s => far(i, s))) : far(i, { x: w.map.w / 2, y: w.map.h / 2 }));
  const least = (l, f) => l.reduce((b, i) => (!b || f(i) < f(b) ? i : b), null), mine = least(all.filter(i => i.type === 'coalmine'), from), fac = mine && least(all.filter(i => i.type === 'factory'), i => far(i, mine));
  return [mine && [mine, at.length ? from(mine) : null], fac && [fac, far(fac, mine)]].filter(Boolean);
}
/** In the coal panel: how long it lasts, buying by hand, the ways to get more. */
export function coalHtml(w) {
  const m = w.coaling.lasts(), l = w.coaling.level(), ms = w.stores.months.slice(-3), burns = [...w.trains.list.values()].some(t => !w.orders.idle(t) && !t.hold);
  const state = w.stores.have.coal < 0.05 ? C.empty : Number.isFinite(m) ? C.lasts(m) : burns && ms.length ? C.plenty : C.idle;
  const lots = LOTS.map(n => { const ok = w.money.can(w.stores.quote('coal', n)); return `<button class="${ok ? 'go' : 'dear'}" data-buycoal="${n}" ${ok ? '' : 'disabled'}>${label(w, n)}</button>`; }).join('');
  const row = ([i, d]) => `<button class="row pict" data-place="${i.track[0]},${i.track[1]}" title="${C.show}">${ICONS[i.type === 'factory' ? 'bulk' : 'coal']}<span>${safe(i.name || T.find.works[i.type])}<br><small>${d === null ? T.find.works[i.type] : C.away(T.find.works[i.type], Math.round(d))}</small></span>${ICONS.goto}</button>`;
  const ways = w.stages.has('coal') ? mineAndFactory(w).map(row).join('') : '';
  return `<p class="lasts ${l > 1 || w.stores.have.coal < 0.05 ? 'low' : l ? 'soon' : ''}">${state}</p><div class="acts">${lots}</div>${ways ? `<p><small>${C.ways}</small></p>${ways}` : w.stages.has('coal') ? '' : `<p><small>${C.later} ${stageWaits('coal')}</small></p>`}`;
}

/** What a train without coal does, or null. */
export function coalState(w, tr) {
  if (tr.rescue?.coal) return crewIn(tr) ? C.crew(Math.ceil(crewIn(tr) / 10)) : C.fills;
  return tr.nocoal || tr.coal <= 0 ? (tr.coal > 0 || w.coaling.place(tr) ? C.waits : C.dry) : null;
}
/** The alert (stuck.js) of trains without coal; ids: their names, put together. */
export function coalAlert(w, a, ids) {
  const crew = a.ids.every(id => w.trains.list.get(id)?.rescue?.coal); return `${C.alert(ids, a.ids.length > 1)} ${crew ? C.alertCrew : C.alertBuy(w.stages.has('coal'))}`;
}
