// Making a station longer or shorter by hand (F1, PLAN §2.3, §32): while a station's panel is open, a
// gold handle stands at each end. Drag one along the track: the ghost shows the tiles that come (green)
// or go (red) and the tile that stops it; the panel gives the price, with Build and Cancel. Mouse and one
// finger; a handle is easier to hit than it looks.
import { ICONS } from './icons.js';
import { pxDisc, pxBothWays } from '../render/marks.js';
import { T } from './strings.js';
import { TILE } from '../sim/map.js';
import { toScreen, tileOutline, laneOutline, STATUS_FILL, STATUS_LINE } from '../render/ghost.js';
import { layoutOf } from '../sim/rail/stations.js';
import { siteTiles } from '../sim/rail/stationsite.js';
import { isYard } from '../sim/rail/yardplan.js';
import { STATION_CLASSES } from '../sim/data.js';
import { frameOf, originOf, tilesLong, sizeOf, piecesFor } from '../sim/rail/lie.js';
import { carsLen } from '../sim/rail/trains.js';
import { goodsList } from './market.js';

const LIMIT = new Set(['tooLong', 'haltLong']);           // as long as its class allows
const E = T.stationEnds, B = T.build, GRAB = 26;                // screen px (canvas) round a handle

/** Why something about a station can't be, in words. */
export const whyText = k => E.why[k] || B.placeWhy[k] || B.reasons[k] || k;
/** Is it only money or goods that a plan is short of? */
export const short = p => ['money', 'wood', 'iron'].includes(p.why);
/** A plan's price: money and goods (red when they aren't there) or what comes back, and the part that is new track. */
export function priceHtml(p) {
  const price = p.cost < 0 ? E.back(B.money(-p.cost)) : [B.money(p.cost), goodsList(p.bill)].filter(Boolean).join(' · ');
  return `<b class="${short(p) ? 'red' : ''}">${price}</b>${p.track ? `<br><small>${E.track(p.pieces.length, B.money(p.track.cost.total))}${p.signalCost > 0 ? T.stationTracks.signals(B.money(p.signalCost)) : ''}</small>` : ''}`;
}

export class StationEnds {
  /** world, cam: getters; station: the station whose panel is open, or null. */
  constructor(world, cam, station) { this.world = world; this.cam = cam; this.station = station; this.forget(); }
  forget() { this.id = 0; this.end = 0; this.want = 0; this.plan = null; this.grab = null; }
  /** Plan again (a train may have moved, money come in, the station gone). */
  replan() {
    const s = this.station();
    if (!this.id) return;
    if (!s || s.id !== this.id) { this.forget(); return; }
    this.plan = this.world().builder.planResize(this.id, this.end, this.want);
  }

  /** The two handles: [{ end, x, y (screen), u: its direction }], at the ends of the planned station. */
  handles() {
    const w = this.world(), cam = this.cam(), s0 = this.station();
    if (!w || !cam || cam.isMap || !s0 || isYard(s0.cls)) return [];
    const s = this.plan?.result || s0, Z = w.stations.railZ(s0) * 2 + 3, f = frameOf(s), v = (Math.min(...s.tracks) + Math.max(...s.tracks)) / 2 * TILE;
    return [-1, 1].map(end => {
      const i = end > 0 ? f.L + 12 : -12, at = u => toScreen(cam, ...f.at(u, v), Z);
      const [x, y] = at(i), [x2, y2] = at(i + end * TILE); return { end, x, y, u: Math.atan2(y2 - y, x2 - x) };
    });
  }
  /** Move the map so both ends lie clear of the panel (below it on a phone, left of it elsewhere) and the build bar, if they don't. */
  reveal(panel) {
    const cam = this.cam(), hs = this.handles(), c = document.getElementById('game').getBoundingClientRect(); if (!hs.length || !c.width) return;
    const p = panel.getBoundingClientRect(), bar = document.getElementById('build').getBoundingClientRect(), k = cam.W / c.width, phone = innerWidth < 600;
    const x0 = 0, x1 = (phone ? c.right : p.left) - c.left, y0 = phone ? p.bottom - c.top : 90, y1 = (bar.height ? bar.top : c.bottom) - c.top, m = 24;
    if (hs.every(h => h.x / k > x0 + m && h.x / k < x1 - m && h.y / k > y0 + m && h.y / k < y1 - m)) return;
    cam.pan((hs[0].x + hs[1].x) / 2 - (x0 + x1) / 2 * k, (hs[0].y + hs[1].y) / 2 - (y0 + y1) / 2 * k);
  }
  /** How far along the station (in pieces of its track) a screen point lies, on the plane of its rails. */
  along(px, py) {
    const s = this.station(), [wx, wy] = this.cam().toWorld(px, py), Z = this.world().stations.railZ(s) * 2;
    const { A, P } = frameOf(s), g = wy + Z; return ((g + wx / 2) * A[0] + (g - wx / 2) * A[1]) / P;
  }

  /** A drag over the world: true if it is a handle's. */
  drag(px, py, phase) {
    if (phase === 'start') {
      const h = this.handles().map(q => ({ ...q, d: Math.hypot(q.x - px, q.y - py) })).sort((a, b) => a.d - b.d)[0];
      if (!h || h.d > Math.max(GRAB, 9 * this.cam().vis)) return false;
      const s = this.station();
      if (this.plan && this.end !== h.end) this.forget();             // one end at a time
      this.id = s.id; this.end = h.end; this.want = this.plan?.result.len ?? s.len; this.grab = { at: this.along(px, py), n: this.want };
      this.replan(); return true;
    }
    if (!this.grab) return false;
    if (!this.station() || phase === 'cancel') { this.forget(); return true; }
    if (phase === 'move') { const n = Math.max(0, Math.min(34, this.grab.n + Math.round(this.end * (this.along(px, py) - this.grab.at)))); if (n !== this.want) { this.want = n; this.replan(); } }
    if (phase === 'end') { this.grab = null; if (this.plan?.kind === 'same' && !this.plan.stop) this.forget(); else if (this.plan) this.want = Math.max(1, Math.min(this.want, this.plan.result.len + 1)); }
    return true;
  }
  /** One tile longer, at the end where there is room; at neither: the far end, with what stops it. False if its class allows no more. */
  longer() {
    const s = this.station(), b = this.world().builder, ps = [1, -1].map(end => ({ end, p: b.planResize(s.id, end, s.len + 1) })), to = ps.find(q => q.p?.kind === 'extend') || ps.find(q => q.p?.stop && !LIMIT.has(q.p.stop.why));
    this.forget(); if (!to || LIMIT.has(to.p.stop?.why)) return false;
    this.id = s.id; this.end = to.end; this.want = s.len + 1; this.replan(); return true;
  }
  /** The − and + of its length, and the other end. */
  step(d) { const s = this.station(); if (!this.plan) return; this.want = Math.max(1, Math.min(this.plan.result.len + d, piecesFor(s.axis, STATION_CLASSES[s.cls].maxLen) + 1)); this.replan(); if (this.plan?.kind === 'same' && !this.plan.stop) this.want = s.len; }
  other() { const n = Math.max(this.station().len + 1, this.want); this.end = -this.end; this.want = n; this.replan(); }
  /** Build what is planned: the station or { why }. */
  build() { const { id, end, plan } = this; this.forget(); return this.world().builder.resize(id, end, plan.result.len); }

  /** The panel's part about its length. */
  html() {
    this.replan();
    const w = this.world(), s = this.station(), p = this.plan;
    const r = p?.result || s, n = tilesLong(r), long = w.trains.all().filter(t => t.orders.some(o => !o.via && o.id === s.id) && carsLen(t.loco, t.wagons) > n).map(t => t.name);
    const warn = long.length ? `<p class="warn"><small>${E.tooShort(long)}</small></p>` : '';
    if (!p) return warn;
    const stop = p.stop ? `<p class="red"><small>${p.kind === 'same' ? '' : `${E.stops} `}${whyText(p.stop.why)}</small></p>` : '';
    const max = LIMIT.has(p.stop?.why) && p.kind !== 'shorten', up = max && w.builder.planUpgrade(s.id);
    return `<div class="sizer"><button data-act="endsLess" title="${E.less}" aria-label="${E.less}">−</button><b>${E.size(sizeOf(r))}</b><button data-act="endsMore" title="${E.more}" aria-label="${E.more}" ${p.stop && p.kind !== 'shorten' ? 'disabled' : ''}>+</button><button data-act="endsOther">${E.other}</button></div>
      <p class="live">${p.kind === 'same' ? '' : `${E.sizes(sizeOf(s), sizeOf(r))} ${priceHtml(p)}`}</p>${stop || `<p><small>${E.drag}</small></p>`}${up ? `<div class="acts"><button data-act="upgrade">${ICONS.up}${E.first(B.classes[up.result.cls])}</button></div>` : ''}${p.why ? `<p class="red"><small>${B.reasons[p.why] || p.why}</small></p>` : ''}${warn}
      <div class="acts"><button data-act="endsCancel">${E.cancel}</button>${p.kind === 'same' ? '' : `<button class="${short(p) ? 'dear' : 'go'}" data-act="endsBuild" ${p.why ? 'disabled' : ''}>${E.build}</button>`}</div>`;
  }

  /** The handles and the ghost. */
  draw(ctx) {
    const w = this.world(), cam = this.cam(), s = this.station(), hs = this.handles(); if (!hs.length) return;
    const p = this.plan, st = w.stations, Z = st.railZ(s) * 2;
    ctx.save(); ctx.lineWidth = Math.max(1, cam.vis);
    if (p) {
      const r = p.result, lanes = [...s.tracks, ...layoutOf(s).islands], k0 = q => originOf(q)[0];
      const longer = p.kind === 'extend', red = !!p.why, a = longer ? r : s, b = longer ? s : r, look = longer && !red ? 'green' : 'red';
      ctx.strokeStyle = STATUS_LINE[look];
      if (p.kind !== 'same') for (const o of lanes) for (let i = 0; i < a.len; i++) { const k = k0(a) + i; if (k < k0(b) || k >= k0(b) + b.len) laneOutline(ctx, cam, a, o, i, STATUS_FILL[look], Z); }
      if (longer) for (const [x, y] of siteTiles(r, r.site)) tileOutline(ctx, cam, x, y, 'rgba(200, 120, 80, 0.4)', Z);
      if (p.stop?.at) { ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis); tileOutline(ctx, cam, ...p.stop.at, null, Z); }
    }
    const R = Math.max(16, 8 * cam.vis);
    for (const h of hs) {
      pxDisc(ctx, h.x, h.y, R, p && p.end === h.end ? '#fff3c2' : '#ddb954'); pxBothWays(ctx, h.x, h.y, s.axis > 1 ? (s.axis === 3 ? '-' : '|') : Math.sin(h.u) * Math.cos(h.u) < 0, 2 * Math.max(1, Math.floor(R / 16)), '#26140c');
    }
    ctx.restore();
  }
}
