// A train's Route in the trains panel (PLAN §26.5): the list of stops with what to do at each, stops
// added by tapping stations in the world or on the map view, a warning for stops out of reach and
// for track shared with other trains. render/routeline.js draws the round over the world.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { depotState } from './storage.js';
import { isYard } from '../sim/rail/yardplan.js';
import { routed, stops } from '../sim/rail/orders.js';
import { throughOf } from '../sim/rail/earning.js';
import { layoutOf } from '../sim/rail/stations.js';
import { toScreen } from '../render/ghost.js';
import { TILE } from '../sim/map.js';
import { pieceLine } from '../render/wearline.js';
import { Wear } from '../sim/track/wear.js';
import { MID, PIECES } from '../sim/track/bits.js';

const O = T.orders, R = T.rail, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A train's round, worked out again when the track, the stations or its stops change. */
const rounds = new WeakMap();
export function roundOf(w, tr) {
  const key = `${w.graph.version}|${tr.orders.map(o => `${o.id},${o.via || ''},${o.lane ?? ''},${o.mode === 'pass'}`)}|${[...w.stations.list.values()].map(s => `${s.x},${s.y},${s.len},${s.tracks}`).join(';')}`;
  let r = rounds.get(tr);
  if (!r || r.key !== key) { r = { key, ...w.orders.round(tr) }; rounds.set(tr, r); }
  return r;
}
/** Track of this train's round that other trains' rounds use too: { trains: [names], edges: Set of edge ids }. */
export function sharedWith(w, tr) {
  const mine = roundOf(w, tr).edges, trains = [], edges = new Set();
  for (const o of w.trains.list.values()) {
    if (o.id === tr.id || o.orders.length < 2) continue;
    const both = [...roundOf(w, o).edges.keys()].filter(id => mine.has(id));
    if (both.length) { trains.push(o.name); both.forEach(id => edges.add(id)); }
  }
  return { trains, edges };
}

/** The warning for stations with platforms shorter than the train ('' for none). */
export function shortHtml(w, ids) {
  const ss = ids.map(id => w.stations.list.get(id)).filter(Boolean), list = l => l.slice(0, 3).map(s => esc(s.name)).join(', ') + (l.length > 3 ? O.more(l.length - 3) : '');
  return [['warn', O.short, ss.filter(s => !isYard(s.cls))], ['', O.long, ss.filter(s => isYard(s.cls))]].map(([c, text, l]) => (l.length ? `<p class="${c}"><small>${text(list(l))}</small></p>` : '')).join('');
}

/** What a via point is called: the track, or the water tower or coal stage beside it. */
function viaName(w, via) { const id = w.lineside.pieceOf.get(w.trains.key(...via))?.[0]; return id ? O.viaPlace[w.lineside.list.get(id).type] : O.via; }

/** via: the next tap on track adds a via point, or, as { id }, that track lies in station id: stop there or drive through?; more: further warnings. */
export function ordersHtml(w, tr, via = false, more = '') {
  const { missing } = roundOf(w, tr), shared = sharedWith(w, tr).trains;
  const rows = tr.orders.map((o, i) => {
    const s = w.stations.list.get(o.id), lanes = s ? w.orders.lanes(s) : [], past = o.via && throughOf(w, o);      // past: a via point in a station
    return `<li class="${i === tr.at && !tr.depotRun ? 'now' : ''}"><button data-stop="${i}" class="n" title="${O.goTip}">${i + 1}</button><span class="${missing.includes(i) ? 'red' : ''}">${past ? esc(past.name) : o.via ? viaName(w, o.via) : esc(s?.name ?? '?')}</span><span class="how">${lanes.length > 1 ? `<button data-lane="${i}" class="mode" title="${O.laneTip}">${O.lane(lanes.indexOf(o.lane) + 1)}</button>` : ''}${o.via && !past ? '' : `
      <button data-mode="${i}" class="mode" title="${O.modeTips[o.mode]}">${past ? O.modes.pass : isYard(s?.cls || 'station') || o.mode !== 'auto' ? O.modes[o.mode] : O.modes.stop}</button>`}</span><button data-drop="${i}" class="x" title="${O.drop}" aria-label="${O.drop}">${ICONS.cancel}</button></li>`;
  }).join('');
  const at = w.stations.list.get(via?.id), ask = at ? `<div class="asks"><p>${T.asks.title(esc(at.name))}</p><div class="acts"><button class="go" data-act="viaStop">${T.asks.stop(esc(at.name))}</button><button data-act="viaThrough">${T.asks.through}</button></div></div>` : '';
  return `<h3>${R.train(tr.name)}: ${O.title}</h3>${ask}${rows ? `<ol class="stops">${rows}</ol>` : `<p>${O.none}</p>`}
    <p><small>${ask ? '' : via ? O.viaHint : tr.orders.length === 1 ? O.one : O.hint}</small></p>
    ${missing.length ? `<p class="red"><small>${O.missing}</small></p>` : ''}${shared.length ? `<p class="warn"><small>${O.shared(shared.map(R.train).join(', '))}</small></p>` : ''}${shortHtml(w, w.orders.tooShort(tr))}${more}
    <div class="acts"><button data-act="allStops" title="${O.allTip}">${O.all}</button></div>
    <div class="acts"><button data-act="via" class="${via ? 'on' : ''}" title="${O.viaTip}">${O.viaButton}</button><button data-act="ordersClear" ${rows ? '' : 'disabled'}>${O.clear}</button><button class="go" data-act="ordersDone">${O.done}</button></div>`;
}

/** A click on a stop's buttons. Returns true if it was one. */
export function ordersClick(w, tr, b) {
  const { stop, mode, drop, lane } = b.dataset;
  if (stop !== undefined) w.orders.goTo(tr, Number(stop));
  else if (mode !== undefined) w.orders.cycle(tr, Number(mode));
  else if (lane !== undefined) w.orders.nextLane(tr, Number(lane));
  else if (drop !== undefined) w.orders.remove(tr, Number(drop));
  else return false;
  return true;
}

/** The middle of a station in world units: [X, Y, Z]. */
export function stationMid(w, s) {
  const o = layoutOf(s).lanes[0].o, t = w.stations.tiles(s, o), a = t[0], b = t[t.length - 1];
  return [(a[0] + b[0] + 1) / 2 * TILE, (a[1] + b[1] + 1) / 2 * TILE, w.track.pieceZ(a[0], a[1], s.axis)[0] * 2];
}
/** The middle of a via point's piece in world units. */
export function viaMid(w, [x, y, p]) {
  const [a, b] = PIECES[p].sides, l = PIECES[p].layer;
  return [(x + (MID[a][0] + MID[b][0]) / 2) * TILE, (y + (MID[a][1] + MID[b][1]) / 2) * TILE, w.track.sideZ(x, y, a, l) * 2];
}
/** The piece of track (bridges and tunnels too) nearest a tap, in the world or on the map view: { x, y, p } or null. */
export function trackNear(w, cam, px, py) {
  let best = null, d0 = cam.isMap ? 20 : Math.max(16, 14 * cam.vis);
  for (const key of w.graph.pieceEdge.keys()) {
    const [[ax, ay], [bx, by]] = pieceLine(w, cam, key), dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(px - ax - dx * t, py - ay - dy * t); if (d < d0) { d0 = d; best = key; }
  }
  if (best === null) return null;
  const [x, y, p] = Wear.piece(w, best); return { x, y, p };
}
/** The station nearest a tap on the map view (within a finger), or null. */
export function stationNear(w, cam, px, py) {
  let best = null, d0 = 20;
  for (const s of w.stations.list.values()) { const [x, y] = toScreen(cam, ...stationMid(w, s)), d = Math.hypot(x - px, y - py); if (d < d0) { best = s; d0 = d; } }
  return best;
}

/** What a routed train is doing beyond the usual, or null. */
export function routeState(w, tr) {
  if (w.orders.idle(tr)) return tr.v > 0.1 ? null : O.idle;
  const go = depotState(w, tr); if (go && !tr.lost && tr.v > 0.1) return go;
  if (!routed(tr)) return null;
  let next = tr.orders[tr.at]; for (let k = 1; next && !stops(next) && k < tr.orders.length; k++) next = tr.orders[(tr.at + k) % tr.orders.length];
  if (tr.lost) return tr.depotRun ? (tr.depotRun === 'stay' ? T.storage.lost : O.noDepot) : O.lost(w.stations.list.get(next?.id)?.name ?? '');
  if (tr.calling && tr.orders[tr.at]?.mode === 'full' && !tr.load) return O.filling(w.stations.list.get(tr.station)?.name ?? '');
  if (tr.depotRun && tr.v > 0.1) return O.toDepot;
  return tr.v > 0.1 ? O.to(w.stations.list.get(next?.id)?.name ?? '') : null;
}
