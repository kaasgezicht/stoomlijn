// The Land tool (C6): choose Raise, Lower, Level or Smooth and a brush (1, 3, 5 tiles) or Area,
// tap or drag over the land to choose it, see the cost and what can't move, then Build. The choice
// stays after building, so Build again raises (or lowers) once more. Level goes to the height of
// the first tile chosen. Everything goes through world.builder.terraform (sim/build/terraform.js).
import { T } from './strings.js';
import { TERRA_MODES, BRUSHES, brushTiles, rectTiles, tileLevel, planTerraform } from '../sim/build/terraform.js';
import { pick, tileOutline, STATUS_FILL, STATUS_LINE } from '../render/ghost.js';

const B = T.build, ICON = { raise: 'raise', lower: 'lower', level: 'tLevel', smooth: 'smooth' };

export class TerraTool {
  constructor({ world, cam }) {
    this.world = world; this.cam = cam;
    this.mode = 'raise'; this.size = 3;          // 1, 3, 5 or 'area'
    this.tiles = null; this.level = 0; this.start = null; this.result = null;
  }

  bar(btn) {
    return TERRA_MODES.map(m => btn(`data-terra="${m}"`, ICON[m], B.terra[m], B.terraTips[m])).join('') +
      [...BRUSHES, 'area'].map(s => btn(`data-size="${s}"`, s === 'area' ? 'area' : `size${s}`, B.sizes[s], B.sizeTips[s])).join('');
  }

  sync(el) {
    el.querySelectorAll('[data-terra]').forEach(b => b.classList.toggle('on', b.dataset.terra === this.mode));
    el.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('on', b.dataset.size === String(this.size)));
  }

  click(b) {
    if (b.dataset.terra) { this.mode = b.dataset.terra; this.replan(); return true; }
    if (b.dataset.size) { this.size = b.dataset.size === 'area' ? 'area' : Number(b.dataset.size); return true; }
    return false;
  }

  tileAt(px, py) { const w = this.world(); return w ? pick(w.map, this.cam(), px, py) : null; }

  /** Start a new choice at tile (x, y). */
  begin(x, y) {
    const m = this.world().map;
    this.start = { x, y }; this.level = tileLevel(m, x, y);
    this.tiles = this.size === 'area' ? rectTiles(m, x, y, x, y) : brushTiles(m, x, y, this.size);
  }

  tap(px, py) { const h = this.tileAt(px, py); if (!h) return; this.begin(h.x, h.y); this.replan(); }

  /** A drag (mouse or one finger) paints with the brush, or spans the rectangle. */
  drag(px, py, phase) {
    const h = this.tileAt(px, py);
    if (phase === 'cancel') return true;
    if (phase === 'start') { if (!h) return false; this.begin(h.x, h.y); }
    else if (h && phase === 'move') {
      const m = this.world().map;
      if (this.size === 'area') this.tiles = rectTiles(m, this.start.x, this.start.y, h.x, h.y);
      else this.tiles = [...new Set([...this.tiles, ...brushTiles(m, h.x, h.y, this.size)])];
    }
    this.replan();
    return true;
  }

  get spec() { return { mode: this.mode, tiles: this.tiles, level: this.level }; }
  replan() { const w = this.world(); this.result = w && this.tiles ? planTerraform(w, this.spec) : null; }

  build() { const r = this.world().builder.terraform(this.spec); this.replan(); return r; }

  status() {
    const r = this.result;
    if (!r) return B.hintTerra;
    const what = this.mode === 'level' ? B.terraWhat.level(this.level) : B.terraWhat[this.mode];
    const water = B.terraWater(r.filled, r.dug);
    if (r.status === 'red') return `<b class="red">${B.status.red}</b> ${B.reasons[r.why] || r.why}`;
    const cost = Object.keys(B.terraCost).filter(k => r.cost[k]).map(k => `${B.terraCost[k]} ${B.money(r.cost[k])}`).join(' · ');
    return `<b class="green">${B.status.green}</b> ${what}${water ? `, ${water}` : ''}. <span class="cost">${cost} · <b>${B.cost.total} ${B.money(r.cost.total)}</b></span>`;
  }

  /** The chosen tiles, in the plan's colour; where it fails, a red edge. */
  draw(ctx) {
    const w = this.world(), cam = this.cam(), r = this.result;
    if (!w || !cam || !this.tiles) return;
    const st = r?.status || 'red', m = w.map;
    ctx.save(); ctx.strokeStyle = STATUS_LINE[st]; ctx.lineWidth = Math.max(1, cam.vis);
    for (const t of this.tiles) tileOutline(ctx, cam, t % m.w, (t - t % m.w) / m.w, STATUS_FILL[st].replace(/[\d.]+\)$/, '0.22)'), m);
    if (r?.at) { ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis); tileOutline(ctx, cam, r.at[0], r.at[1], null, m); }
    ctx.restore();
  }

  forget() { this.tiles = null; this.result = null; this.start = null; }
}
