// The i button on every card in the store (PLAN §116): what an engine or wagon is for, what it is good and less good at, and its
// limits, with the figures from data/stock.json. The words: ui/strings-stock.js.
import { T } from './strings.js';
import { STOCK, MONEY } from '../sim/data.js';
import { slopeLoad } from '../sim/rail/trains.js';
import { info } from './parts.js';

const S = T.stockInfo, len = parts => parts.reduce((s, p) => s + p.len, 0).toFixed(1);
const line = (name, text) => `<p><b>${name}:</b> ${text}</p>`;

export function engineInfo(k) {
  const l = STOCK.locos[k], t = S.locos[k], back = l.tenderFirst && l.tenderFirst < l.vmax;
  return `<p>${t.use}</p>${line(S.good, t.good)}${line(S.bad, t.bad)}${line(S.speed, back ? S.slower(l.vmax, l.tenderFirst) : S.both(l.vmax))}${l.works ? '' : line(S.hills, S.slope(Math.floor(slopeLoad(k) / 10) * 10))}${
    line(S.coal, S.bunker(l.bunker, l.water) + (l.thrift ? S.thrift(Math.round((1 - l.thrift) * 100)) : ''))}${t.real ? line(S.real, t.real) : ''}`;
}
export function wagonInfo(k) {
  const g = STOCK.wagons[k], t = S.wagons[k], good = typeof t.good === 'function' ? t.good(MONEY.passengers.firstClass) : t.good, at = S.where[g.cargo];
  return `<p>${t.use}</p>${g.seats ? line(S.carries, S.seats(g.seats)) : g.cargo ? line(S.carries, S.tonnes(g.capacity, S.cargo[g.cargo])) + line(S.load, at[0]) + line(S.unload, at[1]) : ''}${line(S.good, good)}${line(S.bad, t.bad)}${
    line(S.size, S.weight(len(g.parts), g.mass, g.capacity ? g.mass + g.capacity : 0))}`;
}
/** A card with its i button; the open text lies under it, over the whole width of the shelf. */
export const withInfo = (kind, k, card) => `<div class="item">${card}${info(`stock.${k}`, kind === 'loco' ? engineInfo(k) : wagonInfo(k))}</div>`;
