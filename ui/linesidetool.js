// The Depot tool's other two choices (PLAN §47): a water tower or a coal stage beside the track. Tap
// straight level track, or the tile next to it; the ghost shows the tile it takes and the track it
// serves, with the price or why not; Build puts it down. With no choice made the tool places depots
// (ui/build.js). The bar with the three choices comes from here.
import { T } from './strings.js';
import { pick, tileOutline, STATUS_FILL, STATUS_LINE } from '../render/ghost.js';
import { goodsList } from './market.js';

const B = T.build, L = B.line, KINDS = ['', 'water', 'coal'], ICON = { '': 'depot', water: 'tower', coal: 'stage' };

export class LinesideTool {
  constructor({ world, cam }) { this.world = world; this.cam = cam; this.kind = ''; this.forget(); }
  bar(btn) { return KINDS.map(k => btn(`data-line="${k}"`, ICON[k], L.names[k], L.tips[k])).join(''); }
  sync(el) { el.querySelectorAll('[data-line]').forEach(b => { b.classList.toggle('on', b.dataset.line === this.kind); b.hidden = b.dataset.line === 'coal' && !this.world()?.stages.tool('coalStage'); }); }
  click(b) { if (b.dataset.line === undefined) return false; this.kind = b.dataset.line; this.forget(); return true; }

  look(px, py) { const w = this.world(), h = w && px !== null && pick(w.map, this.cam(), px, py); this.hit = h ? { x: h.x, y: h.y } : null; this.replan(); }
  replan() { this.plan = this.hit && this.kind ? this.world().lineside.plan(this.kind, this.hit.x, this.hit.y) : null; }
  hover(px, py) { if (this.fixed || !this.kind) return; this.look(px, py); if (this.plan?.why === 'lineNoTrack') this.forget(); }
  drag() { return false; }
  tap(px, py) { this.look(px, py); this.fixed = !!this.hit; }
  get result() { const p = this.plan; return p && this.fixed ? { status: p.why ? 'red' : 'green', cost: { total: p.why ? 0 : p.cost } } : null; }
  build() { const r = this.world().builder.lineside(this.plan); this.forget(); return r.why ? r : { name: L.names[r.type] }; }

  status() {
    const p = this.plan; if (!p) return L.hint[this.kind];
    if (p.why) return `<b class="red">${B.status.red}</b> ${L.why[p.why] || B.placeWhy[p.why] || B.reasons[p.why]}`;
    return `<b class="green">${B.status.green}</b> ${L.names[p.type]}. <span class="cost"><b>${[`${B.cost.total} ${B.money(p.cost)}`, goodsList(p.bill)].filter(Boolean).join(' · ')}</b></span>`;
  }
  draw(ctx) {
    const w = this.world(), cam = this.cam(), p = this.plan; if (!w || !cam || !p) return;
    ctx.save(); ctx.lineWidth = Math.max(2, 2 * cam.vis);
    if (p.x === undefined) { ctx.strokeStyle = STATUS_LINE.red; tileOutline(ctx, cam, this.hit.x, this.hit.y, STATUS_FILL.red, w.map); ctx.restore(); return; }
    const c = p.why ? 'red' : 'green'; ctx.strokeStyle = STATUS_LINE[c];
    tileOutline(ctx, cam, p.x, p.y, STATUS_FILL[c], w.map); ctx.lineWidth = Math.max(1, cam.vis);
    tileOutline(ctx, cam, p.tx, p.ty, 'rgba(140, 210, 255, 0.3)', w.stations.zAt(p.tx, p.ty, p.p) * 2);
    ctx.restore();
  }
  forget() { this.hit = this.plan = null; this.fixed = false; }
}
