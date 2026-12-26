// The Signals tool (E2, PLAN §27.4). Tap track: a signal of the chosen kind at that joint, for the
// direction whose left side was tapped; tapping again turns it round, then makes it both ways, then
// takes it away. Drag along track: signals every so many tiles, for the way of the drag. "Whole line":
// a tap plans the line between two switches, "Turn round" the other way. Drags and lines show a plan
// with its price first (Build). The blocks are coloured while the tool is on. Also the texts of a
// signal's panel (ui/trains.js).
import { T } from './strings.js';
import { pick } from '../render/ghost.js';
import { pieceLine } from '../render/wearline.js';
import { drawBlocks, signalMark } from '../render/signals.js';
import { piecesOf, PIECES, MID } from '../sim/track/bits.js';
import { SIGNALS } from '../sim/track/signals.js';
import { SPACINGS, chainTo, wholeLine, planSignals, cycle, turnPlan } from '../sim/build/signalplan.js';
import { act } from './shopparts.js';
import { info } from './parts.js';
import { flipPiece } from '../sim/rail/path.js';

const S = T.signals, B = T.build;

/** The piece of ground track nearest to a point of the screen: { x, y, p, s (its nearest end), off: which side of it } or null. */
export function pieceNear(w, cam, px, py) {
  const h = pick(w.map, cam, px, py); if (!h) return null;
  let best = null;
  for (let y = h.y - 5; y <= h.y + 5; y++) for (let x = h.x - 5; x <= h.x + 5; x++) for (const p of w.track.inside(x, y) ? piecesOf(w.track.bitsAt(x, y)) : []) {
    if (PIECES[p].layer) continue;
    const [[ax, ay], [bx, by]] = pieceLine(w, cam, w.claims.key({ x, y, p })), dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))), d = Math.hypot(px - ax - dx * t, py - ay - dy * t);
    if (!best || d < best.d) best = { x, y, p, s: PIECES[p].sides[t < 0.5 ? 0 : 1], d, side: Math.sign((px - ax) * dy - (py - ay) * dx) };
  }
  return best && best.d < Math.max(16, 14 * cam.vis) ? best : null;
}

export class SignalTool {
  constructor({ world, cam }) { Object.assign(this, { world, cam, kind: 'block', every: 8, whole: false, near: () => null }); this.forget(); }      // near: the signal the lesson wants near a point
  forget() { this.from = null; this.plan = null; this.moved = false; this.msg = ''; this.line = null; }
  get fixed() { return !!this.plan; }

  bar(btn) {
    return SIGNALS.map(k => btn(`data-sig="${k}"`, `sig_${k}`, S.kinds[k], S.tips[k])).join('') + btn('data-sig="every"', 'every', S.every(this.every), S.everyTip)
      + btn('data-sig="whole"', 'whole', S.whole, S.wholeTip) + btn('data-sig="turn"', 'rotR', S.turn, S.turnTip);
  }
  sync(el) {
    for (const k of SIGNALS) el.querySelector(`[data-sig="${k}"]`)?.classList.toggle('on', k === this.kind);
    el.querySelector('[data-sig="whole"]').classList.toggle('on', this.whole);
    el.querySelector('[data-sig="every"] small').textContent = S.every(this.every);
    el.querySelector('[data-sig="turn"]').hidden = !this.plan;
  }
  click(b) {
    const k = b.dataset.sig; if (!k) return false;
    this.msg = '';
    if (k === 'every') this.every = SPACINGS[(SPACINGS.indexOf(this.every) + 1) % SPACINGS.length];
    else if (k === 'whole') { this.whole = !this.whole; this.plan = this.line = null; }
    else if (k === 'turn') this.line = this.line?.map(flipPiece).reverse();
    else this.kind = k;
    this.replan(); return true;
  }
  replan() { this.plan = this.line ? planSignals(this.world(), this.line, this.kind, this.every) : null; }

  /** A press on track starts a drag; elsewhere the map moves as usual. A press without a drag is a tap. */
  drag(px, py, phase) {
    const w = this.world(), cam = this.cam();
    if (phase === 'cancel') { this.forget(); return true; }
    if (phase === 'start') {
      const q = pieceNear(w, cam, px, py); if (!q) return false;
      this.from = q; this.at = [px, py]; this.moved = false; return true;
    }
    if (!this.from) return true;
    if (Math.hypot(px - this.at[0], py - this.at[1]) > 8) this.moved = true;
    if (phase === 'end' && !this.moved) { this.from = null; this.tap(px, py); return true; }
    if (this.moved && !this.whole) {
      const q = pieceNear(w, cam, px, py);
      if (q && (q.x !== this.from.x || q.y !== this.from.y)) { const c = chainTo(w, this.from, q.x, q.y); if (c) { this.line = c; this.msg = ''; this.replan(); } }
    }
    if (phase === 'end') this.from = null;
    return true;
  }

  tap(px, py) {
    const w = this.world(), own = this.near(px, py), q = pieceNear(w, this.cam(), px, py); this.plan = this.line = null;
    if (own) { this.kind = 'oneway'; this.whole = false; const r = w.builder.signals([{ ...own, kind: 'oneway' }]); this.msg = r.why ? this.red(S.why[r.why]) : `<b class="green">${S.did[1](S.kinds.oneway)}</b> <span class="cost">${B.money(r.cost)}</span>`; return; }
    if (!q) { this.msg = this.red(S.why.noTrack); return; }
    const g = { x: q.x, y: q.y, p: q.p, s: q.s }, [a, b] = PIECES[q.p].sides, away = s => (q.side > 0) === (s === b);     // which way has the tapped side on its left
    if (this.whole) { this.line = wholeLine(w, { x: q.x, y: q.y, p: q.p, s: away(b) ? a : b }); this.msg = ''; this.replan(); return; }
    let why = w.signals.whyNot(g.x, g.y, g.p, g.s);
    if (why) { const s = q.s === a ? b : a; if (!w.signals.whyNot(g.x, g.y, g.p, s)) { g.s = s; why = null; } }
    if (why) { this.msg = this.red(S.why[why]); return; }
    const o = w.signals.beyond(g), other = { x: o.x, y: o.y, p: o.p, s: o.s }, pair = away(g.s) ? [g, other] : [other, g];
    const list = cycle(w, ...pair, this.kind), r = w.builder.signals(list);
    if (r.why) { this.msg = this.red(S.why[r.why]); return; }
    const n = [g, other].filter(e => w.signals.get(e.x, e.y, e.p, e.s)).length;
    this.msg = `<b class="green">${S.did[n](S.kinds[this.kind])}</b> <span class="cost">${r.cost > 0 ? B.money(r.cost) : B.refunded(B.money(-r.cost))} · ${S.next[n === 1 && w.signals.get(pair[1].x, pair[1].y, pair[1].p, pair[1].s) ? 'other' : n]}</span>`;
  }
  red(t) { return `<b class="red">${t}</b>`; }

  get result() { const p = this.plan; return p && { status: p.why ? 'red' : 'green', cost: { total: p.why ? 0 : p.cost } }; }
  build() { const n = this.plan.signals.length, r = this.world().builder.signals(this.plan.signals); this.forget(); return r.why ? r : { name: S.count(n) }; }

  status() {
    const p = this.plan;
    if (this.msg) return this.msg;
    if (!p) return this.whole ? S.hintWhole : S.hint;
    if (p.why) return this.red(S.why[p.why]);
    const paths = p.signals.filter(g => g.kind !== 'block').length;
    return `<b class="green">${B.status.green}</b> ${S.count(p.signals.length)}${this.kind === 'block' && paths ? ` (${S.paths(paths)})` : ''} <span class="cost"><b>${B.cost.total} ${B.money(p.cost)}</b> · ${S.turnHint}</span>`;
  }

  draw(ctx) {
    const w = this.world(), cam = this.cam(); if (!w || !cam) return;
    drawBlocks(ctx, w, cam);
    for (const g of w.signals.list.values()) signalMark(ctx, w, cam, g, '#ffffff');
    if (this.plan) for (const g of this.plan.signals) signalMark(ctx, w, cam, g, this.plan.why ? '#ff7a5a' : '#8cf07c');
  }
}

/** A signal's panel: its kind, why it shows what it shows, and a button that turns it round. */
export function signalHtml(w, g) {
  const { go, id, wait } = w.signals.shows(g), tr = id && w.trains.list.get(id), path = g.kind !== 'block';
  const why = go ? (path ? S.state.set : S.state.clear) : tr ? (path ? S.state.waits : S.state.busy)(tr.name) : wait ? S.state.idle : S.state.shut;
  return `<h3>${S.title[g.kind]}</h3><p class="live state"><i class="lamp ${go ? 'go' : wait ? 'wait' : ''}"></i><span><b class="${go ? 'green' : wait ? 'gold' : 'red'}">${go ? S.go : wait ? S.wait : S.stop}</b> ${why}</span></p>${turnHtml(w, g)}${tr ? `<div class="acts"><button data-train="${id}">${S.show(tr.name)}</button></div>` : ''}`;
}
/** Its direction: the button, or why it can't be turned, with the i button. */
function turnHtml(w, g) {
  const { why, id } = turnPlan(w, g), say = why && (why === 'coming' ? S.coming(w.trains.list.get(id).name) : why === 'pair' ? S.pair : S.cantTurn[why] || S.why[why]);
  return `<div class="withinfo">${why === 'pair' ? `<p>${say}</p>` : act('turnSignal', 'round', S.flip, { cls: 'go', off: !!why })}${info('signal', `<p>${S.about.way}${g.kind === 'oneway' ? '' : ` ${S.about.behind}`}</p><p>${S.about[g.kind]}</p>`)}</div>${why && why !== 'pair' ? `<p><small>${say}</small></p>` : ''}`;
}
