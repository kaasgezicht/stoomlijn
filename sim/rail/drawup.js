// Drawing forward (I1, PLAN §44): a train longer than a coal, iron or wood station. Once its machinery has nothing left to do on the
// wagons it reaches, the train goes on a bit, the way it will leave by, until the next wagons are there. It
// runs as always: over track it can claim, past signals that let it. tr.pull: tiles still to go; -1: it has given up here (no way on
// for GIVE_UP steps) and leaves with what it has, until it has left the station; 0: neither. Without room beyond the station for
// even one more wagon it stays where it is.
import { CARGO, STOCK } from '../data.js';
import { partsOf } from './trains.js';
import { bayReach } from './bays.js';
import { plen } from './path.js';
import { routed } from './orders.js';

const EDGE = 0.3, IN = 0.45, SPARE = 0.1;                    // tiles: a wagon's middle this far inside is reached; where it is brought to; kept to the end of the track

/** The wagons of a train: [{ wi, back }], back: tiles from the head to the middle of the wagon. */
export function wagonsBack(tr) {
  const parts = partsOf(tr.loco, tr.wagons), nl = parts.length - tr.wagons.length, out = []; let c = 0;
  parts.forEach((p, i) => { const mid = c + p.len / 2; c += p.len + STOCK.gap; if (i >= nl) out.push({ wi: i - nl, back: tr.flip ? tr.len - mid : mid }); });
  return out;
}

/** The way it goes on from station s, as a plan (orders.js), or undefined to leave its plan alone. */
function wayOn(w, tr, s) {
  if (!routed(tr)) return undefined;
  const at = tr.orders.length && tr.orders[tr.at]?.id === s.id ? (tr.at + 1) % tr.orders.length : tr.at, way = w.orders.way(tr, { turn: true }, at);
  return { version: w.graph.version, turns: way && !way.turnNow ? way.turns : new Map(), cut: true };
}

/**
 * How far train tr, standing at station s, should draw forward to bring the next wagons that want something under the machinery:
 * { d (tiles, 0: not at all), plan }. wants(wi): is there work for that wagon?
 */
export function drawFor(w, tr, s, wants) {
  const no = { d: 0 }; if (tr.pull < 0 || tr.job.size || tr.drive) return no;      // a driver draws forward by hand
  let back = tr.d, far = null;                               // tiles from the head to where the station begins
  for (let i = tr.path.length - 1; i >= 0; i--) { const q = tr.path[i]; if (w.stations.stationAt(q.x, q.y)?.id === s.id) far = back; else if (far !== null) break; if (i) back += plen(tr.path[i - 1]); }
  if (far === null) return no;
  const rest = wagonsBack(tr).map(q => ({ ...q, r: bayReach(STOCK.wagons[tr.wagons[q.wi]]) })).filter(q => q.back >= far - EDGE - q.r && wants(q.wi)).sort((p, q) => p.back - q.back); if (!rest.length) return no;     // r: its bays must be inside too
  const [first, last] = [rest[0], rest[rest.length - 1]], least = first.back + first.r - far + IN;
  const full = Math.min(last.back + last.r - far + IN, first.back - first.r - (far - s.len) - 2 * EDGE), plan = wayOn(w, tr, s), was = tr.plan;     // all of them, or as many as the station takes
  if (plan) tr.plan = plan; const { end } = w.claims.ahead(tr, full + 1); tr.plan = was;
  const d = Math.min(full, end - SPARE);
  return d >= least ? { d, plan } : no;
}
/** Begin to draw forward, if that brings more wagons under the machinery. */
export function drawUp(w, tr, s, wants) {
  const { d, plan } = drawFor(w, tr, s, wants); if (!d) return false;
  if (plan) tr.plan = plan;
  tr.pull = d; tr.load = 0; tr.wait = 0; tr.blocked = 0; return true;
}
/** Is it drawing forward at station s? */
export const drawing = (tr, s) => tr.pull > 0 && tr.station === s.id;
export const DRAW_MS = CARGO.draw / 3.6;

/** Standing still while drawing forward: there, at the end of the track, or held up. True when that is all there is to it now. */
export function drawn(w, tr, kind, id, patience) {
  if (kind === 'signal' || kind === 'train') {
    tr.behind = id; tr.atRed = kind === 'signal';
    if (++tr.blocked <= patience) return true;
    tr.pull = -1;
  } else if (kind === 'pull' || kind === 'end') tr.pull = 0;
  else { tr.pull = 0; return false; }
  const s = w.stations.list.get(tr.station), m = s && (s.cls === 'wood' ? w.gantry.cranes : w.bulk.machines).get(s.id);
  tr.blocked = 0; if (m?.train === tr.id) tr.load = s.id;
  return true;
}
