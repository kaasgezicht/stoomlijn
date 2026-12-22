// The Junctions tool (PLAN §5.1, C6): pick a ready-made layout, tap plain straight track (or right
// beside it) to put its ghost there (over track the mouse shows it before the tap), Turn to point it the other way or mirror it, then Build. For a double line the
// layout lies on the side of the other track by itself. The plan is an ordinary track plan
// (sim/build/templates.js), so the ghost, check, price and undo are the other tools' own.
import { T } from './strings.js';
import { TEMPLATE_NAMES, TEMPLATES, anchorAt, snapAt, planTemplate, hasSecond } from '../sim/build/templates.js';
import { pick } from '../render/ghost.js';

const B = T.build;

export class TemplateTool {
  /** world(), cam(): the running game's; */
  constructor({ world, cam }) {
    this.world = world; this.cam = cam;
    this.name = TEMPLATE_NAMES[0];
    this.variant = 0;                 // bit 0: the other way along the line; bit 1: mirrored
    this.at = null;                   // the tile { x, y, near } it lies on
    this.fixed = false;               // tapped there (or only shown under the mouse)
    this.plan = null; this.err = null;
  }

  /** The bar's buttons; btn(attrs, icon, label, tip) makes one. */
  bar(btn) { return TEMPLATE_NAMES.map(k => btn(`data-tpl="${k}"`, k, B.templates[k], B.templateTips[k])).join('') + btn('data-tact="flip"', 'flip', B.flip, B.flipTip); }

  sync(el) {
    el.querySelectorAll('[data-tpl]').forEach(b => b.classList.toggle('on', b.dataset.tpl === this.name));
    el.querySelector('[data-tact="flip"]').disabled = !this.fixed;
  }

  click(b) {
    if (b.dataset.tpl) { this.name = b.dataset.tpl; this.autoSide(); this.replan(); return true; }
    if (b.dataset.tact === 'flip') { this.turn(1); return true; }
    return false;
  }

  tap(px, py) {
    const w = this.world(), hit = w && pick(w.map, this.cam(), px, py);
    if (!hit) return;
    this.at = snapAt(w.track, hit.X / 16, hit.Y / 16) || { x: hit.x, y: hit.y }; this.fixed = true;
    this.autoSide(); this.replan();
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
  turn(d) { if (!this.at) return; this.variant = (this.variant + (d > 0 ? 1 : 3)) % 4; this.replan(); }

  /** A double-line layout goes on the side where the other track is (if only one side has it). */
  autoSide() {
    const w = this.world(); if (!w || !this.at || !TEMPLATES[this.name].double) return;
    const a = this.anchor(); if (!a) return;
    const left = hasSecond(w.track, a, true), right = hasSecond(w.track, a, false);
    if (left !== right) this.variant = (this.variant & 1) | (left ? 2 : 0);
  }

  /** Plan again (after a tap, a turn, or a change to the world). */
  replan() {
    const w = this.world();
    this.plan = null; this.err = null;
    if (!w || !this.at) return;
    const a = this.anchor();
    if (!a) { this.err = 'noAnchor'; return; }
    this.plan = planTemplate(w.track, a, this.name, !!(this.variant & 2));
    this.adds = !!TEMPLATES[this.name].double && !hasSecond(w.track, a, !!(this.variant & 2));       // it lays the second track too
    if (this.plan.error) { this.err = this.plan.error; this.plan = null; }
  }

  /** The status line: the hint, why there is no ghost, or the check (checkHtml(check, plan)). */
  status(check, checkHtml) {
    if (!this.at) return B.hintTemplate;
    if (this.err) return `<b class="red">${this.err === 'noAnchor' ? B.noAnchor : B.reasons[this.err] || B.reasons.turn}</b>`;
    return check ? checkHtml(check, this.plan) + (this.adds ? `<div>${B.tplSecond}</div>` : '') : '';
  }

  forget() { this.at = null; this.fixed = false; this.plan = null; this.err = null; }
}
