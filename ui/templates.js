// The Junctions tool (PLAN §5.1, C6): pick a ready-made layout, tap plain straight track to put
// its ghost there, Turn to point it the other way or mirror it, then Build. For a double line the
// layout lies on the side of the other track by itself. The plan is an ordinary track plan
// (sim/build/templates.js), so the ghost, check, price and undo are the other tools' own.
import { T } from './strings.js';
import { TEMPLATE_NAMES, TEMPLATES, anchorAt, planTemplate, strokeHead } from '../sim/build/templates.js';
import { piecesOf } from '../sim/track/bits.js';
import { pick } from '../render/ghost.js';

const B = T.build;

export class TemplateTool {
  /** world(), cam(): the running game's; */
  constructor({ world, cam }) {
    this.world = world; this.cam = cam;
    this.name = TEMPLATE_NAMES[0];
    this.variant = 0;                 // bit 0: the other way along the line; bit 1: mirrored
    this.at = null;                   // the tapped tile { x, y }
    this.plan = null; this.err = null;
  }

  /** The bar's buttons; btn(attrs, icon, label, tip) makes one. */
  bar(btn) { return TEMPLATE_NAMES.map(k => btn(`data-tpl="${k}"`, k, B.templates[k], B.templateTips[k])).join('') + btn('data-tact="flip"', 'flip', B.flip, B.flipTip); }

  sync(el) {
    el.querySelectorAll('[data-tpl]').forEach(b => b.classList.toggle('on', b.dataset.tpl === this.name));
    el.querySelector('[data-tact="flip"]').disabled = !this.at;
  }

  click(b) {
    if (b.dataset.tpl) { this.name = b.dataset.tpl; this.autoSide(); this.replan(); return true; }
    if (b.dataset.tact === 'flip') { this.turn(1); return true; }
    return false;
  }

  tap(px, py) {
    const w = this.world(), hit = w && pick(w.map, this.cam(), px, py);
    if (!hit) return;
    this.at = { x: hit.x, y: hit.y };
    this.autoSide(); this.replan();
  }

  /** Q / E and the Turn button: the four ways a layout can lie on a line. */
  turn(d) { if (!this.at) return; this.variant = (this.variant + (d > 0 ? 1 : 3)) % 4; this.replan(); }

  /** A double-line layout goes on the side where the other track is (if only one side has it). */
  autoSide() {
    const w = this.world(); if (!w || !this.at || !TEMPLATES[this.name].double) return;
    const a = anchorAt(w.track, this.at.x, this.at.y, this.variant & 1); if (!a) return;
    const axis = a.h % 4 === 0 ? 0 : 1;
    const has = m => { const h = strokeHead(a, { a: 0, l: 1 }, m); return piecesOf(w.track.bitsAt(h.x, h.y) & 63).includes(axis); };
    const left = has(true), right = has(false);
    if (left !== right) this.variant = (this.variant & 1) | (left ? 2 : 0);
  }

  /** Plan again (after a tap, a turn, or a change to the world). */
  replan() {
    const w = this.world();
    this.plan = null; this.err = null;
    if (!w || !this.at) return;
    const a = anchorAt(w.track, this.at.x, this.at.y, this.variant & 1);
    if (!a) { this.err = 'noAnchor'; return; }
    this.plan = planTemplate(w.track, a, this.name, !!(this.variant & 2));
    if (this.plan.error) { this.err = this.plan.error; this.plan = null; }
  }

  /** The status line: the hint, why there is no ghost, or the check (checkHtml(check, plan)). */
  status(check, checkHtml) {
    if (!this.at) return B.hintTemplate;
    if (this.err) return `<b class="red">${this.err === 'noAnchor' ? B.noAnchor : B.reasons[this.err] || B.reasons.turn}</b>`;
    return check ? checkHtml(check, this.plan) : '';
  }

  forget() { this.at = null; this.plan = null; this.err = null; }
}
