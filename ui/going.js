// Where people are going (G2b, PLAN §39), for the station and train panels (ui/trains.js): the villages
// with how many want to go there, where they change trains, and places no train takes them to.
import { T } from './strings.js';

const G = T.going, MOST = 4;
const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const nameOf = (w, v) => safe(w.map.sites.villages.find(q => q.id === v)?.name ?? '?');

/** list: [[village id or null (anywhere), how many]], most first; from: the station they wait at, or 0. '' when nobody has a place in mind. */
function going(w, list, from = 0) {
  if (!list.some(e => e[0] !== null)) return '';
  const row = ([v, n]) => {
    const at = v !== null && from && w.stations.list.get(w.passengers.journeys.changeAt(from, v));
    return `<span>${v === null ? G.anywhere : nameOf(w, v)}${at ? ` <small>${G.change(safe(at.name))}</small>` : ''}</span><b>${n}</b>`;
  };
  const rest = list.slice(MOST).reduce((s, e) => s + e[1], 0);
  return `<div class="going"><small>${G.title}</small>${list.slice(0, MOST).map(row).join('')}${rest ? `<span>${G.others}</span><b>${rest}</b>` : ''}</div>`;
}
export const trainGoing = (w, tr) => going(w, w.passengers.goingIn(tr.id));
export function stationGoing(w, s) {
  const not = w.passengers.journeys.now().wants.get(s.id)?.not || [];
  return going(w, w.passengers.goingFrom(s.id, true), s.id) + (not.length ? `<p><small>${G.none(not.slice(0, 2).map(v => nameOf(w, v)), not.length - 2)}</small></p>` : '');
}
