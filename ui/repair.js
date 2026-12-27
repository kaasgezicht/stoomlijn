// A repair train's Repair panel (PLAN §26.6): drag over worn track in the world to select it, tap a
// piece to select it or take it off again; the train sets out at once. Also the texts about worn
// track in the trains list and a train's state.
import { T } from './strings.js';
import { TRACK } from '../sim/data.js';
import { hasCrane } from '../sim/rail/repair.js';
import { WEAR_COLOURS, wornOnScreen } from '../render/wearline.js';

const P = T.repair, REACH = 14, r1 = v => Math.round(v * 10) / 10;

export function repairHtml(w, tr) {
  const n = tr.job.size, need = r1(w.repair.need(tr)), have = Math.floor(w.stores.have.iron), names = [P.good, ...TRACK.kmh.map(P.slow)];
  return `<h3>${T.rail.train(tr.name)}: ${P.title}</h3><p>${P.how}</p><p class="wearkey">${WEAR_COLOURS.map((c, i) => `<span><i style="background:${c}"></i>${names[i]}</span>`).join('')}</p>
    <p class="live">${n ? `${P.picked(n)} · <span class="${need > have ? 'red' : ''}">${P.iron(need, have)}</span><br><small>${repairState(w, tr) ?? ''}</small>` : P.nothing}</p>
    ${w.office.built ? `<div class="acts"><button data-act="gang" class="${tr.gang ? 'on' : ''}" title="${T.depot.gangTip}">${T.depot.gang}</button></div>` : ''}<div class="acts"><button data-act="repairClear" ${n ? '' : 'disabled'}>${T.orders.clear}</button><button class="go" data-act="repairDone">${T.orders.done}</button></div>`;
}

/** What a train with a repair job is doing, or null. */
export function repairState(w, tr) {
  const s = w.repair.state(tr);
  if (hasCrane(tr) && !tr.depotRun && !tr.lost && tr.any) return P.aside;
  return !s ? null : s === 'way' && tr.lost ? P.lost : P.state[s](tr.job.size);
}
/** The limit of the worst track under a train (km/h), or 0. */
export function wornUnder(w, tr) { let s = 0; for (const q of tr.path) s = Math.max(s, w.wear.stage(w.trains.key(q.x, q.y, q.p))); return s ? TRACK.kmh[s - 1] : 0; }
/** The line about worn track in the trains list ('' without any). */
export function wornHtml(w) { const s = w.wear.stages, n = s[1] + s[2] + s[3]; return n ? `<p class="warn"><small>${P.worn(n, s[3])}</small></p>` : ''; }

/** Tiles of the screen from point p to the stretch a-b. */
function far([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
const mid = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The drag and the tap that select track for the train getTrain() returns. */
export class RepairPick {
  constructor(getWorld, getCam, getTrain) { Object.assign(this, { getWorld, getCam, getTrain, from: null, last: null, moved: false }); }
  /** A pointer drag; returns true: it is this tool's, not a pan. */
  drag(px, py, phase) {
    const w = this.getWorld(), cam = this.getCam(), tr = this.getTrain(), at = [px, py];
    if (phase === 'start') { this.from = this.last = at; this.moved = false; return true; }
    if (!this.from || !tr) return true;
    if (!this.moved && Math.hypot(px - this.from[0], py - this.from[1]) > 4) this.moved = true;
    const reach = Math.max(6, Math.min(REACH, 9 * cam.vis));
    if (phase === 'move' && this.moved) {
      for (const { key, line } of wornOnScreen(w, cam)) if (far(mid(line), this.last, at) < reach) w.repair.add(tr, key);
      this.last = at;
    } else if (phase === 'end' && !this.moved) {
      let best = null, d0 = REACH;
      for (const { key, line } of wornOnScreen(w, cam)) { const d = far(at, ...line); if (d < d0) { d0 = d; best = key; } }
      if (best !== null) { if (tr.job.has(best)) w.repair.drop(tr, best); else w.repair.add(tr, best); }
    }
    if (phase === 'end' || phase === 'cancel') this.from = null;
    return true;
  }
}
