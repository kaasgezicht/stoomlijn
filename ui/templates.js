// The Junctions tool (PLAN §5.1, C6): pick a ready-made layout, tap plain straight track (or right
// beside it) to put its ghost there (over track the mouse shows it before the tap), Turn to point it the other way or mirror it, then Build. For a double line the
// layout lies on the side of the other track by itself. The plan is an ordinary track plan
// (sim/build/templates.js), so the ghost, check, price and undo are the other tools' own.
// The turning loop (sim/build/turnloop.js, PLAN §66) goes on a line's end as well: a tap on a gold ring takes that
// layout by itself, on the side and in the size that fit; Turn and the three sizes change them.
import { T } from './strings.js';
import { TEMPLATE_NAMES, TEMPLATES, anchorAt, snapAt, planTemplate, hasSecond } from '../sim/build/templates.js';
import { LOOP_SIZES, headAt, planLoop } from '../sim/build/turnloop.js';
import { partsOf, lengthOf } from '../sim/rail/trains.js';
import { STOCK } from '../sim/data.js';
import { pick, toScreen } from '../render/ghost.js';

const B = T.build, LOOP = 'turnloop', NAMES = [...TEMPLATE_NAMES, LOOP], CASH = ['money', 'wood', 'iron'];

export class TemplateTool {
  /** world(), cam(): the running game's; */
  constructor({ world, cam, ringAt }) {
    this.world = world; this.cam = cam; this.ringAt = ringAt;
    this.size = 'medium'; this.end = null;      // the loop's size, and the line's end it goes on (a head), if any
    this.name = TEMPLATE_NAMES[0];
    this.variant = 0;                 // bit 0: the other way along the line; bit 1: mirrored
    this.at = null;                   // the tile { x, y, near } it lies on
    this.fixed = false;               // tapped there (or only shown under the mouse)
    this.plan = null; this.err = null;
    this.guided = false; this.near = () => null;           // the guided start's loop near a point (sim/guide.js loops)
  }

  /** The bar's buttons; btn(attrs, icon, label, tip) makes one. */
  bar(btn) { return NAMES.map(k => btn(`data-tpl="${k}"`, k, B.templates[k], B.templateTips[k])).join('') + btn('data-tact="flip"', 'flip', B.flip, B.flipTip) + LOOP_SIZES.map(k => btn(`data-size="${k}"`, `loop_${k}`, B.loopSizes[k], B.loopSizeTips[k])).join(''); }

  sync(el) {
    el.querySelectorAll('[data-tpl]').forEach(b => { b.classList.toggle('on', b.dataset.tpl === this.name); b.hidden = !!this.end || this.guided; });       // on a line's end, or where the guided start wants one, only the loop fits: room for the map
    el.querySelector('[data-tact="flip"]').disabled = !this.fixed;
    el.querySelectorAll('[data-size]').forEach(b => { b.hidden = this.name !== LOOP; b.classList.toggle('on', b.dataset.size === this.size); });
  }

  click(b) {
    if (b.dataset.tpl) { this.name = b.dataset.tpl; if (this.name !== LOOP && this.end) this.forget(); this.autoSide(); this.replan(); return true; }
    if (b.dataset.size) { this.size = b.dataset.size; this.replan(); this.show = true; return true; }
    if (b.dataset.tact === 'flip') { this.turn(1); return true; }
    return false;
  }

  tap(px, py) {
    const own = this.near(px, py); if (own) { Object.assign(this, { name: own.name || LOOP, end: own.end, size: own.size, variant: own.variant, at: { x: own.x, y: own.y }, fixed: true, show: true, guided: true }); this.replan(); return; }
    this.guided = false;
    const w = this.world(), ring = w && this.ringAt(px, py), hit = w && pick(w.map, this.cam(), px, py);
    if (ring) { this.name = LOOP; this.end = ring; this.at = { x: ring.x, y: ring.y }; this.fixed = true; this.fit(); return; }
    if (!hit) return;
    this.end = null; this.at = snapAt(w.track, hit.X / 16, hit.Y / 16) || { x: hit.x, y: hit.y }; this.fixed = true;
    if (this.name === LOOP) this.fit(); else { this.autoSide(); this.replan(); }
  }

  /** The mouse over the land (hit: from pick, or null), nothing tapped yet: show the layout there. True if that changed. */
  hover(hit) {
    if (this.fixed) return false;
    const w = this.world(), at = hit && w ? snapAt(w.track, hit.X / 16, hit.Y / 16) : null, key = a => a && `${a.x},${a.y},${JSON.stringify(anchorAt(w.track, a.x, a.y, 0, a.near))}`;
    if (key(at) === key(this.at)) return false;
    this.at = at; this.autoSide(); return true;
  }
  anchor() { const { x, y, near } = this.at; return anchorAt(this.world().track, x, y, this.variant & 1, near); }

  /** Q / E and the Turn button: the four ways a layout can lie on a line. */
  turn(d) { if (!this.at) return; if (this.end) this.variant ^= 2; else this.variant = (this.variant + (d > 0 ? 1 : 3)) % 4; this.replan(); }

  /** A loop just put down: the first way round and side with room for it, else the next smaller one that has it; as it was if none has. */
  fit() {
    this.show = true;
    const { size, variant } = this, down = LOOP_SIZES.slice(0, LOOP_SIZES.indexOf(size) + 1).reverse();
    for (const s of down) for (const v of this.end ? [variant, variant ^ 2] : [0, 2, 1, 3].map(k => variant ^ k)) {
      this.size = s; this.variant = v; this.replan();
      if (this.plan && this.check().reasons.every(r => CASH.includes(r.code))) return;
    }
    this.size = size; this.variant = variant; this.replan();
  }
  /** Move the view so that a new loop is seen, clear of the bars. */
  bring() {
    if (!this.show) return;
    this.show = false; const cam = this.cam(), pts = this.plan?.pieces.map(q => toScreen(cam, (q.x + 0.5) * 16, (q.y + 0.5) * 16, q.za * 2)); if (!pts?.length) return;
    const css = document.getElementById('game').getBoundingClientRect(), k = cam.H / css.height, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), m = 24 * k;
    const lack = (lo, hi, a, b) => (hi - lo > b - a ? (lo + hi - a - b) / 2 : lo < a ? lo - a : hi > b ? hi - b : 0);      // too big for the room: its middle in the middle
    const top = document.getElementById('hud').getBoundingClientRect().bottom, bar = document.getElementById('build').getBoundingClientRect().top;
    cam.pan(lack(Math.min(...xs), Math.max(...xs), m, cam.W - m), lack(Math.min(...ys), Math.max(...ys), (top - css.top) * k + m, (bar - css.top) * k - m));
  }
  check() { const { builder } = this.world(), p = this.plan; return p && builder.check(p.pieces, p.spans, p.signals); }
  build() { const { builder } = this.world(), p = this.plan; return p.signals ? builder.loop(p) : builder.build(p.pieces, p.spans); }

  /** A double-line layout goes on the side where the other track is (if only one side has it). */
  autoSide() {
    const w = this.world(); if (!w || !this.at || !TEMPLATES[this.name]?.double) return;
    const a = this.anchor(); if (!a) return;
    const left = hasSecond(w.track, a, true), right = hasSecond(w.track, a, false);
    if (left !== right) this.variant = (this.variant & 1) | (left ? 2 : 0);
  }

  /** Plan again (after a tap, a turn, or a change to the world). */
  replan() {
    const w = this.world();
    this.plan = null; this.err = null;
    if (!w || !this.at) return;
    const a = this.end || this.anchor();
    if (!a) { this.err = 'noAnchor'; return; }
    if (this.name === LOOP) { this.plan = planLoop(w.track, this.end || headAt(a), this.size, !!(this.variant & 2)); this.adds = false; } else this.plan = planTemplate(w.track, a, this.name, !!(this.variant & 2));
    if (this.name !== LOOP) this.adds = !!TEMPLATES[this.name].double && !hasSecond(w.track, a, !!(this.variant & 2));       // it lays the second track too
    if (this.plan.error) { this.err = this.plan.error; this.plan = null; }
  }

  /** The status line: the hint, why there is no ghost, or the check (checkHtml(check, plan)). */
  status(check, checkHtml) {
    if (!this.at) return B.hintTemplate;
    if (this.err) return `<b class="red">${this.err === 'noAnchor' ? B.noAnchor : B.reasons[this.err] || B.reasons.turn}</b>`;
    return check ? checkHtml(check, this.plan) + (this.adds ? `<div>${B.tplSecond}</div>` : '') + this.roomHtml() : '';
  }
  /** What fits in the loop; a train that is too long for it. */
  roomHtml() {
    if (this.name !== LOOP) return '';
    let n = 0; while (n < STOCK.maxWagons && lengthOf(partsOf('mixed', Array(n + 1).fill('coach'))) <= this.plan.room) n++;
    const long = [...this.world().trains.list.values()].find(t => t.len + 0.5 > this.plan.ring);
    return `<div>${long ? `<b class="red">${B.loopShort(long.name)}</b>` : B.loopRoom(n)}</div>`;
  }

  forget() { this.guided = false; this.at = this.end = null; this.fixed = false; this.plan = null; this.err = null; }
}
