// Find (M1, PLAN §97), a tab of the panel top right: every train, station, village, industry and place of the player's own,
// by name or kind, and a tap goes there. While the map view is open the finds are ringed and named on it. "Save this
// place" keeps the middle of the view under a name (sim/bookmarks.js). The panel's text is redrawn all the time, a field
// being typed in must not be: html() never changes, fill() writes the rows under the field.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { placesOf } from '../render/places.js';
import { toScreen, landAt, pick } from '../render/ghost.js';
import { pxRing, pxPlate, RIM, GOLD } from '../render/marks.js';
import { villageLevel } from '../sim/villages.js';
import { PLACES_MOST, PLACE_NAME } from '../sim/bookmarks.js';
import { stationMid } from './orders.js';

const F = T.find, SHOWN = 50, NAMED = 12, safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const GROUPS = ['all', 'trains', 'stations', 'villages', 'works', 'own'];
const PICT = { sawmill: 'logs', workshop: 'wood', coalmine: 'coal', ironmine: 'iron', factory: 'bulk' };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The village nearest to tile (x, y), or null. */
export const nearest = (w, x, y) => (w.map.sites?.villages || []).reduce((b, v) => { const d = Math.hypot((v.cx ?? v.x) - x, (v.cy ?? v.y) - y); return !b || d < b.d ? { v, d } : b; }, null);

/** Everything with a name: [{ group, icon, name, sub, x, y, i (own places: their number) }]. */
export function listAll(w, group = 'all') {
  const out = [], on = g => group === 'all' || group === g, by = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true });
  const add = (g, list) => { if (on(g)) out.push(...list().map(q => ({ group: g, ...q }))); };
  add('own', () => w.bookmarks.list.map((b, i) => ({ icon: 'flag', name: b.name, sub: F.kinds.own, x: b.x, y: b.y, i })));
  add('trains', () => w.trains.all().map(t => ({ icon: 'trains', name: T.rail.train(t.name), sub: T.rail.locos[t.loco] + (w.trains.stored.has(t.id) ? ` · ${T.storage.state}` : ''), x: t.path.at(-1).x, y: t.path.at(-1).y })));
  add('stations', () => [...w.stations.list.values()].map(s => { const [X, Y] = stationMid(w, s); return { icon: 'station', name: s.name, sub: T.build.classes[s.cls], x: Math.floor(X / 16), y: Math.floor(Y / 16) }; }).sort(by));
  add('villages', () => (w.map.sites.villages || []).map(v => ({ icon: 'house', name: v.name, sub: T.village.levels[villageLevel(v)], x: Math.floor(v.cx ?? v.x), y: Math.floor(v.cy ?? v.y) })).sort(by));
  add('works', () => placesOf(w.map).filter(p => p.type !== 'village').map(p => ({ icon: PICT[p.type], name: p.i.name || F.works[p.type], sub: nearest(w, p.x, p.y) ? F.worksNear(F.works[p.type], nearest(w, p.x, p.y).v.name) : F.works[p.type], x: Math.floor(p.x), y: Math.floor(p.y) })).sort(by));
  return out;
}
/** Those that match what was typed: every word somewhere in the name or kind; names that begin with it first. */
export function search(w, text, group = 'all') {
  const q = plain(text).trim(), words = q.split(/\s+/).filter(Boolean), list = listAll(w, group); if (!words.length) return list;
  const rank = h => { const n = plain(h.name); return n.startsWith(q) ? 0 : words.every(k => n.includes(k)) ? 1 : 2; };
  return list.filter(h => { const s = plain(`${h.name} ${h.sub}`); return words.every(k => s.includes(k)); }).map((h, i) => [rank(h), i, h]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(e => e[2]);
}

export function createFinder({ getWorld, getCam, place, notice }) {
  let text = '', group = 'all', hits = [], shown = '', naming = null, all = false;      // naming: the tile whose name is being typed
  const html = () => `<div class="find"><label class="look">${ICONS.search}<input type="search" data-find placeholder="${F.type}" aria-label="${F.type}" autocomplete="off" spellcheck="false"></label>
    <div class="sorts groups">${GROUPS.map(g => `<button data-group="${g}">${F.groups[g]}</button>`).join('')}</div><div class="keep"></div><div class="hits"></div></div>`;
  function middle() {
    const w = getWorld(), c = getCam(); if (!c) return null; const h = !c.isMap && pick(w.map, c, c.W / 2, c.H / 2); if (h) return [h.x, h.y];
    const [wx, wy] = c.toWorld(c.W / 2, c.H / 2), x = Math.floor((wx + 2 * wy) / 32), y = Math.floor((2 * wy - wx) / 32); return w.map.inside(x, y) ? [x, y] : null;
  }
  const nameFor = (w, [x, y]) => { const n = nearest(w, x, y), base = n && n.d < 40 ? F.near(n.v.name) : F.place, taken = new Set(w.bookmarks.list.map(b => b.name)); let s = base, k = 2; while (taken.has(s)) s = `${base} ${k++}`; return s.slice(0, PLACE_NAME); };
  function keep(el) {
    const w = getWorld(), full = w.bookmarks.list.length >= PLACES_MOST;
    el.innerHTML = naming ? `<form class="rename"><input name="n" maxlength="${PLACE_NAME}" value="${safe(nameFor(w, naming))}" aria-label="${F.nameIt}"><button class="go">${T.rail.ok}</button></form>` : `<button class="ico2" data-act2="keep" ${full ? 'disabled' : ''}>${ICONS.flag}${full ? F.full(PLACES_MOST) : F.keep}</button>`;
    if (naming) el.querySelector('input').select();
  }
  /** A phone's map: what was found comes to the middle of the part that the panel leaves free. */
  function bring(panel) {
    const w = getWorld(), c = getCam(); if (!c?.isMap || innerWidth > 640 || !hits.length || !(text.trim() || group !== 'all')) return;
    const at = hits.map(h => [(h.x - h.y) * 16, (h.x + h.y) * 8 - landAt(w.map, h.x * 16, h.y * 16)]), mid = i => { const v = at.map(p => p[i]); return (Math.min(...v) + Math.max(...v)) / 2; };
    const r = document.getElementById('game').getBoundingClientRect(), low = document.getElementById('build').getBoundingClientRect().top;
    c.x = mid(0); c.y = mid(1) + (r.top + r.height / 2 - (panel.getBoundingClientRect().bottom + low) / 2) * c.H / r.height / c.vis; c.clamp(); c.moved = true;
  }
  const go = h => { document.activeElement?.blur?.(); place([h.x, h.y]); };

  /** Write the rows; the first time after opening, the field and its buttons too. */
  function fill(panel) {
    const el = panel.querySelector('.find'), w = getWorld(); if (!el || !w) return;
    if (!el.dataset.on) {
      el.dataset.on = 1; shown = ''; naming = null; all = false; const input = el.querySelector('[data-find]'); input.value = text; keep(el.querySelector('.keep'));
      input.addEventListener('input', () => { text = input.value; all = false; fill(panel); bring(panel); });
      input.addEventListener('keydown', e => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); go(hits[0]); } });
      el.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const n = e.target.elements.n.value, ok = getWorld().bookmarks.add(n, ...naming); naming = null; keep(el.querySelector('.keep')); notice(ok ? F.kept(n.trim()) : F.notKept); fill(panel); });
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.group) { group = b.dataset.group; all = false; fill(panel); return bring(panel); }
        else if (b.dataset.act2 === 'keep') { naming = middle(); if (!naming) return notice(F.offMap); return keep(el.querySelector('.keep')); }
        else if (b.dataset.act2 === 'all') all = true;
        else if (b.dataset.hit) return go(hits[b.dataset.hit]);
        else if (b.dataset.drop) { const was = getWorld().bookmarks.list[b.dataset.drop]; getWorld().bookmarks.remove(Number(b.dataset.drop)); notice(F.dropped(was.name)); keep(el.querySelector('.keep')); }
        else return;
        fill(panel);
      });
    }
    hits = search(w, text, group); for (const b of el.querySelectorAll('[data-group]')) b.classList.toggle('on', b.dataset.group === group);
    const some = all ? hits : hits.slice(0, SHOWN), row = (h, i) => `<div class="train"><button class="row pict" data-hit="${i}" title="${T.trainList.showTip}">${ICONS[h.icon]}<span>${safe(h.name)}<br><small>${safe(h.sub)}</small></span></button>${h.group === 'own' ? `<button class="goto" data-drop="${h.i}" title="${F.drop}" aria-label="${F.drop}">${ICONS.bin}</button>` : ''}</div>`;
    const t = some.map(row).join('') + (hits.length > some.length ? `<button class="ico2" data-act2="all">${F.more(hits.length - some.length)}</button>` : '') || `<p>${text.trim() ? F.none(safe(text.trim())) : F.empty[group] || F.empty.all}</p>`;
    if (t !== shown) { shown = t; el.querySelector('.hits').innerHTML = t; }
  }
  /** On the map view: a ring round every find, and the names while there are few. */
  function draw(ctx) {
    const w = getWorld(), c = getCam(); if (!w || !c?.isMap || !(text.trim() || group !== 'all')) return;
    const at = hits.map(h => ({ h, p: toScreen(c, (h.x + 0.5) * 16, (h.y + 0.5) * 16, landAt(w.map, (h.x + 0.5) * 16, (h.y + 0.5) * 16)) })), taken = [];
    ctx.save();
    for (const { p } of at) { pxRing(ctx, ...p, 14, 14, 6, RIM); pxRing(ctx, ...p, 14, 14, 2, GOLD); }
    if (at.length <= NAMED) for (const { h, p: [x, y] } of at) { ctx.font = "18.7px 'Jersey 10', system-ui, sans-serif"; const w = ctx.measureText(h.name).width / 2 + 10, y1 = [y - 30, y + 30].find(v => !taken.some(([a, b, q]) => Math.abs(a - x) < w + q && Math.abs(b - v) < 26)); if (y1 === undefined) continue; taken.push([x, y1, w]); pxPlate(ctx, h.name, x, y1); }
    ctx.restore();
  }
  return { html, fill, draw, /** Is it looking for something, so that finds are named on the map? */ get busy() { return !!text.trim() || group !== 'all'; }, get hits() { return hits; } };
}
