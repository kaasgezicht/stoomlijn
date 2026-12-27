// The Signals tool (E2, PLAN §27.4, §120). Tap track: a signal of the chosen kind at that joint, for the direction whose left side was
// tapped. Tap a signal: it is picked, with a ring and its menu (ui/signalmenu.js): turn it, both directions, another close by, delete; the
// same tap again picks the next one within reach. A tap never changes a signal. Drag along track: signals every so many tiles, for the way
// of the drag. "Whole line": a tap plans the line between two switches, "Turn round" the other way. Drags and lines show a plan with its
// price first (Build). The blocks are coloured while the tool is on. Also the texts of a signal's panel (ui/trains.js).
import { T } from './strings.js';
import { toScreen } from '../render/ghost.js';
import { drawBlocks, signalMark, signalSpots, jointRing } from '../render/signals.js';
import { PIECES } from '../sim/track/bits.js';
import { SIGNALS } from '../sim/track/signals.js';
import { SPACINGS, chainTo, wholeLine, planSignals, turnPlan, bothWays, oneWay, kindPlan, beside, partner } from '../sim/build/signalplan.js';
import { act } from './shopparts.js';
import { info } from './parts.js';
import { flipPiece } from '../sim/rail/path.js';
import { REACH, pieceNear, leftOf, signalsNear, tapMeaning } from './signalpick.js';
import { SignalMenu } from './signalmenu.js';

const S = T.signals, B = T.build, RING = 90;               // px on the page round a ring that still mean it

export class SignalTool {
  constructor({ world, cam }) { Object.assign(this, { world, cam, kind: 'block', every: 8, whole: false, near: () => null }); this.menu = new SignalMenu(k => { this.act(k); this.changed?.(); }); this.forget(); }      // near: the signal the lesson wants near a point
  forget() { this.from = null; this.plan = null; this.moved = false; this.msg = ''; this.line = null; this.unpick(); }
  get fixed() { return !!this.plan; }

  bar(btn) {
    return SIGNALS.map(k => btn(`data-sig="${k}"`, `sig_${k}`, S.kinds[k], S.tips[k])).join('') + btn('data-sig="every"', 'every', S.every(this.every), S.everyTip)
      + btn('data-sig="whole"', 'whole', S.whole, S.wholeTip) + btn('data-sig="turn"', 'rotR', S.turn, S.turnTip);
  }
  sync(el) {
    const kind = this.got?.kind || this.kind; for (const k of SIGNALS) el.querySelector(`[data-sig="${k}"]`)?.classList.toggle('on', k === kind);      // the picked signal's, or the next one's
    el.querySelector('[data-sig="whole"]').classList.toggle('on', this.whole);
    el.querySelector('[data-sig="every"] small').textContent = S.every(this.every);
    el.querySelector('[data-sig="turn"]').hidden = !this.plan;
  }
  click(b) {
    const k = b.dataset.sig; if (!k) return false;
    this.msg = '';
    if (k === 'every') this.every = SPACINGS[(SPACINGS.indexOf(this.every) + 1) % SPACINGS.length];
    else if (k === 'whole') { this.whole = !this.whole; this.plan = this.line = null; this.unpick(); }
    else if (k === 'turn') this.line = this.line?.map(flipPiece).reverse();
    else if (this.got) { const g = this.got, p = kindPlan(this.world(), g, k); if (g.kind !== k) this.apply(p, () => S.didKind(S.title[k])); }
    else this.kind = k;
    this.replan(); return true;
  }
  replan() { this.plan = this.line ? planSignals(this.world(), this.line, this.kind, this.every) : null; }

  /** A press on track starts a drag; elsewhere the map moves as usual. A press without a drag is a tap. */
  drag(px, py, phase) {
    const w = this.world(), cam = this.cam();
    if (phase === 'cancel') { this.forget(); return true; }
    if (phase === 'start') {
      const g = !this.whole && !this.places && signalsNear(w, cam, px, py, REACH * this.px)[0]?.g, q = pieceNear(w, cam, px, py) || (g && { x: g.x, y: g.y, p: g.p, s: g.s }); if (!q) return false;
      this.from = q; this.at = [px, py]; this.moved = false; return true;
    }
    if (!this.from) return true;
    if (Math.hypot(px - this.at[0], py - this.at[1]) > 8) this.moved = true;
    if (phase === 'end' && !this.moved) { this.from = null; this.tap(px, py); return true; }
    if (this.moved && !this.whole) {
      const q = pieceNear(w, cam, px, py);
      if (q && (q.x !== this.from.x || q.y !== this.from.y)) { const c = chainTo(w, this.from, q.x, q.y); if (c) { this.unpick(); this.line = c; this.msg = ''; this.replan(); } }
    }
    if (phase === 'end') this.from = null;
    return true;
  }

  tap(px, py) {
    const w = this.world(), cam = this.cam(), own = this.near(px, py), had = this.got; this.plan = this.line = null; this.msg = '';
    if (own) { this.unpick(); this.kind = 'oneway'; this.whole = false; this.put({ ...own, kind: 'oneway' }, false); return; }
    if (this.whole) { const q = pieceNear(w, cam, px, py), [a, b] = q ? PIECES[q.p].sides : []; if (!q) { this.msg = this.red(S.why.noTrack); return; } this.line = wholeLine(w, { x: q.x, y: q.y, p: q.p, s: leftOf(q, b) ? a : b }); this.replan(); return; }
    if (this.places) {                                         // a place for another one: the nearer ring, no need to aim
      const at = signalSpots(w, cam, this.places).map((s, i) => ({ g: this.places[i], d: Math.min(...[s.arrow, s.lamp].map(([x, y]) => Math.hypot(x - px, y - py))) })).sort((a, b) => a.d - b.d)[0];
      this.places = null; if (at && at.d < RING * this.px && this.put(at.g)) this.pick(at.g); return;
    }
    const l = signalsNear(w, cam, px, py, REACH * this.px), again = this.last && Math.hypot(...((x, y) => [x - px, y - py])(...toScreen(cam, ...this.last, 0))) < 10 * this.px, i = l.findIndex(n => n.g === had);
    const fresh = again && !had && this.fresh && w.signals.get(...this.fresh), m = fresh ? { g: fresh } : again && i >= 0 ? { g: l[(i + 1) % l.length].g } : tapMeaning(w, cam, px, py, REACH * this.px), [u, v] = cam.toWorld(px, py); this.last = [v + u / 2, v - u / 2]; this.fresh = null;
    if (m?.g) { this.pick(m.g); return; }
    this.unpick();
    if (m?.put) { this.put({ ...m.put, kind: this.kind }); this.fresh = [m.put.x, m.put.y, m.put.p, m.put.s]; } else if (m || !had) this.msg = this.red(S.why[m?.why || 'noTrack']);
  }
  /** Canvas pixels to a pixel of the page. */
  get px() { const c = globalThis.document?.getElementById('game'); return c?.clientWidth ? this.cam().W / c.clientWidth : 1; }

  /** The picked signal, or null; Undo may have turned it back or taken it away. */
  get got() {
    const w = this.world(), q = this.picked; if (!q || !w) return null;
    let g = w.signals.get(q.x, q.y, q.p, q.s) || null; if (!g && !w.signals.whyNot(q.x, q.y, q.p, q.s) && (g = partner(w, q))) this.pick(g);
    if (!g) this.unpick(); return g;
  }
  pick(g) { this.picked = { x: g.x, y: g.y, p: g.p, s: g.s }; this.places = null; }
  /** Close the menu; true if one was open. */
  unpick() { const was = !!this.picked; this.picked = this.places = null; this.menu.hide(); return was; }
  /** Esc and the X: from the rings back to the menu, then out of it. */
  close() { if (this.places) { this.places = null; return true; } return this.unpick(); }
  /** A new signal; more: say that a tap opens its menu. */
  put(g, more = true) {
    const r = this.world().builder.signals([g]); this.msg = r.why ? this.red(S.why[r.why]) : this.said(S.did[1](S.kinds[g.kind]), r.cost, more ? S.next : '');
    return !r.why;
  }
  said(t, cost, more = '') { return `<b class="green">${t}</b> <span class="cost">${[cost > 0 ? B.money(cost) : cost < 0 ? B.refunded(B.money(-cost)) : '', more].filter(Boolean).join(' · ')}</span>`; }
  /** Do a plan of the menu, or say why not. */
  apply(p, text) {
    const w = this.world(), r = p.why ? p : w.builder.signals(p.changes);
    this.msg = r.why ? this.red(r.why === 'coming' ? S.coming(w.trains.list.get(r.id).name) : S.menu.no[r.why] || S.why[r.why]) : this.said(text(), r.cost); return !r.why;
  }
  /** A button of the menu. */
  act(k) {
    const w = this.world(), g = this.got; if (!g) return; this.msg = '';
    if (k === 'close') this.close();
    else if (k === 'turn') { const p = turnPlan(w, g); if (p.why) this.apply(p); else { this.pick(w.builder.turnSignal(g).signal); this.msg = this.said(S.menu.turned, 0); } }
    else if (k === 'both') this.apply(bothWays(w, g), () => S.did[2](S.kinds[g.kind]));
    else if (k === 'one') this.apply(oneWay(w, g), () => S.did[1](S.kinds[g.kind]));
    else if (k === 'beside') { const l = beside(w, g); this.places = l.length ? l : null; }
    else if (k === 'delete' && this.apply({ changes: [{ ...g, kind: null }] }, () => S.did[0]())) this.unpick();
  }
  red(t) { return `<b class="red">${t}</b>`; }

  get result() { const p = this.plan; return p && { status: p.why ? 'red' : 'green', cost: { total: p.why ? 0 : p.cost } }; }
  build() { const n = this.plan.signals.length, r = this.world().builder.signals(this.plan.signals); this.forget(); return r.why ? r : { name: S.count(n) }; }

  status() {
    const p = this.plan, g = this.got;
    if (this.msg) return this.msg;
    if (this.places) return S.menu.whereHint; if (g) return S.picked(S.title[g.kind]);
    if (!p) return this.whole ? S.hintWhole : S.hint;
    if (p.why) return this.red(S.why[p.why]);
    const paths = p.signals.filter(g => g.kind !== 'block').length;
    return `<b class="green">${B.status.green}</b> ${S.count(p.signals.length)}${this.kind === 'block' && paths ? ` (${S.paths(paths)})` : ''} <span class="cost"><b>${B.cost.total} ${B.money(p.cost)}</b> · ${S.turnHint}</span>`;
  }

  draw(ctx) {
    const w = this.world(), cam = this.cam(); if (!w || !cam) return;
    drawBlocks(ctx, w, cam);
    const got = this.got; for (const g of w.signals.list.values()) if (g !== got) signalMark(ctx, w, cam, g, '#ffffff');
    if (this.plan) for (const g of this.plan.signals) signalMark(ctx, w, cam, g, this.plan.why ? '#ff7a5a' : '#8cf07c');
    if (!got) { this.menu.hide(); return; }
    jointRing(ctx, w, cam, got); signalMark(ctx, w, cam, got, '#ffd94a', true);
    for (const g of this.places || []) { jointRing(ctx, w, cam, g, 0.75); }
    this.menu.show(w, cam, got, this.places);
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
