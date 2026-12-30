// "Add track" in a station's panel (F2a, PLAN §2.4, §33): one new track or two, on either side; the ghost
// shows the new tracks (green), island platforms, where the building goes and every tile in the way (red);
// the panel says what comes, the reasons and the price, with Build and Cancel. "Connect automatically" (on to
// begin with) leads the new tracks into the line; "Connect tracks" does that for tracks laid before (F2b, §34).
// "Upgrade" makes it the next class; "Terminus" lays a concourse at the end of the line, or takes it away (F2c, §35).
import { ICONS } from './icons.js';
import { pxDisc, pxLine, pxEdge, RED } from '../render/marks.js';
import { T } from './strings.js';
import { tileOutline, toScreen, pointWorld, STATUS_FILL, STATUS_LINE } from '../render/ghost.js';
import { laneTile } from '../sim/rail/stations.js';
import { PIECES } from '../sim/track/bits.js';
import { slanting, sizeOf, piecesFor } from '../sim/rail/lie.js';
import { siteTiles } from '../sim/rail/stationsite.js';
import { concTiles } from '../sim/rail/terminus.js';
import { STATION_CLASSES, GOALS } from '../sim/data.js';
import { GOAL } from '../sim/goals.js';
import { lackOf, buyButton } from './shopparts.js';
import { priceHtml, whyText, short } from './stationends.js';

const S = T.stationTracks, B = T.build;

export class StationTracks {
  constructor(world, station) { this.world = world; this.station = station; this.join = true; this.forget(); }
  forget() { this.id = 0; this.what = ''; this.dir = -1; this.n = 1; this.plan = null; }
  /** Open one of them: 'tracks' (away from the building to begin with), 'join', 'terminus' or 'upgrade'. */
  start(what) { const s = this.station(); if (!s) return; this.forget(); this.id = s.id; this.what = what; this.dir = -(s.site?.side || s.side); this.replan(); }
  replan() {
    const s = this.station(), b = this.world()?.builder; if (!this.id) return;
    if (!s || s.id !== this.id) { this.forget(); return; }
    this.plan = this.what === 'upgrade' ? b.planUpgrade(this.id) : this.what === 'join' ? b.planJoin(this.id) : this.what === 'terminus' ? b.planTerminus(this.id) : b.planTracks(this.id, this.dir, this.n, this.join);
    if (!this.plan) this.forget();
  }
  click(b) {
    if (b.dataset.tracks) this.n = Number(b.dataset.tracks); else if (b.dataset.side) this.dir = Number(b.dataset.side); else if (b.dataset.join) this.join = !this.join; else return false;
    this.replan(); return true;
  }
  /** Build it: the station or { why }. */
  build() { const { id, what, dir, n } = this, b = this.world().builder; this.forget(); return what === 'upgrade' ? b.upgrade(id) : what === 'join' ? b.join(id) : what === 'terminus' ? b.terminus(id) : b.addTracks(id, dir, n, this.join); }

  /** "Make it bigger" (PLAN §130.3): longer, more tracks, the next class; on each what it has and may have, what it costs, or why not. */
  growHtml() {
    const w = this.world(), s = this.station(), b = w.builder, c = STATION_CLASSES[s.cls], slant = slanting(s.axis), max = sizeOf({ ...s, len: piecesFor(s.axis, c.maxLen) });
    const up = b.planUpgrade(s.id), full = s.tracks.length >= c.tracks, ends = [1, -1].map(e => b.planResize(s.id, e, s.len + 1)), more = ends.find(p => p?.kind === 'extend'), atMax = s.len >= piecesFor(s.axis, c.maxLen), next = up && B.classes[up.result.cls];
    const card = (act, icon, name, has, note, off = false) => `<button class="card" data-act="${act}"${off ? ' disabled' : ''}>${ICONS[icon]}<b>${name}</b><small>${has}</small><small class="note">${note}</small></button>`;
    const from = p => S.from(B.money(p.cost)), first = up && !up.why?.startsWith('slant') ? S.upFirst(next) : S.most;
    return `<h4 class="tight">${S.grow}</h4><div class="grow">${card('longer', 'twoDirs', S.longer, S.ofMost(sizeOf(s), max), atMax ? first : more ? from(more) : S.stuck, atMax && first === S.most)}${
      card(full && first !== S.most ? 'upgrade' : 'addTrack', 'pieces', S.add, S.ofMost(s.tracks.length, slant ? 1 : c.tracks), slant && s.cls !== 'halt' ? S.slant : full ? first : S.choose, slant && s.cls !== 'halt' || full && first === S.most)}${
      up ? card('upgrade', 'up', S.upgrade, next, up.why?.startsWith('slant') ? S.slant : up.why?.endsWith('Locked') ? S.plans : from(up), !!up.why?.startsWith('slant')) : ''}</div>`;
  }
  /** The other buttons in the station's panel. */
  buttons() {
    const w = this.world(), s = this.station();
    return `${s.tracks.length > 1 && w.builder.planJoin(s.id) ? `<button class="ico2" data-act="joinTracks" title="${S.connectTip}">${ICONS.junction}<span>${S.connect}</span></button>` : ''}${s.conc || w.builder.planTerminus(s.id) ? `<button class="ico2" data-act="terminus" title="${s.conc ? S.openTip : S.terminusTip}">${ICONS.buffer}<span>${s.conc ? S.open : S.terminus}</span></button>` : ''}`;
  }
  /** The panel while it is open. */
  html() {
    this.replan(); const p = this.plan, s = this.station(), w = this.world(); if (!p) return '';
    const plans = p.why?.endsWith('Locked') && !w.upgrades.locked(p.result.cls) && w.upgrades.price(p.result.cls), dear = plans && lackOf(w, plans.money, plans.bill);
    const acts = `<div class="acts"><button data-act="tracksCancel">${S.cancel}</button>${plans ? buyButton(`upgrade:${p.result.cls}`, S.buyPlans(B.money(plans.money)), dear) : ''}<button class="${short(p) ? 'dear' : 'go'}" data-act="tracksBuild" ${p.why ? 'disabled' : ''}>${S.build}</button></div>`;
    const why = p.why ? `<p class="red"><small>${p.why === `${p.result.cls}Locked` ? S.locked(B.classes[p.result.cls], T.upgrades.goals.level(GOAL[GOALS.upgrades[p.result.cls].goal].need), w.upgrades.locked(p.result.cls)) : whyText(p.why)}</small></p>` : '';
    if (p.why === 'slantOneTrack' || p.why === 'slantClass') return `${why}<div class="acts"><button data-act="tracksCancel">${S.cancel}</button></div>`;
    if (this.what === 'upgrade') { const c = STATION_CLASSES[p.result.cls]; return `<p>${s.len >= piecesFor(s.axis, STATION_CLASSES[s.cls].maxLen) ? `${S.fullLen(B.classes[s.cls], STATION_CLASSES[s.cls].maxLen)} ` : ''}${S.becomes(B.classes[p.result.cls], c.tracks, c.maxLen, c.reach)}</p><p class="live">${priceHtml(p)}</p>${why}${acts}`; }
    if (this.what === 'join') return `<p>${this.joins(p)}</p><p class="live">${priceHtml(p)}</p>${why}${acts}`;
    if (this.what === 'terminus') return `<p>${p.off ? S.opens : `${S.closes}${p.result.site?.head ? ` ${S.across}` : ''}`}</p><p class="live">${priceHtml(p)}</p>${why}${acts}`;
    const side = d => S.sides[s.axis][d], on = (a, b) => (a === b ? 'on' : '');
    return `<div class="acts wrap">${[1, 2].map(n => `<button data-tracks="${n}" class="${on(n, this.n)}">${S.count(n)}</button>`).join('')}${[-1, 1].map(d => `<button data-side="${d}" class="${on(d, this.dir)}">${side(d)}</button>`).join('')}</div>
      <p>${!this.fits(p) ? '' : S.gives(this.n, p.islands.length)}</p><div class="acts wrap"><button data-join="1" class="${on(true, this.join)}" aria-pressed="${this.join}">${S.auto}</button></div><p>${this.join && !p.bad.length && this.fits(p) ? this.joins(p) : `<small>${this.join ? '' : S.join}</small>`}</p><p class="live">${priceHtml(p)}</p>${why}${acts}`;
  }

  /** Does its class allow the tracks of plan p? */
  fits(p) { return p.why !== 'tracksFull' && p.why !== 'haltOneTrack'; }
  /** What the connections of plan p do, and what they can't. */
  joins({ throat: t }) {
    if (!t) return `<small>${S.noLine}</small>`;
    const bad = [...new Set(t.bad.map(b => whyText(b.why)))].map(b => `<br><span class="warn">${S.notJoined} ${b}</span>`).join('');
    return `<small>${t.joined ? S.joined(t.pieces.length, t.signals.filter(g => g.kind).length) : ''}${bad}${t.short ? `<br><span class="warn">${S.short}</span>` : ''}</small>`;
  }

  draw(ctx, cam) {
    const p = this.plan, w = this.world(), s = this.station(); if (!p || !w || !s || !cam || cam.isMap || this.what === 'upgrade') return;
    const Z = w.stations.railZ(s) * 2, r = p.result, look = p.why ? 'red' : 'green';
    ctx.save(); ctx.lineWidth = Math.max(1, cam.vis); ctx.strokeStyle = STATUS_LINE[look];
    for (const [x, y] of p.tiles) tileOutline(ctx, cam, x, y, STATUS_FILL[look].replace(/[\d.]+\)$/, '0.35)'), Z);
    for (const o of p.islands) for (let i = 0; i < r.len; i++) tileOutline(ctx, cam, ...laneTile(r, o, i), 'rgba(230, 220, 200, 0.4)', Z);
    if (p.throat) this.drawThroat(ctx, cam, p.throat, look);
    if (this.what === 'terminus') for (const [x, y] of concTiles(p.off ? s : r)) tileOutline(ctx, cam, x, y, p.off ? STATUS_FILL.red : 'rgba(230, 220, 200, 0.5)', Z);
    if (this.what !== 'join') for (const [x, y] of siteTiles(r, r.site)) tileOutline(ctx, cam, x, y, 'rgba(200, 120, 80, 0.4)', Z);
    ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis);
    for (const { at } of [...p.bad, ...(p.throat?.bad || [])]) tileOutline(ctx, cam, ...at, STATUS_FILL.red, Z);
    ctx.restore();
  }
  /** The new switches' tracks as lines, and a dot where a signal comes. */
  drawThroat(ctx, cam, t, look) {
    const at = (x, y, s, z) => toScreen(cam, ...pointWorld(x, y, s, z)), w = Math.max(3, 4 * cam.vis);
    ctx.save();
    const lines = t.pieces.map(q => { const [a, b] = PIECES[q.p].sides; return [at(q.x, q.y, a, q.za), at(q.x, q.y, b, q.zb)]; });
    for (const l of lines) pxEdge(ctx, l, w); for (const l of lines) pxLine(ctx, l, STATUS_LINE[look], w);
    const z = t.pieces[0]?.za ?? 0; for (const g of t.signals) if (g.kind) pxDisc(ctx, ...at(g.x, g.y, g.s, z), Math.max(6, 3 * cam.vis), RED);
    ctx.restore();
  }
}
