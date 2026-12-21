// The wagon editor (D2, PLAN §20), inside the trains panel: the train as a row of cars (the engine
// first), buttons to add each kind of coach at the end, and for the chosen car: move it towards the
// engine, move it back, take it off. Below: seats, length, top speed and the price (for a new
// train) or the difference (for a train in a depot). `ed` = { loco, wagons, sel (index or -1) }.
import { T } from './strings.js';
import { STOCK } from '../sim/data.js';
import { partsOf, lengthOf } from '../sim/rail/trains.js';

const R = T.rail;
export const WAGON_KINDS = Object.keys(STOCK.wagons);

export function consistHtml(ed) {
  const cars = ed.wagons.map((w, i) => `<button data-car="${i}" class="car ${w}${ed.sel === i ? ' on' : ''}" title="${R.wagonNames[w]}">${R.wagonShort[w]}</button>`).join('');
  const seats = ed.wagons.reduce((s, w) => s + STOCK.wagons[w].seats, 0), len = lengthOf(partsOf(ed.loco, ed.wagons));
  const full = ed.wagons.length >= STOCK.maxWagons, sel = ed.sel >= 0 && ed.sel < ed.wagons.length;
  return `<div class="consist"><span class="car engine">${R.locos[ed.loco]}</span>${cars}</div>
    <div class="adds">${WAGON_KINDS.map(w => `<button data-add="${w}" title="${R.addTip(R.wagonNames[w])}: ${R.wagonInfo[w]}" ${full ? 'disabled' : ''}>+ ${R.wagonShort[w]}</button>`).join('')}
      <span class="gap"></span><button data-carmove="-1" title="${R.carLeft}" ${sel && ed.sel > 0 ? '' : 'disabled'}>◀</button><button data-carmove="1" title="${R.carRight}" ${sel && ed.sel < ed.wagons.length - 1 ? '' : 'disabled'}>▶</button><button data-carmove="0" title="${R.carRemove}" ${sel ? '' : 'disabled'}>✕</button></div>
    <p><small>${sel ? R.wagonInfo[ed.wagons[ed.sel]] : R.pickCar}<br>${R.cars(ed.wagons.length + 1)} · ${R.summary(seats, len, STOCK.locos[ed.loco].vmax)}</small></p>`;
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
