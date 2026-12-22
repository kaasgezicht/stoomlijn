// Parts of the trains panel for goods, coal, iron and wear (PLAN §23, §25, §26; ui/trains.js puts
// them in): a yard station's text, a train's load, coal and condition, and the iron a train takes.
import { T } from './strings.js';
import { STOCK, UPKEEP, CARGO } from '../sim/data.js';
import { MINES } from '../sim/rail/industries.js';
import { crewIn } from '../sim/rail/rescue.js';
import { bunkerOf, tankOf } from '../sim/rail/upkeep.js';

const R = T.rail, money = T.build.money, WAITS = 5;      // steps before the panel says what it waits for
const r1 = v => Math.round(v * 10) / 10;

/** Room (t) in a train's wagons for wood or bulk. */
const capOf = (tr, c) => tr.wagons.reduce((a, k) => a + (STOCK.wagons[k].cargo === c ? STOCK.wagons[k].capacity : 0), 0);

/** The text of a wood or coal and iron station. */
export function yardHtml(w, s) {
  const i = w.industries.get(s.ind), C = CARGO[i.type], cap = Math.round(w.industries.cap(i)), kind = MINES[i.type];
  const wood = s.cls === 'wood', k = (wood ? w.gantry.cranes : w.bulk.machines).get(s.id), t = k?.train && w.trains.list.get(k.train), lines = [];
  let info, yard, waits;
  if (wood) {
    const saw = i.type === 'sawmill';
    info = R.woodInfo(s.len, R.industry[i.type], saw); yard = R.yard(Math.round(i.stock), cap);
    lines.push((saw ? R.makes : R.uses)(r1(saw ? w.industries.rate(i) : C.use * i.level), i.level));
    if (saw) { const q = w.industries.woods(i); lines.push(R.woods(q.trees, CARGO.woods.reach, q.f)); } waits = saw ? R.noLogs : R.yardFull;
    if (saw && i.stock >= w.industries.cap(i) - 0.01) lines.push(R.sawsStop);
    if (!saw && !w.industries.busy(i)) lines.push(R.pitStops);
  } else {
    const type = kind ? 'mine' : 'factory', idle = w.industries.idleWhy(i);
    info = R.bulkInfo[type](s.len, R.industry[i.type]);
    yard = kind ? R.bunker[kind](Math.round(i.stock), cap) : R.works(Math.round(i.stock), Math.round(i.iron), cap);
    lines.push((kind ? R.winds : R.smelts)(r1(w.industries.rate(i)), i.level)); waits = kind ? R.bunkerEmpty : R.worksFull;
    if (idle) lines.push(R.idle[idle]);
    if (!kind && !idle) { const p = Math.round((C.both - 1) * 100), only = i.stock < 0.01 ? 'coal' : i.iron < 0.01 ? 'iron' : ''; lines.push(only ? R.onePay(only, p) : R.bothPay(p)); }
  }
  if (w.industries.neglected(i)) lines.push(R.neglected(i.idle));
  if (i.type === 'workshop' || i.type === 'factory') lines.push(R.toStores[s.cls]);
  lines.push(R.reach(Math.max(1, Math.floor((s.len - STOCK.locos.tank.parts[0].len) / (STOCK.wagons.hopper.parts[0].len + STOCK.gap)))));
  if (t) lines.push(k.wait > WAITS ? waits : wood ? R.craneBusy(R.train(t.name)) : R.machineBusy[kind ? 'mine' : 'factory'](R.train(t.name)));
  if (t) lines.push(R.aboard(Math.round(w.gantry.onBoard(t, s.cls)), capOf(t, s.cls)));
  return `<p>${info}</p><p class="live">${yard}<br><small>${lines.join('<br>')}</small></p>`;
}

/** What a train's goods wagons hold, a line per kind of wagon ('' without them). */
export function goodsHtml(w, tr) {
  const cap = c => capOf(tr, c), out = [];
  if (cap('wood')) out.push(R.wood(w.gantry.onBoard(tr, 'wood'), cap('wood')));
  if (cap('bulk')) {
    const n = { coal: 0, iron: 0 }; for (const l of w.gantry.loads.get(tr.id) || []) if (l.k in n) n[l.k] += l.t;
    const has = Object.keys(n).filter(k => n[k] > 0.05);
    out.push(...(has.length ? has : ['']).map(k => R.goods[k](Math.round(n[k] || 0), cap('bulk'))));
  }
  return out.map(l => l + '<br>').join('');
}

/** Coal, water and condition of a train's engine. */
export const conditionHtml = tr => `<span class="${tr.coal < bunkerOf(tr) * 0.15 ? 'red' : ''}">${R.coalLeft(tr.coal, bunkerOf(tr))}</span> · <span class="${tr.water < tankOf(tr) * 0.15 ? 'red' : ''}">${R.waterLeft(tr.water, tankOf(tr))}</span><br> <span class="${tr.wear > UPKEEP.wear.from ? 'red' : ''}">${R.condition(Math.round(100 * (1 - Math.min(1, tr.wear))))}</span>${tr.care > 0 ? `, ${R.care(Math.ceil(tr.care / 100) * 100)}` : tr.wear >= UPKEEP.shed.from ? `, ${R.unserved}` : ''}`;

/** Its Overhaul button (in a depot) and the switch for doing it by itself. */
export function overhaulHtml(w, tr) {
  const c = w.upkeep.price(tr);
  return `${w.trains.inDepot(tr) && tr.wear > 0.05 && tr.work !== 'overhaul' ? `<button data-act="overhaul" title="${R.overhaulTip(money(c.money), c.iron)}">${R.overhaul} ${money(c.money)}</button>` : ''}<button data-act="auto" class="${tr.auto ? 'on' : ''}" title="${R.autoTip}">${R.auto}</button>`;
}

/** What an ailing, coaling or loading train is doing, or null. */
export function ailState(w, tr) {
  const S = R.state;
  if (tr.work) return S[tr.work];
  if (tr.load) { const s = w.stations.list.get(tr.load), i = s && w.industries.get(s.ind); return i ? S[i.type === 'workshop' || i.type === 'factory' ? 'unloading' : 'loading'](s.name) : null; }
  if (tr.pull > 0) return S.drawing(w.stations.list.get(tr.station)?.name ?? '');
  if (tr.rescue?.go) return crewIn(tr) ? S.failed(Math.ceil(crewIn(tr) / 10)) : S.rescued(Math.ceil(tr.broke / 10));
  if (tr.broke > 0) return S.broke(Math.ceil(tr.broke / 10));
  return tr.coal <= 0 ? S.noCoal : tr.water <= 0 ? S.noWater : tr.limp > 0 ? S.limp : null;
}

/** The panel of a water tower or coal stage. */
export function placeHtml(w, o) {
  const L = UPKEEP.lineside, pc = v => Math.round(v * 100), tr = o.by && w.trains.list.get(o.by), idle = !(w.track.bitsAt(o.tx, o.ty) & (1 << o.p));
  return `<h3>${T.build.line.names[o.type]}</h3>${idle ? `<p class="red">${R.place.idle}</p>` : ''}${tr?.served === o.id && tr.work === o.type ? `<p class="live">${R.place.now(tr.name)}</p>` : ''}<p><small>${R.place[o.type](pc(L.below[o.type]), pc(L.via))}</small></p>`;
}

/** Iron a purchase takes, red when there is not enough. */
export function ironHtml(w, loco, wagons) {
  const bill = w.trains.bill(loco, wagons);
  return `<p><small class="${w.stores.short(bill) ? 'red' : ''}">${R.iron(bill.iron, Math.floor(w.stores.have.iron))}</small></p>`;
}
