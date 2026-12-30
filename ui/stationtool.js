// The Halt, Station, Wood and Coal & iron tools (D1, PLAN §19, §23, §25: the last two go on an
// industry's track row, sim/rail/yardplan.js). Press on straight level track and drag along it: the
// ghost grows with the finger or mouse; a plain tap gives the class's default length. The ghost
// shows the tiles (green, or red with the reason at the tile that stops it), the catchment and the
// villages it would serve, the name, and the price; Build puts it down. Near a station it joins it
// (lengthens it or becomes its second track); "New station" (or Shift) keeps it separate. With
// the mouse the tap-sized ghost follows the pointer before any press.
import { pxLine } from '../render/marks.js';
import { T } from './strings.js';
import { pick, tileOutline, laneOutline, toScreen, STATUS_FILL, STATUS_LINE } from '../render/ghost.js';
import { TILE } from '../sim/map.js';
import { catchment } from '../sim/rail/stationnames.js';
import { layoutOf } from '../sim/rail/stations.js';
import { sizeOf } from '../sim/rail/lie.js';
import { goodsList } from './market.js';
import { StationSpots } from './stationspots.js';
import { isYard, rowIndustry } from '../sim/rail/yardplan.js';

const B = T.build;

export class StationTool {
  constructor({ world, cam, onChange = () => {} }) {
    this.world = world; this.cam = cam; this.lit = new StationSpots();
    this.near = () => null;                                      // the guided start's ring near a point
    this.onStation = () => {};
    this.cls = 'station'; this.separate = false; this.shift = false;
    this.press = null; this.plan = null; this.fixed = false;   // fixed: chosen by a tap or drag (not just hovering)
    const shift = e => { if (e.key === 'Shift' && this.shift !== (e.type === 'keydown')) { this.shift = e.type === 'keydown'; this.replan(); onChange(); } };
    if (typeof window !== 'undefined') { window.addEventListener('keydown', shift); window.addEventListener('keyup', shift); }
  }

  bar(btn) { return isYard(this.cls) ? '' : btn('data-stn="separate"', 'separate', B.separate, B.separateTip); }
  sync(el) { el.querySelector('[data-stn="separate"]')?.classList.toggle('on', this.separate); }
  click(b) { if (b.dataset.stn === 'separate') { this.separate = !this.separate; this.replan(); return true; } return false; }

  tileAt(px, py) { const w = this.world(); return w ? this.near(px, py) || pick(w.map, this.cam(), px, py) : null; }
  get spec() { return { ...this.press, cls: this.cls, separate: this.separate || this.shift }; }
  replan() { const w = this.world(); this.plan = w && this.press ? w.stations.plan(this.spec) : null; }

  /** The mouse over the map: before a press, the ghost of a tap follows it. */
  hover(px, py) {
    if (this.fixed) return;
    if (px === null) { this.press = null; this.plan = null; return; }
    const h = this.tileAt(px, py), w = this.world();
    this.press = h && w.track.bitsAt(h.x, h.y) ? { x: h.x, y: h.y } : null;
    this.replan();
  }

  /** A press on track starts a drag (one finger or the mouse); elsewhere the map moves as usual. */
  drag(px, py, phase) {
    const h = this.tileAt(px, py), w = this.world();
    if (phase === 'cancel') { this.forget(); return true; }
    if (phase === 'start') {
      if (!h || !w.track.bitsAt(h.x, h.y)) return false;
      this.press = { x: h.x, y: h.y }; this.fixed = true;
    } else if (h && phase === 'move' && (h.x !== this.press.x || h.y !== this.press.y)) this.press = { ...this.press, x2: h.x, y2: h.y };
    this.replan(); if (phase === 'end') this.toPanel();
    return true;
  }
  tap(px, py) { const h = this.tileAt(px, py); if (!h) return; this.press = { x: h.x, y: h.y }; this.fixed = true; this.replan(); this.toPanel(); }
  /** A tap on a station it can do nothing with: its panel, where it can be made bigger (PLAN §130.3). */
  toPanel() {
    const p = this.press, own = p && p.x2 === undefined && this.world().stations.stationAt(p.x, p.y);
    if (own && this.plan?.why && !this.separate && !isYard(own.cls)) { this.forget(); this.onStation(own.id); }
  }

  /** The plan as the build bar shows it: status, price. */
  get result() {
    const p = this.plan; if (!p || !this.fixed) return null;
    return { status: p.why ? 'red' : 'green', cost: { total: p.why ? 0 : p.cost } };
  }

  build() {
    const r = this.world().builder.station(this.plan);
    this.forget();
    return r;
  }

  status() {
    const p = this.plan;
    if (!p) { const h = B.stnHint[this.cls]; return typeof h === 'string' ? h : h[this.world()?.stages.bulk() || 'both']; }
    if (p.why) return `<b class="red">${B.status.red}</b> ${B.placeWhy[p.why] || p.why}`;
    const w = this.world(), s = p.result, old = p.id && w.stations.list.get(p.id);
    const row = isYard(s.cls) && rowIndustry(w, this.press.x, this.press.y, s.cls);
    const served = row ? [row.name || T.rail.industry[row.type]] : catchment(w, s).villages.map(v => v.name);
    const what = old ? B.stnJoin[p.kind](old.name, sizeOf(s)) : B.stnNew(B.classes[s.cls], sizeOf(s));
    const serves = served.length ? B.serves(served.join(', ')) : B.servesNone;
    const go = this.fixed ? '' : ` <span class="cost">${B.stnPress}</span>`;
    return `<b class="green">${B.status.green}</b> ${what} ${p.relay ? `${B.relays[p.relay.lay.length ? 'longer' : 'level'](B.money(p.relayCost ?? 0))} ` : ''}${serves} <span class="cost"><b>${[`${B.cost.total} ${B.money(p.cost)}`, goodsList(p.bill || {})].filter(Boolean).join(' · ')}</b></span>${go}`;
  }

  /** The ghost: catchment, lanes (track, island, building), and the tile that stops it. */
  draw(ctx) {
    const w = this.world(), cam = this.cam(), p = this.plan;
    if (!w || !cam) return;
    if (!this.fixed) this.lit.draw(ctx, w, cam, this.cls, this.spec.separate);
    if (!p) return;
    const m = w.map;
    ctx.save(); ctx.lineWidth = Math.max(1, cam.vis);
    if (p.why) {
      if (p.at) { ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis); tileOutline(ctx, cam, p.at[0], p.at[1], STATUS_FILL.red, m); }
      ctx.restore(); return;
    }
    const s = p.result, c = isYard(s.cls) ? { rect: [0, 0, -1, -1], villages: [] } : catchment(w, s), st = w.stations;
    if (!isYard(s.cls)) drawRect(ctx, cam, m, c.rect, 'rgba(255, 240, 170, 0.9)', 'rgba(255, 240, 170, 0.08)');
    ctx.lineWidth = Math.max(1, cam.vis);
    for (const v of c.villages) drawRect(ctx, cam, m, [v.x, v.y, v.x + v.w - 1, v.y + v.h - 1], 'rgba(140, 210, 255, 0.9)', null);
    ctx.strokeStyle = STATUS_LINE.green;
    const fill = STATUS_FILL.green.replace(/[\d.]+\)$/, '0.3)');
    const Z = (p.relay ? p.relay.z : st.railZ(s)) * 2;      // the platforms lie at rail height
    if (p.relay) this.drawRelay(ctx, cam, p.relay, st.tiles(s));
    for (const o of s.tracks) for (let i = 0; i < s.len; i++) laneOutline(ctx, cam, s, o, i, fill, Z);
    for (const isl of layoutOf(s).islands) for (const [x, y] of st.tiles(s, isl)) tileOutline(ctx, cam, x, y, 'rgba(230, 220, 200, 0.35)', Z);
    const b = st.building(s);
    if (b) for (const [x, y] of b.tiles) tileOutline(ctx, cam, x, y, 'rgba(200, 120, 80, 0.4)', m);
    ctx.restore();
  }

  /** The track that is laid anew for it: amber beyond the platforms, red where it goes. */
  drawRelay(ctx, cam, r, own) {
    const mine = new Set(own.map(String)), was = ctx.strokeStyle, z = q => q.za + q.zb;
    ctx.strokeStyle = STATUS_LINE.amber;
    for (const q of [...r.keep, ...r.lay]) if (!mine.has(`${q.x},${q.y}`)) tileOutline(ctx, cam, q.x, q.y, STATUS_FILL.amber.replace(/[\d.]+\)$/, '0.25)'), z(q));
    ctx.strokeStyle = STATUS_LINE.red; const laid = new Set([...r.keep, ...r.lay].map(q => `${q.x},${q.y}`));
    for (const q of r.lift) if (!laid.has(`${q.x},${q.y}`)) tileOutline(ctx, cam, q.x, q.y, null, this.world().track.pieceZ(q.x, q.y, q.p)[0] * 2);
    ctx.strokeStyle = was;
  }

  forget() { this.press = null; this.plan = null; this.fixed = false; }
}

/** A station's catchment and the villages in it (while its panel is open). */
export function drawCatchment(ctx, cam, w, s) {
  if (!s || !cam || cam.isMap || isYard(s.cls)) return;
  const c = catchment(w, s);
  ctx.save(); ctx.lineWidth = Math.max(1, cam.vis);
  drawRect(ctx, cam, w.map, c.rect, 'rgba(255, 240, 170, 0.9)', 'rgba(255, 240, 170, 0.06)');
  for (const v of c.villages) drawRect(ctx, cam, w.map, [v.x, v.y, v.x + v.w - 1, v.y + v.h - 1], 'rgba(140, 210, 255, 0.9)', null);
  ctx.restore();
}

/** A dashed rectangle of tiles on the land. */
function drawRect(ctx, cam, m, [x0, y0, x1, y1], line, fill) {
  const land = (x, y) => m.corner(Math.min(x, m.w), Math.min(y, m.h)) * 8;
  const pts = [[x0, y0], [x1 + 1, y0], [x1 + 1, y1 + 1], [x0, y1 + 1]].map(([x, y]) => toScreen(cam, x * TILE, y * TILE, land(x, y)));
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  pxLine(ctx, pts, line, 2, { closed: true, dash: [8, 6] });
}
