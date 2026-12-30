// A depot's panel (PLAN §48, §51): a picture of it, the trains standing in it and the Store button. The store is a shop with
// two counters: trains (engines and wagons as catalogue cards, the train on its track) and upgrades: the engine shed
// of this depot and the company's track office. Also the track office's conditions. Shared parts: ui/shopparts.js.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { STOCK, TRACK, UPKEEP } from '../sim/data.js';
import { placeBill } from '../sim/stores.js';
import { O } from '../sim/rail/trackoffice.js';
import { carsLen } from '../sim/rail/trains.js';
import { isYard } from '../sim/rail/yardplan.js';
import { consistHtml } from './consist.js';
import { shortHtml } from './orders.js';
import { suits } from '../sim/rail/allstops.js';
import { upgradeCards } from './upgrades.js';
import { turnHtml } from './turntable.js';
import { withInfo } from './stockinfo.js';
import { art, stockArt } from './portrait.js';
import { depotName } from './storage.js';
import { tag, tags, lackOf, lackHtml, buyButton, fig, change } from './shopparts.js';

const D = T.depot, R = T.rail, money = T.build.money;

const shedArt = (shed, cls) => art(shed ? 'engines' : 'shed', [{ name: shed ? 'depot.engines' : 'depot.shed', th: Math.PI / 2 }], { cls });
const officeArt = cls => art('office', [{ name: 'station.village.door', th: 0 }, { name: 'crew.trolley', th: 0, X: 18, Y: 2 }], { cls });

export function depotHtml(w, id, stateOf) {
  const d = w.stations.depots.get(id), tr = [...w.trains.list.values()].find(t => w.trains.inDepot(t)?.id === id);
  return `<h3>${depotName(w, d)}</h3><div class="scene lawn">${shedArt(d.shed)}</div><p>${d.shed ? D.shed : D.plain}</p>
    ${tr ? `<button class="card in" data-train="${tr.id}"><span class="scene strip">${[tr.loco, ...tr.wagons].map(k => stockArt(k)).join('')}</span><b>${R.train(tr.name)}</b><small>${stateOf(tr)}</small></button>` : `<p><small>${D.empty}</small></p>`}
    <div class="acts wrap"><button class="main" data-act="store" title="${D.storeTip}">${ICONS.market}${D.store}</button><button class="ico2" data-act="storage" title="${T.storage.tip}">${ICONS.depot}${T.storage.button(w.storage.at(id).length)}</button>${w.office.built ? `<button class="ico2" data-act="office">${ICONS.clock}${D.settings}</button>` : ''}</div>`;
}

const TRAINS = Object.values(STOCK.locos).filter(l => !l.works), best = k => Math.max(...TRAINS.map(l => l[k])), least = Math.min(...TRAINS.map(l => l.running));
/** The engines by what they can do, the weakest first; the repair engine, which pulls no train, last (PLAN §130.2). */
const SHELF = Object.keys(STOCK.locos).sort((a, b) => !!STOCK.locos[a].works - !!STOCK.locos[b].works || STOCK.locos[a].power - STOCK.locos[b].power);
/** What an engine is good at and what not, as bars beside the best of all: longer is better, also for what it costs to run. short: without the figures. */
function strengths(w, k, short = false) {
  const l = STOCK.locos[k], F = D.figs;
  return `<span class="figs${short ? ' short' : ''}">${[[F.speed, l.vmax / best('vmax'), D.kmh(l.vmax)], [F.pull, l.te / best('te'), D.kn(l.te)], [F.power, l.power / best('power'), D.kw(l.power)], [F.thrift, least / l.running, D.aDay(money(w.money.cost(l.running)))]].map(([n, v, t]) => fig(n, Math.min(1, v), 1, short ? '' : t, v >= 0.6 ? 'good' : v < 0.35 ? 'bad' : '')).join('')}</span>`;
}
function engineCard(w, k, on) {
  const l = STOCK.locos[k], own = w.roster.has(k), p = own ? w.money.cost(l.price) : w.roster.price(k);
  return withInfo('loco', k, `<button class="card engine${on ? ' on' : ''}${own ? '' : ' locked'}" data-loco="${k}" aria-pressed="${on}" title="${R.locoInfo[k]}"><span class="scene">${stockArt(k, own ? '' : 'shade')}${own ? '' : '<i class="ico lock"></i>'}</span><b>${R.locos[k]}</b>
    ${l.works ? '' : strengths(w, k, true)}${own ? '' : `<small>${D.plans}</small>`}${tag(money(p), !w.money.can(p))}</button>`);
}
/** The chosen engine on the turntable, what it is and what it can do, beside the best of each. */
function showroom(w, k) {
  const l = STOCK.locos[k];
  return `<div class="showroom">${turnHtml(k)}<div><h4>${R.locos[k]}</h4><p>${R.locoInfo[k]}</p>${strengths(w, k)}${fig(D.figs.range, l.bunker, best('bunker'), D.coal(l.bunker))}</div></div>`;
}
/** The first counter: an engine, its wagons, and the till. */
function trainsHtml(w, st) {
  st.ed.loco = st.loco;
  const shelf = `${showroom(w, st.loco)}<h4>${D.sorted}</h4><p><small>${D.bars}</small></p><div class="shelf engines">${SHELF.filter(k => w.stages.sells(k)).map(k => engineCard(w, k, k === st.loco)).join('')}</div>`;
  if (!w.roster.has(st.loco)) {                          // its plans first: what it is, and the till for those
    const p = w.roster.price(st.loco), lack = lackOf(w, p);
    return `${shelf}
      <div class="till"><button data-act="depot">${D.back}</button><span class="tags">${tag(`${D.plans} ${money(p)}`, !w.money.can(p))}${lackHtml(lack) || `<small class="lack">${D.plansFirst(money(w.money.cost(STOCK.locos[st.loco].price)))}</small>`}</span>${buyButton('buyPlans', D.buyPlans, lack)}</div>`;
  }
  const price = w.trains.price(st.loco, st.ed.wagons), bill = w.trains.bill(st.loco, st.ed.wagons), lack = lackOf(w, price, bill), len = carsLen(st.loco, st.ed.wagons);
  return `${shelf}
    ${STOCK.locos[st.loco].works ? `<h4>${D.newTrain}</h4><div class="scene strip"><span class="car engine" title="${R.locos[st.loco]}">${stockArt(st.loco)}</span></div><p class="alone"><small>${D.alone}</small></p>` : consistHtml(st.ed, w, w.money.cash - price, shortHtml(w, [...w.stations.list.values()].filter(s => !isYard(s.cls) && suits(st.ed.wagons, s) && s.len < len).map(s => s.id)), true)}
    <div class="till"><button data-act="depot">${D.back}</button><span class="tags">${tags(w, price, bill)}${lackHtml(lack) || `<small class="lack">${R.iron(bill.iron, Math.floor(w.stores.have.iron))}</small>`}</span>${buyButton('buy', R.buy, lack)}</div>`;
}

function upgradesHtml(w, id) {
  const d = w.stations.depots.get(id), S = UPKEEP.shed, f = w.money.costs, p = w.office.price(), o = w.office, cheap = Math.min(...Object.values(STOCK.locos).map(l => l.price));
  const sale = (act, name, cost, bill) => { const lack = lackOf(w, cost, bill); return `<div class="sale"><span class="tags">${tags(w, cost, bill)}${lackHtml(lack)}</span>${buyButton(act, `${R.buy} <span class="sr">${name}</span>`, lack)}</div>`; };
  const card = (cls, pic, title, sub, info, body) => `<section class="card upgrade ${cls}"><div class="scene lawn">${pic}</div><h4>${title}</h4><small class="for">${sub}</small><p>${info}</p>${body}</section>`, done = `<p class="done"><i class="ico good"></i> ${D.done}</p>`;
  return `<div class="shelf upgrades">${card(d.shed ? 'have' : '', d.shed ? shedArt(true) : `${shedArt(false)}<span class="to">${ICONS.carRight}</span>${shedArt(true)}`, D.engineShed, D.here, D.shedInfo(money(w.money.cost(cheap * S.cost)), Math.round((1 - S.chance) * 100), Math.round((1 - S.overhaul) * 100)),
    `<div class="changes">${change(D.breaks, S.chance)}${change(D.wears, S.wear)}${change(D.bill, S.overhaul)}${change(D.time, S.time)}</div>${d.shed ? done : sale('buyShed', D.engineShed, w.money.cost(S.price), placeBill(S.bill, f))}`)}
    ${o.locked && !o.built ? '' : card(o.built ? 'have' : '', officeArt(''), D.office, D.company, D.officeInfo, `<div class="changes words"><p><b>${D.now}</b> ${D.nowSend}</p><p><b>${D.then}</b> ${D.thenSend}</p></div>${
      o.built ? `${done}<div class="acts"><button class="ico2" data-act="office">${ICONS.clock}${D.settings}</button></div>`
        : sale('buyOffice', D.office, p.money, p.bill)}`)}
    ${upgradeCards(w, { card, sale })}</div>
    <div class="till"><button data-act="depot">${D.back}</button></div>`;
}
/** Another engine chosen: a repair engine takes no wagons; those put on before come back with the next one. */
export function chooseLoco(st, k) {
  if (STOCK.locos[k].works) { if (st.ed.wagons.length) st.kept = st.ed.wagons; st.ed.wagons = []; } else if (STOCK.locos[st.loco].works) st.ed.wagons = st.kept || [];
  st.ed.sel = -1; st.loco = k;
}
export function storeHtml(w, st) {
  return `<h3>${D.store}</h3><div class="awning"></div><div class="sorts tabs">${Object.keys(D.tabs).map(k => `<button data-tab="${k}" class="${k === st.tab ? 'on' : ''}">${D.tabs[k]}</button>`).join('')}</div>
    ${st.tab === 'upgrades' ? upgradesHtml(w, st.id) : trainsHtml(w, st)}`;
}
/** Change wagons (a train standing in a depot): the same editor and till. */
export function editHtml(w, st, tr) {
  const diff = w.trains.price(tr.loco, st.ed.wagons) - w.trains.price(tr.loco, tr.wagons), iron = w.trains.bill(tr.loco, st.ed.wagons).iron - w.trains.bill(tr.loco, tr.wagons).iron, lack = lackOf(w, diff, { iron });
  return `<h3>${R.train(tr.name)}: ${R.change}</h3><div class="awning"></div>${consistHtml(st.ed, w, w.money.cash - diff, shortHtml(w, w.orders.tooShort(tr, st.ed.wagons)))}
    <div class="till"><button data-act="editCancel">${R.cancel}</button><span class="tags">${diff > 0 ? tags(w, diff, { iron }) : diff < 0 ? tag(`−${money(-diff)}`) : ''}${lackHtml(lack)}</span>${buyButton('apply', R.apply, lack)}</div>`;
}

export function officeHtml(w) {
  const o = w.office, row = (what, list, name) => `<p><small>${D[what]}</small></p><div class="sorts">${list.map(v => `<button data-set="${what}:${v}" class="${o[what] === v ? 'on' : ''}" ${o.on ? '' : 'disabled'}>${name(v)}</button>`).join('')}</div>`;
  const out = w.trains.all().filter(t => t.sent && t.job.size).map(t => t.name);
  return `<h3>${D.settings}</h3><div class="scene lawn">${officeArt('')}</div><div class="acts"><button data-set="on:${o.on ? 0 : 1}" class="${o.on ? 'on' : ''}" aria-pressed="${o.on}">${o.on ? D.on : D.off}</button></div>
    ${row('stage', [1, 2, 3], v => D.stages(TRACK.kmh[v - 1]))}${row('least', O.least, String)}${row('keep', O.keep, D.tonnes)}
    <p class="live"><small>${D.waiting(o.waiting())} ${out.length ? D.out(out.join(', ')) : o.on && o.why ? D.why[o.why] : ''}</small></p><div class="acts"><button data-act="depot">${D.back}</button></div>`;
}

/** A click in these panels. True if it was theirs. */
export function storeClick(w, st, b, notice) {
  if (b.dataset.tab) { st.tab = b.dataset.tab; return true; }
  if (b.dataset.set) { const [k, v] = b.dataset.set.split(':'); w.office.set(k, Number(v)); return true; }
  const buy = (why, done) => { notice(why ? R.why[why] ?? T.build.why[why] : done); return !why; };
  if (b.dataset.act?.startsWith('upgrade:')) { const k = b.dataset.act.slice(8); buy(w.builder.upgrades(k), T.upgrades.bought[k]); return true; }
  switch (b.dataset.act) {
    case 'depot': case 'store': case 'office': case 'storage': st.mode = b.dataset.act; return true;
    case 'buyShed': buy(w.builder.shed(st.id), D.shedBuilt); return true;
    case 'buyPlans': buy(w.builder.plans(st.loco), D.plansBought(R.locos[st.loco])); return true;
    case 'buyOffice': if (buy(w.builder.office(), D.officeBuilt)) st.mode = 'office'; return true;
  }
  return false;
}
