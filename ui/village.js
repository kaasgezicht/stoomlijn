// The village panel (a tap on a village: how far it has grown, what it needs for more, its stations) and the
// words of the news (its list: ui/messages.js), shown in the trains panel (ui/trains.js). Rules: sim/villages.js, sim/news.js (PLAN §38).
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { goalText, stageText } from './upgrades.js';
import { CITY, villageLevel } from '../sim/villages.js';
import { catchment } from '../sim/rail/stationnames.js';
import { isYard } from '../sim/rail/yardplan.js';

const V = T.village, ROOFS = 3;                    // tiles a tall building hides behind it
const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** The village a tap on tile (x, y) means: one whose building stands there or in front of it, or whose land it is. */
export function villageAt(w, x, y) {
  const vs = w.map.sites?.villages || [];
  for (let k = ROOFS; k >= 0; k--) { const h = w.map.inside(x + k, y + k) && w.map.houseAt(x + k, y + k); if (h) return vs.find(v => `v${v.id}` === h.site) || null; }
  return vs.find(v => x >= v.x && y >= v.y && x < v.x + v.w && y < v.y + v.h) || null;
}

export function villageHtml(w, v) {
  const level = villageLevel(v), part = w.villages.progress(v), st = [...w.stations.list.values()].filter(s => !isYard(s.cls) && catchment(w, s).villages.includes(v));
  const next = level < CITY ? `<p><small>${V.next(V.levels[level + 1], Math.floor(part * 100))}</small><span class="bar"><i style="width:${Math.round(part * 100)}%;background:#7dbd5a"></i></span></p>` : `<p><small>${V.top}</small></p>`;
  return `<h3 class="sign">${safe(v.name)}</h3><p>${V.info(V.levels[level], Math.round(v.built))}</p>${next}<p><small>${st.length ? V.how : V.none}</small></p>${st.map(s => `<button class="row pict" data-station="${s.id}">${ICONS.station}<span>${safe(s.name)}</span></button>`).join('')}`;
}

export const newsText = (e, w) => (e.kind === 'goal' ? goalText(e.name, w) : e.kind === 'stage' ? stageText(e.name, e.level) : V.news[e.kind](e.name, V.levels[e.level]));
/** Tells each piece of news once: what is new since the last look, the newest of it. */
export class NewsWatch {
  constructor() { this.w = null; this.seen = 0; }
  news(w) {
    if (this.w !== w) { this.w = w; this.seen = w.news.count; return null; }
    if (w.news.count <= this.seen) return null;
    const fresh = w.news.list.filter(e => e.n > this.seen && e.kind !== 'stage'), e = fresh.filter(q => q.kind === 'goal').at(-1) || fresh.filter(q => q.kind === 'grew').at(-1) || fresh.at(-1); this.seen = w.news.count; if (!e) return null;      // a stage: ui/teller.js
    return { goal: e.kind === 'goal', text: newsText(e, w) + (fresh.length > 1 ? ' ' + V.more(fresh.length - 1) : ''), at: e.at };
  }
}
