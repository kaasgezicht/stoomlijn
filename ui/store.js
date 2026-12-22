// A depot's panel (PLAN §48): what it is, the trains standing in it and the Store button. The store has two tabs: trains
// (the engine picker and wagon editor, from ui/trains.js) and upgrades: the engine shed of this depot and the
// company's track office. Also the track office's conditions.
import { T } from './strings.js';
import { STOCK, TRACK, UPKEEP } from '../sim/data.js';
import { placeBill } from '../sim/stores.js';
import { O } from '../sim/rail/trackoffice.js';
import { goodsList } from './market.js';

const D = T.depot, R = T.rail, money = T.build.money;

export function depotHtml(w, id, stateOf) {
  const d = w.stations.depots.get(id), tr = [...w.trains.list.values()].find(t => w.trains.inDepot(t)?.id === id);
  return `<h3>${D.title}</h3><p>${d.shed ? D.shed : D.plain}</p>
    ${tr ? `<button class="row" data-train="${tr.id}"><b>${R.train(tr.name)}</b><br><small>${stateOf(tr)}</small></button>` : `<p><small>${D.empty}</small></p>`}
    <div class="acts wrap"><button class="go" data-act="store" title="${D.storeTip}">${D.store}</button>${w.office.built ? `<button data-act="office">${D.settings}</button>` : ''}</div>`;
}

/** What it takes, each part red when there is too little of it. */
function takes(w, cost, bill) {
  const short = w.stores.short(bill); return `<p><small class="${short ? 'red' : ''}">${D.needs} ${goodsList(bill)}</small></p><div class="acts"><span class="${w.money.can(cost) ? '' : 'red'}">${R.price} ${money(cost)}</span>`;
}
function upgradesHtml(w, id) {
  const d = w.stations.depots.get(id), S = UPKEEP.shed, f = w.money.costs, cheap = Math.min(...Object.values(STOCK.locos).map(l => l.price)), pc = v => Math.round((1 - v) * 100), p = w.office.price();
  const card = (title, sub, info, body) => `<div class="upgrade"><b>${title}</b> <small>${sub}</small><p><small>${info}</small></p>${body}</div>`, done = `<p class="green">✓ ${D.done}</p>`;
  return card(D.engineShed, D.here, D.shedInfo(money(w.money.cost(cheap * S.cost)), pc(S.chance), pc(S.overhaul)), d.shed ? done : `${takes(w, w.money.cost(S.price), placeBill(S.bill, f))}<button class="go" data-act="buyShed">${D.engineShed}: ${R.buy}</button></div>`)
    + card(D.office, D.company, D.officeInfo, w.office.built ? `${done}<div class="acts"><button data-act="office">${D.settings}</button></div>` : w.office.locked ? `<span class="bar"><i style="width:${Math.round(100 * w.office.mended / O.unlock)}%;background:#d9a648"></i></span><p><small>${D.officeLocked(w.office.mended, O.unlock)}</small></p>` : `${takes(w, p.money, p.bill)}<button class="go" data-act="buyOffice">${D.office}: ${R.buy}</button></div>`);
}
/** The store; trains: the first tab's contents. */
export function storeHtml(w, st, trains) {
  return `<h3>${D.store}</h3><div class="sorts tabs">${Object.keys(D.tabs).map(k => `<button data-tab="${k}" class="${k === st.tab ? 'on' : ''}">${D.tabs[k]}</button>`).join('')}</div>
    ${st.tab === 'upgrades' ? upgradesHtml(w, st.id) : trains}<div class="acts"><button data-act="depot">${D.back}</button></div>`;
}

export function officeHtml(w) {
  const o = w.office, row = (what, list, name) => `<p><small>${D[what]}</small></p><div class="sorts">${list.map(v => `<button data-set="${what}:${v}" class="${o[what] === v ? 'on' : ''}" ${o.on ? '' : 'disabled'}>${name(v)}</button>`).join('')}</div>`;
  const out = [...w.trains.list.values()].filter(t => t.sent && t.job.size).map(t => t.name);
  return `<h3>${D.settings}</h3><div class="acts"><button data-set="on:${o.on ? 0 : 1}" class="${o.on ? 'on' : ''}">${o.on ? D.on : D.off}</button></div>
    ${row('stage', [1, 2, 3], v => D.stages(TRACK.kmh[v - 1]))}${row('least', O.least, String)}${row('keep', O.keep, D.tonnes)}
    <p class="live"><small>${D.waiting(o.waiting())} ${out.length ? D.out(out.join(', ')) : o.on && o.why ? D.why[o.why] : ''}</small></p><div class="acts"><button data-act="depot">${D.back}</button></div>`;
}

/** A click in these panels. True if it was theirs. */
export function storeClick(w, st, b, notice) {
  if (b.dataset.tab) { st.tab = b.dataset.tab; return true; }
  if (b.dataset.set) { const [k, v] = b.dataset.set.split(':'); w.office.set(k, Number(v)); return true; }
  const buy = (why, done) => { notice(why ? R.why[why] ?? T.build.why[why] : done); return !why; };
  switch (b.dataset.act) {
    case 'depot': case 'store': case 'office': st.mode = b.dataset.act; return true;
    case 'buyShed': buy(w.builder.shed(st.id), D.shedBuilt); return true;
    case 'buyOffice': if (buy(w.builder.office(), D.officeBuilt)) st.mode = 'office'; return true;
  }
  return false;
}
