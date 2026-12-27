// The menu of the signal picked with the Signals tool (T1, PLAN §120.3): beside it, never over it, whole on the screen and clear of the build
// bar; it moves with the map. What it does is in ui/signaltool.js; this is where it stands and what it says.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { signalSpots } from '../render/signals.js';
import { turnPlan, bothWays, oneWay, beside, partner, twin } from '../sim/build/signalplan.js';

const S = T.signals, M = S.menu, B = T.build, GAP = 8, EDGE = 6;
const over = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const box = (l, t, w, h) => ({ l, t, r: l + w, b: t + h });

/**
 * Where a menu of w x h stands beside the box `keep` ({ l, t, r, b }) inside `area`, over as little as can be of `others`: { side, x, y }.
 * No place beside it (a very small screen): at the end of the area with more room. last: the side it is on now, which it keeps while that is as good.
 */
export function placeMenu(w, h, keep, area, others = [], last = null) {
  const mid = (a, b, lo, hi) => Math.max(lo, Math.min(hi, (a + b) / 2)), x = mid(keep.l - w / 2, keep.r - w / 2, area.l, area.r - w), y = mid(keep.t - h / 2, keep.b - h / 2, area.t, area.b - h); let best = null;
  for (const [side, l, t] of [['right', keep.r + GAP, y], ['left', keep.l - GAP - w, y], ['above', x, keep.t - GAP - h], ['below', x, keep.b + GAP]]) {
    const q = box(l, t, w, h); if (q.l < area.l || q.t < area.t || q.r > area.r || q.b > area.b) continue;
    const bad = others.reduce((n, o) => n + over(q, o), 0) - (side === last ? 1 : 0); if (!best || bad < best.bad) best = { side, x: l, y: t, bad };
  }
  best ||= { side: 'none', x: keep.l - area.l > area.r - keep.r ? area.l : area.r - w, y: Math.max(area.t, area.b - h) };
  return { side: best.side, x: Math.round(best.x), y: Math.round(best.y) };
}

/** The menu's buttons for signal g: [{ act, icon, label, sub, off }]. */
export function menuItems(w, g) {
  const no = p => (p.why === 'coming' ? M.no.coming(w.trains.list.get(p.id).name) : M.no[p.why] || S.why[p.why]), pay = c => (c > 0 ? B.money(c) : c < 0 ? M.back(B.money(-c)) : M.free);
  const turn = turnPlan(w, g), two = !!partner(w, g), both = two ? oneWay(w, g) : bothWays(w, g), by = beside(w, g), cost = by.length ? w.builder.signalCost([by[0], by[0].back].filter(Boolean)) : 0, poor = by.length && !w.money.can(cost) ? 'money' : by.length ? null : 'full';
  return [
    ...(two ? [] : [{ act: 'turn', icon: 'round', label: M.turn, sub: turn.why ? no(turn) : M.free, off: !!turn.why }]),
    { act: two ? 'one' : 'both', icon: two ? 'oneDir' : 'twoDirs', label: two ? M.one : M.both, sub: both.why ? no(both) : pay(both.cost), off: !!both.why },
    { act: 'beside', icon: 'beside', label: M.beside, sub: poor ? no({ why: poor }) : pay(cost), off: !!poor },
    { act: 'delete', icon: 'bin', label: M.delete, sub: pay(w.builder.signalCost([g, twin(w, g)].filter(Boolean).map(q => ({ ...q, kind: null })))), off: false },
  ];
}

export class SignalMenu {
  /** onAct(name): 'turn', 'both', 'one', 'beside', 'delete' or 'close'. */
  constructor(onAct) { this.onAct = onAct; this.el = null; this.html = ''; this.side = null; }
  hide() { if (this.el) this.el.hidden = true; }
  /** Show it for signal g; rings: the places or directions to choose from, kept free of it too; ask: the question then. */
  show(w, cam, g, rings = null, ask = M.where) {
    if (!this.el) {
      this.el = Object.assign(document.createElement('div'), { id: 'sigmenu', hidden: true }); this.el.setAttribute('role', 'group'); this.el.setAttribute('aria-label', M.title); document.body.append(this.el);
      this.el.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) this.onAct(b.dataset.sm); });
    }
    const html = `<header><h3>${rings ? ask : S.title[g.kind]}</h3><button class="close" data-sm="close" title="${T.rail.close}">${ICONS.cancel}</button></header>${rings ? '' : `<div class="grid">${menuItems(w, g).map(i => `<button class="ico2" data-sm="${i.act}"${i.off ? ' disabled' : ''}>${ICONS[i.icon]}<span>${i.label}<small>${i.sub}</small></span></button>`).join('')}</div>`}`;
    if (html !== this.html) { const had = document.activeElement?.dataset?.sm; this.el.innerHTML = this.html = html; if (had) this.el.querySelector(`[data-sm="${had}"]`)?.focus(); }
    const c = document.getElementById('game').getBoundingClientRect(), k = c.width / cam.W, rect = q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r?.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
    const all = signalSpots(w, cam, [g, ...(rings || [])]), pts = all.flatMap(s => [s.foot, s.lamp, s.arrow]).map(([x, y]) => [c.left + x * k, c.top + y * k]), R = 20;
    const keep = { l: Math.min(...pts.map(p => p[0])) - R, t: Math.min(...pts.map(p => p[1])) - R + 6, r: Math.max(...pts.map(p => p[0])) + R, b: Math.max(...pts.map(p => p[1])) + R - 4 };
    this.el.hidden = false;                                                            // first: on a low screen the tools make room for it (skin.css)
    const area = { l: EDGE, t: (rect('#hud')?.b || 0) + EDGE, r: innerWidth - EDGE, b: (rect('#build')?.t || innerHeight) - EDGE }, [mx, my] = [c.left + all[0].x * k, c.top + all[0].y * k];
    const at = mx > area.l && mx < area.r && my > area.t && my < area.b ? placeMenu(this.el.offsetWidth, this.el.offsetHeight, keep, area, ['#zoom', '#trains .panel', '#note'].map(rect).filter(Boolean), this.side) : null;
    if (!at) { this.el.hidden = true; return; }
    this.side = at.side; this.el.style.left = `${at.x}px`; this.el.style.top = `${at.y}px`;
  }
}
