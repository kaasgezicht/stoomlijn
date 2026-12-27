// In a train's panel, while its engine is at the back (PLAN §126.2): how much slower that is, and where it comes to the front again or why the loop there
// is of no use to it (sim/rail/outlook.js), with a button that shows the place.
// All in one paragraph: on a phone the panel has no room for more (scene phoneroom).
import { T } from './strings.js';
import { STOCK } from '../sim/data.js';
import { outlook } from '../sim/rail/outlook.js';
import { hasCrane } from '../sim/rail/repair.js';

const R = T.rail, F = T.facing, TILE = 16;                   // metres in a tile
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
let key = '', last = null;

/** Worked out again only when the train, its route or the track is another. */
function look(w, tr) {
  const k = [w.graph.version, w.stations.version, tr.id, tr.at, tr.calling, tr.station, tr.len, tr.v === 0, tr.plan?.stop, tr.orders.map(o => `${o.id}${o.mode}${o.lane}${o.via}`)].join();
  if (k !== key) { key = k; last = outlook(w, tr); } return last;
}
export function backHtml(w, tr) {
  if (!tr.flip || hasCrane(tr)) return ''; const slow = w.facing.slower(tr), o = look(w, tr), s = o && w.stations.list.get(o.near);
  const say = s ? F[o.kind](esc(s.name), Math.round(o.len * TILE), Math.round(o.train * TILE)) : '';
  return `<p class="back"><b>${R.backwards}</b>${slow ? ` <small>${R.backSlow(slow, STOCK.locos[tr.loco].vmax)}</small>` : ''}${say ? ` <small class="turns ${o.kind}">${say}${o.kind === 'none' ? '' : ` <button data-place="${o.at}">${F.show}</button>`}</small>` : ''}</p>`;
}
