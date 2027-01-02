// The list of trains (E3b, PLAN §31) in the trains panel: what needs attention first (trains that get
// nowhere, sim/rail/stuck.js, and layouts that can lock, sim/rail/lockrisk.js), then every train with
// what it is doing, its profit this year and its running costs, by number, profit or trouble, each with
// a button that shows it on the map. The messages, too, jump to the place.
import { T } from './strings.js';
import { MONEY, STOCK } from '../sim/data.js';
import { runningOf } from '../sim/money.js';
import { lockRisks } from '../sim/rail/lockrisk.js';
import { rescueCost } from '../sim/rail/rescue.js';
import { roundOf } from './orders.js';
import { ICONS } from './icons.js';
import { stockArt } from './portrait.js';
import { hasCrane } from '../sim/rail/repair.js';
import { coalAlert, buyHtml } from './coal.js';
import { depotName, lostText, storedState } from './storage.js';
import { fixesOf, fixHtml, unpaidText } from './fixes.js';

const L = T.trainList, R = T.rail, money = T.build.money;
export const SORTS = ['number', 'profit', 'trouble'];

const names = (w, ids) => { const all = ids.map(id => w.trains.get(id)?.name ?? '?'), more = all.length - 6; return L.names(all.slice(0, more > 0 ? 6 : all.length), Math.max(0, more)); };
const profitOf = (w, id) => { const b = w.money.trains.get(id); return b ? b.year.income - b.year.costs : 0; };

/** Why the train that holds up others stands still. */
function why(w, id) { const tr = w.trains.list.get(id); return tr?.hold ? L.why.hold : tr?.rescue ? L.why.failed : tr?.coal <= 0 ? L.why.coal : tr?.water <= 0 ? L.why.water : tr?.job.size ? L.why.repair : tr?.calling && tr.orders[tr.at]?.mode === 'full' ? L.why.full : tr && w.orders.idle(tr) && !tr.depotRun ? (hasCrane(tr) ? L.why.idle : L.why.nostops) : tr && w.trains.inDepot(tr) ? T.wrong.depot : tr?.v > 0 ? T.wrong.moving : L.why.other; }

/** Which train to send away, looked up again every few seconds of game time. */
const outs = new Map();
function wayOut(w, a) {
  const key = a.ids.join(), old = outs.get(key);
  if (!old || old.w !== w || Math.abs(w.tick - old.tick) > 50) { if (outs.size > 200) outs.clear(); outs.set(key, { w, tick: w.tick, id: w.stuck.wayOut(a) }); }
  return outs.get(key).id;
}
function cure(w, a) {
  const id = wayOut(w, a); return id ? L.out(w.trains.list.get(id)?.name) : L.noOut;
}

/** An alert (stuck.js) in words. */
export function alertText(w, a) {
  const behind = a.behind.length ? ' ' + L.behind(a.behind.length) : '';
  if (a.kind === 'unpaid') return unpaidText(w, a, why);
  if (a.kind === 'circle' || a.kind === 'shuttle') return `${(a.kind === 'circle' ? L.circle : T.wrong.shuttle)(names(w, a.ids))}${behind} ${cure(w, a)}`;
  const tr = w.trains.list.get(a.ids[0]);
  if (a.kind === 'coal') return coalAlert(w, a, names(w, a.ids)) + behind;
  if (a.kind === 'nostops') return L.noStops(tr?.name) + behind;
  if (a.kind === 'failed') return L.failed(tr?.name, money(w.money.cost(rescueCost(tr)))) + behind;
  if (a.kind === 'held') return L.held(tr?.name, names(w, a.behind), why(w, a.ids[0]));
  const o = tr?.orders[tr.at];
  return (tr?.depotRun ? lostText(w, tr) : tr?.job.size ? L.lostJob(tr.name) : L.lost(tr?.name, w.stations.list.get(o?.id)?.name ?? L.via)) + behind;
}
/** What helps with an alert: buttons (ui/fixes.js). */
export const fixes = (w, a) => fixesOf(w, a, ['circle', 'shuttle'].includes(a.kind) ? wayOut(w, a) : 0);
export const riskText = (w, r) => L.risk(names(w, r.trains), r.most);

/** The station nearest to a place of the map, by name ('' if none). */
function nearOf(w, p) { let best = '', far = Infinity; for (const s of w.stations.list.values()) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < far) { far = d; best = s.name; } } return best; }
/** Where trains back up for each other (backs.js): told the first time at a place, and when it keeps happening there. */
const backedText = (w, p) => T.wrong.backed(w.trains.get(p.id)?.name ?? '?', w.trains.get(p.other)?.name, nearOf(w, p)), backsText = (w, p) => T.wrong.backs(nearOf(w, p), w.stuck.backs.count(p));
const backsNews = w => { const b = w.stuck.backs, often = new Set(b.often), at = p => [p.x, p.y]; return b.places.map(p => (often.has(p) ? { key: `backs ${p.n}`, text: () => backsText(w, p), at: at(p) } : { key: `backed ${p.n}`, text: () => backedText(w, p), at: at(p) })); };

let last = { w: null, key: '', list: [] };
/** Where the routes as they are can lock (lockRisks), worked out again when the track, signals or routes change. */
export function risksOf(w) {
  const trains = [...w.trains.list.values()].filter(t => t.orders.length > 1), key = `${w.graph.version}|${w.stations.list.size}|${trains.map(t => `${t.id}:${t.orders.map(o => `${o.id},${o.via || ''},${o.mode === 'pass'}`)}`).join(';')}`;
  if (last.w !== w || last.key !== key) last = { w, key, list: lockRisks(w, new Map(trains.map(t => [t.id, roundOf(w, t)]))) };
  return last.list;
}
/** The warning in a train's Route ('' for none). */
export function riskHtml(w, tr) { const r = risksOf(w).find(r => r.trains.includes(tr.id)); return r ? `<p class="warn"><small>${riskText(w, r)} ${L.cure}</small> <button data-place="${r.at}">${L.show}</button></p>` : ''; }

export function listHtml(w, stateOf, sort) {
  const list = [...w.trains.list.values()], away = [...w.trains.stored.values()]; if (!list.length && !away.length) return `<h3>${R.trains}</h3><p>${R.none}</p>`;
  const alerts = w.stuck.list, bad = new Map(); alerts.forEach(a => { a.ids.forEach(id => bad.set(id, 2)); a.behind.forEach(id => bad.set(id, 1)); });
  if (sort === 'profit') list.sort((a, b) => profitOf(w, b.id) - profitOf(w, a.id) || a.id - b.id);
  if (sort === 'trouble') list.sort((a, b) => (bad.get(b.id) || 0) - (bad.get(a.id) || 0) || a.id - b.id);
  const place = (cls, text, at) => `<button class="row alert ${cls}" data-place="${at}" title="${L.showTip}"><i class="ico warn"></i><span>${text}</span></button>`;
  const rows = list.map(tr => {
    const p = profitOf(w, tr.id), run = runningOf(tr.loco, tr.wagons) * MONEY.paces[w.money.pace] * w.money.costs;
    return `<div class="train"><button class="row ${bad.get(tr.id) === 2 ? 'bad' : ''}" data-train="${tr.id}"><span class="scene pic">${stockArt(tr.loco)}</span><b>${R.train(tr.name)}</b><b class="sum ${p < 0 ? 'red' : 'green'}">${money(p)}</b><small>${stateOf(tr)} · ${R.kmh(w.trains.speedKmh(tr))}</small><small class="sum">${L.running(money(run))}</small></button><button class="goto" data-goto="${tr.id}" title="${L.goto(tr.name)}" aria-label="${L.goto(tr.name)}">${ICONS.goto}</button></div>`;
  }).join('');
  return `<h3>${R.trains} (${list.length + away.length})</h3>${alerts.map(a => `<div class="jam">${place('red', alertText(w, a), a.at)}${a.kind === 'coal' ? (w.stores.have.coal < 1 ? buyHtml(w) : '') : fixes(w, a).map(fixHtml).join('')}</div>`).join('')}${w.stuck.backs.often.map(p => place('warn', backsText(w, p), [p.x, p.y])).join('')}${risksOf(w).map(r => place('warn', `${riskText(w, r)} ${L.cure}`, r.at)).join('')}
    ${list.length > 1 ? `<div class="sorts"><small>${L.sort}</small>${SORTS.map(s => `<button data-sort="${s}" class="${s === sort ? 'on' : ''}">${L.sorts[s]}</button>`).join('')}</div>` : ''}${rows}${list.length ? `<p><small>${L.year}</small></p>` : ''}${away.length ? `<h4>${T.storage.section(away.length)}</h4>${away.map(tr => `<div class="train"><button class="row" data-storage="${tr.depot}"><span class="scene pic">${stockArt(tr.loco)}</span><b>${R.train(tr.name)}</b><small>${depotName(w, w.stations.depots.get(tr.depot))} · ${storedState(w, tr)}</small></button></div>`).join('')}` : ''}`;
}

/** Says each new trouble once: news(w) -> { text, at } or null, when there is something new. */
export class Watch {
  constructor() { this.w = null; this.said = new Map(); }
  news(w) {
    const fresh = this.w !== w; if (fresh) { this.w = w; this.said.clear(); }
    const now = [...w.stuck.list.map(a => ({ key: a.kind === 'coal' ? 'coal' : `${a.kind} ${[...a.ids].sort((x, y) => x - y)}`, text: () => alertText(w, a), at: a.at, fix: a.kind === 'coal' ? null : fixes(w, a)[0], buys: a.kind === 'coal' && w.stores.have.coal < 1 })), ...risksOf(w).map(r => ({ key: `risk ${r.trains} ${r.most}`, text: () => riskText(w, r), at: r.at })), ...backsNews(w)];
    const keys = new Set(now.map(n => n.key)), news = now.filter(n => !this.said.has(n.key));
    for (const [k, t] of this.said) if (!keys.has(k) && w.tick - t > 600 && !k.startsWith('backed')) this.said.delete(k);       // gone for a minute: it may be told again
    for (const n of now) this.said.set(n.key, w.tick);
    const b = !news.length && w.facing.hint && w.trains.list.get(w.facing.hint); w.facing.hint = news.length ? w.facing.hint : 0;
    if (b) return { text: R.backHint(b.name, w.facing.slower(b), STOCK.locos[b.loco].vmax), train: b.id };
    return news.length ? { text: news[0].text() + (news.length > 1 ? ' ' + L.more(news.length - 1) : ''), at: news[0].at, buys: news[0].buys, fix: news[0].fix } : null;
  }
}
