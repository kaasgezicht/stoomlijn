// The wagon editor (D2, PLAN §20, §51), inside the trains panel: the train standing on its track (the engine first, facing
// left), a card for each kind of wagon to add at the end, and for the chosen car: move it towards the engine, move it back,
// take it off. Below: seats, length and top speed. `ed` = { loco, wagons, sel (index or -1) }.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { STOCK } from '../sim/data.js';
import { partsOf, lengthOf } from '../sim/rail/trains.js';
import { turnHtml } from './turntable.js';
import { stockArt } from './portrait.js';
import { tag } from './shopparts.js';
import { withInfo } from './stockinfo.js';

const R = T.rail, D = T.depot;
export const WAGON_KINDS = Object.keys(STOCK.wagons).filter(k => !STOCK.wagons[k].old);      // an old one is no longer sold

const holds = k => { const g = STOCK.wagons[k]; return g.seats ? D.seats(g.seats) : g.capacity ? D.load(g.capacity) : D.mends; };

/** w: the world, for prices; spare: the cash left after the train as it stands (a wagon dearer than that gets a red tag); note: warnings about the train. */
export function consistHtml(ed, w, spare, note = '', isNew = false) {
  const cars = ed.wagons.map((k, i) => `<button data-car="${i}" class="car ${k}${ed.sel === i ? ' on' : ''}" title="${R.wagonNames[k]}" aria-label="${R.wagonNames[k]}">${stockArt(k)}</button>`).join('');
  const seats = ed.wagons.reduce((s, k) => s + STOCK.wagons[k].seats, 0), len = lengthOf(partsOf(ed.loco, ed.wagons));
  const full = ed.wagons.length >= STOCK.maxWagons, sel = ed.sel >= 0 && ed.sel < ed.wagons.length;
  const card = k => { const p = w.money.cost(STOCK.wagons[k].price); return withInfo('wagon', k, `<button class="card" data-add="${k}" title="${R.addTip(R.wagonNames[k])}: ${R.wagonInfo[k]}" ${full ? 'disabled' : ''}>${stockArt(k)}<b>${R.wagonNames[k]}</b><small>${holds(k)}</small>${tag(`+ ${T.build.money(p)}`, p > spare)}</button>`); };
  return `<h4>${isNew ? D.newTrain : D.train}</h4><div class="scene strip"><span class="car engine" title="${R.locos[ed.loco]}">${stockArt(ed.loco)}</span>${cars}</div>
    <div class="adds"><button data-carmove="-1" title="${R.carLeft}" aria-label="${R.carLeft}" ${sel && ed.sel > 0 ? '' : 'disabled'}>${ICONS.carLeft}</button><button data-carmove="1" title="${R.carRight}" aria-label="${R.carRight}" ${sel && ed.sel < ed.wagons.length - 1 ? '' : 'disabled'}>${ICONS.carRight}</button><button data-carmove="0" title="${R.carRemove}" ${sel ? '' : 'disabled'}>${ICONS.bin}${D.takeOff}</button>
      ${sel ? '' : `<small>${R.pickCar}</small>`}</div>${sel ? `<div class="showroom small">${turnHtml(ed.wagons[ed.sel])}<div><h4>${R.wagonNames[ed.wagons[ed.sel]]}</h4><p>${R.wagonInfo[ed.wagons[ed.sel]]}</p></div></div>` : ''}
    <p class="sums"><small>${R.cars(ed.wagons.length + 1)} · ${R.summary(seats, len, STOCK.locos[ed.loco].vmax)}</small></p>${note}
    <h4>${D.wagons}</h4><div class="shelf wagons">${WAGON_KINDS.filter(k => w.stages.sells(k) || ed.wagons.includes(k)).map(card).join('')}</div>`;
}

/** Put fresh HTML in the panel, and leave the train where it was scrolled to, or go to the chosen car. */
export function keepStrip(panel, put) {
  const x = panel.querySelector('.strip')?.scrollLeft || 0; put();
  const s = panel.querySelector('.strip'), on = s?.querySelector('.on'); if (!s) return;
  s.scrollLeft = x;
  if (on) s.scrollLeft = Math.min(on.offsetLeft - 8, Math.max(s.scrollLeft, on.offsetLeft + on.offsetWidth + 8 - s.clientWidth));
}

/** A click in the editor. Returns true if it was the editor's. */
export function consistClick(ed, b) {
  if (b.dataset.car !== undefined) { const i = Number(b.dataset.car); ed.sel = ed.sel === i ? -1 : i; return true; }
  if (b.dataset.add) { if (ed.wagons.length < STOCK.maxWagons) { ed.wagons.push(b.dataset.add); ed.sel = ed.wagons.length - 1; } return true; }
  if (b.dataset.carmove !== undefined) {
    const d = Number(b.dataset.carmove), i = ed.sel;
    if (i < 0 || i >= ed.wagons.length) return true;
    if (d === 0) { ed.wagons.splice(i, 1); ed.sel = Math.min(i, ed.wagons.length - 1); return true; }
    const j = i + d; if (j < 0 || j >= ed.wagons.length) return true;
    [ed.wagons[i], ed.wagons[j]] = [ed.wagons[j], ed.wagons[i]]; ed.sel = j;
    return true;
  }
  return false;
}
