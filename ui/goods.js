// Parts of the trains panel for goods, coal, iron and wear (PLAN §23, §25; ui/trains.js puts them
// in): a yard station's text, a train's load, coal and condition, a depot's coal stage and the iron.
import { T } from './strings.js';
import { STOCK, UPKEEP, CARGO } from '../sim/data.js';
import { MINES } from '../sim/rail/industries.js';
import { bunkerOf, ironOf, overhaulCost } from '../sim/rail/upkeep.js';

const R = T.rail, money = T.build.money, WAITS = 5;      // steps before the panel says what it waits for
const r1 = v => Math.round(v * 10) / 10;

/** The text of a wood or coal and iron station. */
export function yardHtml(w, s) {
  const i = w.industries.get(s.ind), C = CARGO[i.type], cap = Math.round(w.industries.cap(i)), kind = MINES[i.type];
  const wood = s.cls === 'wood', k = (wood ? w.gantry.cranes : w.bulk.machines).get(s.id), t = k?.train && w.trains.list.get(k.train), lines = [];
  let info, yard, waits;
  if (wood) {
    const saw = i.type === 'sawmill';
    info = R.woodInfo(s.len, R.industry[i.type], saw); yard = R.yard(Math.round(i.stock), cap);
    lines.push((saw ? R.makes : R.uses)(Math.round((saw ? C.make : C.use) * i.level), i.level)); waits = saw ? R.noLogs : R.yardFull;
  } else {
    const type = kind ? 'mine' : 'factory', idle = w.industries.idleWhy(i);
    info = R.bulkInfo[type](s.len, R.industry[i.type]);
    yard = kind ? R.bunker[kind](Math.round(i.stock), cap) : R.works(Math.round(i.stock), Math.round(i.ore), cap);
    lines.push((kind ? R.winds : R.smelts)(r1(w.industries.rate(i)), i.level)); waits = kind ? R.bunkerEmpty : R.worksFull;
    if (idle) lines.push(R.idle[idle]);
    if (!kind) lines.push(R.ironStock(Math.floor(w.upkeep.iron)));
  }
  if (t) lines.push(k.wait > WAITS ? waits : wood ? R.craneBusy(R.train(t.name)) : R.machineBusy[kind ? 'mine' : 'factory'](R.train(t.name)));
  return `<p>${info}</p><p class="live">${yard}<br><small>${lines.join('<br>')}</small></p>`;
}

/** What a train's goods wagons hold, a line per kind of wagon ('' without them). */
export function goodsHtml(w, tr) {
  const cap = c => tr.wagons.reduce((a, k) => a + (STOCK.wagons[k].cargo === c ? STOCK.wagons[k].capacity : 0), 0), out = [];
  if (cap('wood')) out.push(R.wood(w.gantry.onBoard(tr, 'wood'), cap('wood')));
  if (cap('bulk')) {
    const n = { coal: 0, ore: 0 }; for (const l of w.gantry.loads.get(tr.id) || []) if (l.k in n) n[l.k] += l.t;
    const has = Object.keys(n).filter(k => n[k] > 0.05);
    out.push(...(has.length ? has : ['']).map(k => R.goods[k](Math.round(n[k] || 0), cap('bulk'))));
  }
  return out.map(l => l + '<br>').join('');
}

/** Coal and condition of a train's engine. */
export const conditionHtml = tr => `<span class="${tr.coal < bunkerOf(tr) * 0.15 ? 'red' : ''}">${R.coalLeft(tr.coal, bunkerOf(tr))}</span> · <span class="${tr.wear > UPKEEP.wear.from ? 'red' : ''}">${R.condition(Math.round(100 * (1 - Math.min(1, tr.wear))))}</span>`;

/** Its Overhaul button (in a depot) and the switch for doing it by itself. */
export function overhaulHtml(w, tr) {
  const c = overhaulCost(tr);
  return `${w.trains.inDepot(tr) && tr.wear > 0.05 && tr.work !== 'overhaul' ? `<button data-act="overhaul" title="${R.overhaulTip(money(c.money), c.iron)}">${R.overhaul} ${money(c.money)}</button>` : ''}<button data-act="auto" class="${tr.auto ? 'on' : ''}" title="${R.autoTip}">${R.auto}</button>`;
}

/** What an ailing, coaling or loading train is doing, or null. */
export function ailState(w, tr) {
  const S = R.state;
  if (tr.work) return S[tr.work];
  if (tr.load) { const s = w.stations.list.get(tr.load), i = s && w.industries.get(s.ind); return i ? S[i.type === 'workshop' || i.type === 'factory' ? 'unloading' : 'loading'](s.name) : null; }
  if (tr.broke > 0) return S.broke(Math.ceil(tr.broke / 10));
  return tr.coal <= 0 ? S.noCoal : tr.limp > 0 ? S.limp : null;
}

/** Iron a purchase takes, red when there is not enough, with the button to buy more. */
export function ironHtml(w, loco, wagons) {
  const need = ironOf(loco, wagons), have = Math.floor(w.upkeep.iron);
  return `<p><small class="${need > w.upkeep.iron ? 'red' : ''}">${R.iron(need, have)}</small></p>`;
}
export const buyIronHtml = w => { const { lot, price } = UPKEEP.iron; return `<button data-act="iron" ${w.money.can(lot * price) ? '' : 'disabled'}>${R.buyIron(lot, money(lot * price))}</button>`; };
export const stageHtml = (w, id) => `<p title="${R.stageTip}"><small>${R.stage(Math.round(w.upkeep.stage(id)), UPKEEP.coal.stage)}</small></p>`;
