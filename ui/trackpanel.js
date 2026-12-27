// The panel Track (S1, PLAN §118.6): a tap on track that means nothing else shows how worn that piece is, how fast trains may go there, the worst
// piece of its stretch (sim/track/stretch.js) and what mending takes; who has a repair train sends it from here.
import { T } from './strings.js';
import { TRACK } from '../sim/data.js';
import { PIECES } from '../sim/track/bits.js';
import { Wear } from '../sim/track/wear.js';
import { pick } from '../render/ghost.js';
import { WEAR_COLOURS, pieceLine } from '../render/wearline.js';
import { wearHere, mendStretch } from '../sim/track/stretch.js';
import { canRepair } from '../sim/rail/repair.js';
import { gauge } from './goods.js';
import { act } from './shopparts.js';
import { info } from './parts.js';
import { toLine } from './signalpick.js';

const S = T.track, pc = v => Math.floor(100 * v + 1e-6), t1 = v => Math.ceil(10 * v - 1e-6) / 10;

/** The piece of track under (px, py), or null: on the rails and sleepers or right beside them, not the land further off. A bridge before what runs below it; what a tunnel or a hill hides is not there. reach: a finger's or a mouse's (worldtap.js). */
export function trackAt(w, cam, px, py, reach) {
  const h = pick(w.map, cam, px, py); if (!h) return null;
  const r = Math.max(0.4 * reach, 6 * cam.vis), on = 5 * cam.vis, tol = 2 + Math.ceil(r / (8 * cam.vis)); let best = null;
  for (const key of w.graph.pieceEdge.keys()) {
    const [x, y, p] = Wear.piece(w, key), top = PIECES[p].layer; if (top ? h.x + h.y > x + y + tol || Math.abs((h.x - h.y) - (x - y)) > tol : Math.abs(h.x - x) > tol || Math.abs(h.y - y) > tol) continue;
    if (top && w.track.spanAt(x, y)?.kind === 'tunnel') continue;
    const d = toLine(px, py, ...pieceLine(w, cam, key)); if (d > r) continue;
    const by = top && d <= on ? d - 1000 : d; if (!best || by < best.by) best = { key, by, d };
  }
  return best && { key: best.key, d: best.d };
}

/** The panel for piece `key`: { html, look: what wearHere says } or null when that track is gone. */
export function trackPanel(w, key) {
  const q = wearHere(w, key); if (!q) return null;
  const speed = v => (v.kmh ? (v.slow ? S.slow : S.bend)(v.kmh) : S.free), have = Math.floor(w.stores.have.iron), left = q.mend.filter(k => !w.repair.by(k)).length, crew = [...w.trains.list.values()].some(canRepair);
  const html = `<h3>${S.title}</h3><div class="gauges">${gauge(S.here(pc(q.wear)), q.wear, q.slow)}${gauge(S.worst(pc(q.worst.wear)), q.worst.wear, q.worst.slow)}</div>
    <p class="live"><b class="${q.slow ? 'red' : ''}">${speed(q)}</b>${q.next ? `<br><small>${S.next(Math.round(100 * q.next.from), q.next.kmh)}</small>` : ''}${q.worst.slow && q.worst.kmh !== q.kmh ? `<br><span class="red">${S.worstSlow(q.worst.kmh)}</span>` : ''}</p>
    <p>${q.mend.length ? S.mend(q.mend.length, t1(q.iron), have, q.iron > w.stores.have.iron) : S.fine}</p>
    ${q.by.map(tr => `<div class="acts"><button data-train="${tr.id}">${S.by(tr.name)}</button></div>`).join('')}
    <div class="withinfo">${crew ? act('mendTrack', 'wrench', S.button, { cls: 'go', off: !left }) : `<p class="wearkey">${keyHtml()}</p>`}${info('track', `<p>${S.about}</p>${crew ? `<p class="wearkey">${keyHtml()}</p>` : `<p>${S.how}</p>`}`)}</div>`;
  return { html, look: q };
}
const keyHtml = () => WEAR_COLOURS.map((c, i) => `<span><i style="background:${c}"></i>${i ? T.repair.slow(TRACK.kmh[i - 1]) : T.repair.good}</span>`).join('');

/** The button: a repair train goes. Returns what to tell the player. */
export function sendMender(w, key) { const q = wearHere(w, key), r = q ? mendStretch(w, q.keys) : { why: 'none' }; return r.tr ? S.sent(r.tr.name, r.n) : S.why[r.why]; }
