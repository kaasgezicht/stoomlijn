// Wood, iron and coal (PLAN §117): the three amounts in the top bar, and the panel a tap on one opens (a page of the Money panel's
// frame, ui/money.js): what is in store, an i button, the price now with a way to the market, and two graphs over the months.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { STORES } from '../sim/data.js';
import { GOODS, LOW } from '../sim/stores.js';
import { START_YEAR, TICKS_PER_MONTH, dateOf } from '../sim/clock.js';
import { graph, BLUE, GREEN, RED } from './graphs.js';
import { info } from './parts.js';
import { stageWaits } from './upgrades.js';
import { coalHtml, coalLook } from './coal.js';

const G = T.good, M = T.market, B = T.build, icon = k => ICONS[k === 'wood' ? 'logs' : k];
export const isGood = k => GOODS.includes(k);

/** Whole tonnes, short from a thousand on: 390, 1.2K, 34K, 1.2M. Never more than there is. */
export function brief(t) {
  const a = Math.floor(Math.abs(t)), down = (v, d) => String(Math.floor(v * d) / d), s = a < 1e3 ? String(a) : a < 1e4 ? `${down(a / 1e3, 10)}K` : a < 1e6 ? `${down(a / 1e3, 1)}K` : a < 1e7 ? `${down(a / 1e6, 10)}M` : `${down(a / 1e6, 1)}M`;
  return t < 0 && a ? `−${s}` : s;
}
/** The three in the top bar; red: hardly any left, orange: coal for less than six months. */
const look = (w, k) => (k === 'coal' ? coalLook(w) : w.stores.have[k] < LOW ? 'low' : '');
export const barGoods = w => GOODS.map(k => `<span data-good="${k}" class="${look(w, k)}">${icon(k)}<b>${brief(w.stores.have[k])}</b></span>`).join('');

export const goodTabs = on => `<div class="tabs">${GOODS.map(k => `<button data-tab="${k}" class="${k === on ? 'on' : ''}">${M.names[k]}</button>`).join('')}</div>`;

/** The labels of months ([{ m }]) and the marks under a graph's axis: months, or years once there are 12. */
export function monthsAxis(ms) {
  const name = m => `${T.months[m % 12]} ${dateOf(m * TICKS_PER_MONTH).year}`, firsts = ms.map((e, i) => [i, e.m]).filter(([, m]) => m % 12 === 0), every = Math.ceil(firsts.length / 5);
  return { xs: ms.map(e => name(e.m)), marks: ms.length < 12 ? [[0, T.months[ms[0].m % 12]], ...(ms.length > 1 ? [[ms.length - 1, T.months[ms.at(-1).m % 12]]] : [])] : firsts.filter((_, k) => k % every === 0).map(([i, m]) => [i, START_YEAR + m / 12]) };
}

/** The page of good k: { html, points (graphs.js readouts) }. */
export function goodHtml(w, k) {
  const S = w.stores, ms = S.months, p = Math.round((S.level[k] - 1) * 100), key = l => `<p class="key">${l.map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</p>`;
  let html = `<div class="withinfo"><p class="big purse ${look(w, k)}">${icon(k)}<span>${M.have}</span><b>${M.tonnes(Math.floor(S.have[k]).toLocaleString('en'))}</b></p>${info('good', `<p>${G.what[k]}</p><p>${G.use[k]}</p><p>${G.get[k](G.share(STORES.yield[k]))}</p>`)}</div>${k === 'coal' ? coalHtml(w) : ''}
    <p><span>${G.price}</span> <b>${B.money(Math.round(S.price(k)))}</b> <small>${M.trend(p)}. ${G.sells(B.money(Math.round(S.price(k, true))))}</small></p><div class="acts"><button data-act="market">${ICONS.market} ${G.toMarket}</button></div>${k !== 'coal' && S.low(k) ? `<p class="low"><small>${w.stages.has(k) ? G.get[k](G.share(STORES.yield[k])) : `${G.onlyMarket} ${stageWaits(k)}`}</small></p>` : ''}`, points = {};
  if (!ms.length) return { html: `${html}<p>${G.noGraph}</p>`, points };
  const { xs, marks } = monthsAxis(ms), o = { xs, marks, unit: brief, say: v => M.tonnes(Math.round(v).toLocaleString('en')) };
  const a = graph('store', { ...o, label: G.store, series: [{ name: M.have, colour: GREEN, values: ms.map(e => e.have[k]) }] });
  const b = graph('flow', { ...o, label: G.flow, series: [{ name: G.in, short: G.in, colour: BLUE, values: ms.map(e => e.in[k] + e.bought[k]) }, { name: G.out, short: G.out, colour: RED, values: ms.map(e => e.out[k] + e.sold[k]) }] });
  html += `<h4>${G.store}</h4>${a.html}<h4>${G.flow}</h4>${key([[BLUE, G.in], [RED, G.out]])}${b.html}`;
  points = { store: a.points, flow: b.points }; return { html, points };
}
