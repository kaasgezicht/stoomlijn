// The shop's own parts (PLAN §51): price tags, figures as bars, before and after, what is short, the till.
import { T } from './strings.js';
import { ICONS } from './icons.js';

const D = T.depot, money = T.build.money;

/** A price tag; red with a struck-out coin when there is too little of it. */
export const tag = (text, dear = false, icon = '') => `<span class="tag${dear ? ' dear' : ''}">${icon}${text}</span>`;
const GOOD = [['wood', 'logs'], ['iron', 'iron'], ['coal', 'coal']];
/** The tags of a price: money, and each good it takes. extra: spent already on the same train. */
export function tags(w, cost, bill = {}) {
  return tag(money(cost), !w.money.can(cost)) + GOOD.filter(([k]) => bill[k] > 0).map(([k, i]) => tag(T.build.tonnes(bill[k]), bill[k] > w.stores.have[k] + 1e-6, ICONS[i])).join('');
}
/** What is short for a price, as text ('' if nothing is). */
export function lackOf(w, cost, bill = {}) {
  const out = w.money.can(cost) ? [] : [money(Math.ceil(cost - Math.max(0, w.money.cash)))];
  for (const [k] of GOOD) if (bill[k] > w.stores.have[k] + 1e-6) out.push(`${T.build.tonnes(Math.ceil(bill[k] - w.stores.have[k]))} ${T.market.names[k].toLowerCase()}`);
  return out.length ? D.lack(out.join(', ')) : '';
}
/** A buy button that says "too dear" when something is short, with what is. */
export function buyButton(act, label, lack) { return `<button class="${lack ? 'dear' : 'go'}" data-act="${act}" ${lack ? 'disabled' : ''}>${label}</button>`; }
/** A button with an icon: something a train or a station can do. dear: there is too little for it. */
export const act = (name, icon, label, { cls = '', tip = '', off = false, dear = false } = {}) => `<button class="ico2 ${dear ? 'dear' : cls}" data-act="${name}"${tip ? ` title="${tip}"` : ''}${off || dear ? ' disabled' : ''}>${ICONS[icon]}<span>${label}</span></button>`;
export const lackHtml = lack => (lack ? `<small class="lack red">${lack}</small>` : '');

/** One figure as a bar: v of max. cls: 'good' or 'bad'. */
export const fig = (name, v, max, text, cls = '') => `<span class="fig ${cls}"><small>${name}</small><span class="bar"><i style="width:${Math.round(100 * v / max)}%"></i></span><small>${text}</small></span>`;
/** Before and after of one figure: 1 is as it is now. */
export const change = (name, after) => `<span class="ba"><small>${name}</small><span class="bar"><i style="width:100%"></i></span><span class="to">${ICONS.carRight}</span><span class="bar after"><i style="width:${Math.round(after * 100)}%"></i></span><b>−${Math.round((1 - after) * 100)}%</b></span>`;
