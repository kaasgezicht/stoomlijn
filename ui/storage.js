// Trains stored in a depot (PLAN §122) in the trains panel: a depot's Storage, a stored train, and the list from which the player chooses the depot
// a train goes to, with marks over the depots in the world and on the map view. The rules: sim/rail/storage.js.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { act, lackOf } from './shopparts.js';
import { stockArt } from './portrait.js';
import { nearest } from './find.js';
import { goodsHtml, conditionHtml, overhaulHtml, ailState } from './goods.js';
import { canRepair, hasCrane } from '../sim/rail/repair.js';
import { toScreen } from '../render/ghost.js';
import { depotPart } from '../render/trains.js';
import { pxRing, pxPlate, RIM, GOLD } from '../render/marks.js';

const S = T.storage, R = T.rail, money = T.build.money, TILE_KM = 16 / 1000, NEARBY = 60;

/** What a depot is called: after the village nearest to it, numbered where one has several. */
export function depotName(w, d) {
  const of = q => { const n = nearest(w, q.x, q.y); return n && n.d < NEARBY ? n.v : null; }, all = [...w.stations.depots.values()], v = of(d);
  const same = all.filter(q => of(q) === v), i = same.length > 1 || !v ? same.findIndex(q => q.id === d.id) + 1 : 0; return v ? S.near(v.name, i) : S.alone(i);
}
const nameOf = (w, id) => { const d = w.stations.depots.get(id); return d ? S.lower(depotName(w, d)) : ''; };
/** "To the depot near Fenley", or null if no depot was chosen. */
export const depotState = (w, tr) => { const s = tr.depotRun === 'stay' && tr.depotTo && nameOf(w, tr.depotTo); return s ? S.to(s) : null; };
/** An alert's words for a train that can't get to its depot. */
export const lostText = (w, tr) => (tr.depotRun === 'stay' ? S.gone(tr.name, nameOf(w, tr.depotTo)) : T.trainList.lostDepot(tr.name));

/** What a stored train does: 'Stored', being worked on, or why it is not out yet. */
export const storedState = (w, tr) => (tr.out ? S.waits[w.storage.why(tr) || 'depotBusy'] : (tr.wait > 0 && ailState(w, tr)) || S.state);
const strip = tr => `<span class="scene strip">${[tr.loco, ...tr.wagons].map(k => stockArt(k)).join('')}</span>`;

export function storageHtml(w, id) {
  const d = w.stations.depots.get(id), list = w.storage.at(id);
  return `<h3>${S.title} (${list.length})</h3><p><small>${depotName(w, d)}. ${list.length ? S.about : S.none}</small></p>
    ${list.map(tr => `<button class="card in" data-train="${tr.id}">${strip(tr)}<b>${R.train(tr.name)}</b><small class="${tr.out ? 'live' : ''}">${storedState(w, tr)}</small><small>${hasCrane(tr) ? '' : `${S.stops(tr.orders.length)} · `}${S.condition(Math.round(100 * (1 - Math.min(1, tr.wear))))}</small></button>`).join('')}
    <div class="acts"><button data-act="depot">${S.back}</button></div>`;
}

/** A stored train's panel. selling: it asks whether to sell. */
export function storedHtml(w, tr, selling) {
  const crane = hasCrane(tr), mend = canRepair(tr) ? act('repair', 'wrench', T.repair.button + (tr.job.size ? ` (${tr.job.size})` : ''), { cls: crane ? 'go' : '', tip: T.repair.tip }) : '';
  const again = w.trains.cloneOf(tr), price = w.trains.price(tr.loco, again), lack = lackOf(w, price, w.trains.bill(tr.loco, again));
  return `<h3>${R.train(tr.name)}</h3><div class="scene strip">${[tr.loco, ...tr.wagons].map(k => stockArt(k)).join('')}</div>
    <p class="live state">${storedState(w, tr)}</p><p><small>${S.where(nameOf(w, tr.depot))}.${!crane && !tr.orders.length ? ` ${S.noStops}` : ''}</small></p>
    <div class="gauges">${goodsHtml(w, tr)}${conditionHtml(tr)}</div>
    <div class="acts wrap">${tr.out ? act('keepIn', 'depot', S.off, { cls: 'on' }) : act('sendOut', 'play', S.out, { cls: 'go', tip: S.outTip })}${crane ? mend : act('orders', 'route', T.orders.title + (tr.orders.length ? ` (${tr.orders.length})` : ''), { tip: T.orders.tip }) + mend}
    ${crane ? '' : act('change', 'seats', R.change, { tip: R.changeTip })}${act('clone', 'clone', R.clone, { tip: lack || money(price), dear: !!lack })}${act('sell', 'coin', R.sell)}${overhaulHtml(w, tr)}</div>
    ${selling ? `<div class="sure"><span>${R.confirmSell(money(w.trains.valueOf(tr)))}</span><button class="bad" data-act="sellYes">${R.sell}</button><button data-act="sellNo">${R.keep}</button></div>` : ''}
    <div class="acts"><button data-act="allStored">${S.all}</button></div>`;
}

/** The depots a train can be sent to, looked up again every two seconds of the game or when a depot comes or goes. */
let last = {};
function choices(w, tr) {
  const key = `${tr.id}|${w.graph.version}|${[...w.stations.depots.keys()]}|${w.trains.stored.size}`;
  if (last.w !== w || last.key !== key || Math.abs(w.tick - last.tick) > 20) last = { w, key, tick: w.tick, list: w.storage.choices(tr) };
  return last.list;
}
/** The list of depots for train tr. */
export function chooserHtml(w, tr) {
  const list = choices(w, tr), row = ({ d, tiles, n }) => {
    const can = tiles !== null, km = can && tiles * TILE_KM;
    return `<div class="train"><button class="row pict${can ? '' : ' off'}" data-depot="${d.id}" ${can ? '' : 'disabled'}>${ICONS.depot}<span><b>${depotName(w, d)}</b><br><small>${can ? `${tiles < 1 ? S.here : S.dist(`${km.toFixed(1)} km`)} · ${S.held(n)}${d.shed ? ` · ${S.shed}` : ''}` : S.noWay}</small></span></button><button class="goto" data-place="${d.x},${d.y}" title="${S.showTip}" aria-label="${S.showTip}">${ICONS.goto}</button></div>`;
  };
  return `<h3>${R.train(tr.name)}: ${S.choose}</h3>${list.length ? `<p><small>${S.chooseHint}</small></p>${list.map(row).join('')}` : `<p>${S.noneHere}</p>`}<div class="acts"><button data-act="toTrain">${S.back}</button></div>`;
}

/** Off to depot id, told by say. Returns true if it goes. */
export function sendTo(w, tr, id, say) {
  if (!choices(w, tr).some(c => c.d.id === id && c.tiles !== null)) { say(S.noWay); return false; }
  if (!(tr.depotRun === 'stay' && tr.depotTo === id)) w.orders.toDepot(tr, id);
  say((w.storage.has(tr) ? S.stored : tr.inside ? S.rolls : S.going)(tr.name, nameOf(w, id))); return true;
}
/** The button Go to depot: goes at once where there is one depot in reach, calls it off if it was going (again: false), says that there is none. Returns 'choose' if the player has to pick one. */
export function goToDepot(w, tr, say, again = false) {
  if (tr.depotRun === 'stay' && !again) { w.orders.toDepot(tr); say(S.offed(tr.name)); return ''; }
  const here = w.trains.inDepot(tr); if (here) { w.orders.toDepot(tr); say((w.storage.has(tr) ? S.stored : S.rolls)(tr.name, nameOf(w, here.id))); return ''; }
  last = {}; const list = choices(w, tr), can = list.filter(c => c.tiles !== null); if (!list.length) { say(S.noneHere); return ''; }
  if (can.length !== 1) return 'choose';
  sendTo(w, tr, can[0].d.id, say); return '';
}

/** Where a depot is marked on the screen. */
function spot(w, cam, d) { const o = depotPart(w, d); return toScreen(cam, o.X, o.Y, o.Z + (cam.isMap ? 0 : 14)); }
/** The depots of the open list: a ring each and their name, gold where it can go. */
export function drawChoices(ctx, w, cam, tr) {
  ctx.save(); ctx.font = "18.7px 'Jersey 10', system-ui, sans-serif"; const taken = [];
  for (const { d, tiles } of choices(w, tr)) {
    const [x, y] = spot(w, cam, d), r = cam.isMap ? 14 : Math.max(16, 22 * cam.vis), name = depotName(w, d); pxRing(ctx, x, y, r, r, 6, RIM); pxRing(ctx, x, y, r, r, 2, tiles === null ? '#9a9a9a' : GOLD);
    const half = ctx.measureText(name).width / 2 + 10, X = Math.max(half, Math.min(cam.W - half, x)), y1 = [y - r, y + r + 40].find(v => !taken.some(([a, b, q]) => Math.abs(a - X) < half + q && Math.abs(b - v) < 26)); if (y1 === undefined || x < 0 || x > cam.W) continue; taken.push([X, y1, half]); pxPlate(ctx, name, x, y1, undefined, undefined, X - x);
  }
  ctx.restore();
}
/** The depot of the open list at a tap: { id, can }, or null. */
export function choiceAt(w, cam, tr, px, py, reach) {
  let best = null, d0 = Math.max(reach, cam.isMap ? 20 : 26 * cam.vis);
  for (const { d, tiles } of choices(w, tr)) { const [x, y] = spot(w, cam, d), far = Math.hypot(x - px, y - py); if (far < d0) { d0 = far; best = { id: d.id, can: tiles !== null }; } }
  return best;
}
