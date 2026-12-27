// The panel of a works (PLAN §118.3): a tap on a sawmill, workshop, mine or factory. What it makes and takes, when a station can be built at it, the
// stations it has, and the nearest works it goes with.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { waitsText } from './upgrades.js';
import { nearest } from './find.js';

const W = T.works, PAIR = { sawmill: ['workshop'], workshop: ['sawmill'], ironmine: ['factory'], coalmine: ['factory'], factory: ['ironmine', 'coalmine'] }, PICT = { sawmill: 'logs', workshop: 'wood', coalmine: 'coal', ironmine: 'iron', factory: 'bulk' };
const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** The works whose yard holds tile (x, y), or null. */
export const worksAt = (w, x, y) => (w.map.sites?.industries || []).find(i => x >= i.x && y >= i.y && x < i.x + i.w && y < i.y + i.h) || null;

export function worksHtml(w, i) {
  const all = w.map.sites.industries, kind = T.find.works[i.type], near = nearest(w, i.x, i.y)?.v.name, waits = waitsText(w, i.type), at = [...w.stations.list.values()].filter(s => s.ind === i.id);
  const row = o => `<button class="row pict" data-place="${o.track[0]},${o.track[1]}">${ICONS[PICT[o.type]]}<span>${safe(o.name || T.find.works[o.type])}<br><small>${W.away(Math.round(Math.hypot(o.x - i.x, o.y - i.y)))}</small></span></button>`;
  const pair = PAIR[i.type].filter(t => t !== 'coalmine' || w.stages.has('coal')).map(t => all.filter(o => o.type === t).sort((a, b) => Math.hypot(a.x - i.x, a.y - i.y) - Math.hypot(b.x - i.x, b.y - i.y))[0]).filter(Boolean);
  return `<h3 class="sign">${safe(i.name || kind)}</h3><p>${near ? T.find.worksNear(kind, safe(near)) : kind}. ${W.does[i.type]}</p>${waits ? `<p class="live"><i class="ico clock"></i> ${waits}</p>` : at.length ? '' : `<p><small>${W.build[i.type === 'sawmill' || i.type === 'workshop' ? 'wood' : 'bulk'](T.build.bulkTool[w.stages.bulk() || 'both'])}</small></p>`}
    ${at.map(s => `<button class="row pict" data-station="${s.id}">${ICONS.station}<span>${safe(s.name)}</span></button>`).join('')}${pair.length ? `<p><small>${W.pair[i.type]}</small></p>${pair.map(row).join('')}` : `<p><small>${W.alone}</small></p>`}`;
}
