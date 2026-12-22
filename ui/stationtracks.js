// "Add track" in a station's panel (F2a, PLAN §2.4, §33): one new track or two, on either side; the ghost
// shows the new tracks (green), island platforms, where the building goes and every tile in the way (red);
// the panel says what comes, the reasons and the price, with Build and Cancel. "Upgrade" makes it the next class.
import { T } from './strings.js';
import { tileOutline, STATUS_FILL, STATUS_LINE } from '../render/ghost.js';
import { laneTile } from '../sim/rail/stations.js';
import { siteTiles } from '../sim/rail/stationsite.js';
import { STATION_CLASSES } from '../sim/data.js';
import { priceHtml, whyText } from './stationends.js';

const S = T.stationTracks, B = T.build;

export class StationTracks {
  constructor(world, station) { this.world = world; this.station = station; this.forget(); }
  forget() { this.id = 0; this.what = ''; this.dir = -1; this.n = 1; this.plan = null; }
  /** Open one of the two: 'tracks' (away from the building to begin with) or 'upgrade'. */
  start(what) { const s = this.station(); if (!s) return; this.forget(); this.id = s.id; this.what = what; this.dir = -(s.site?.side || s.side); this.replan(); }
  replan() {
    const s = this.station(), b = this.world()?.builder; if (!this.id) return;
    if (!s || s.id !== this.id) { this.forget(); return; }
    this.plan = this.what === 'upgrade' ? b.planUpgrade(this.id) : b.planTracks(this.id, this.dir, this.n);
    if (!this.plan) this.forget();
  }
  click(b) {
    if (b.dataset.tracks) this.n = Number(b.dataset.tracks); else if (b.dataset.side) this.dir = Number(b.dataset.side); else return false;
    this.replan(); return true;
  }
  /** Build it: the station or { why }. */
  build() { const { id, what, dir, n } = this, b = this.world().builder; this.forget(); return what === 'upgrade' ? b.upgrade(id) : b.addTracks(id, dir, n); }

  /** The buttons in the station's panel. */
  buttons() {
    const w = this.world(), s = this.station(), up = w.builder.planUpgrade(s.id);
    const full = s.tracks.length >= STATION_CLASSES[s.cls].tracks;
    return `<button data-act="addTrack" ${full ? `disabled title="${S.full}"` : `title="${S.addTip}"`}>${S.add}</button>${up ? `<button data-act="upgrade" title="${S.upgradeTip}">${S.upgrade}</button>` : ''}`;
  }
  /** The panel while it is open. */
  html() {
    this.replan(); const p = this.plan, s = this.station(); if (!p) return '';
    const acts = `<div class="acts"><button data-act="tracksCancel">${S.cancel}</button><button class="go" data-act="tracksBuild" ${p.why ? 'disabled' : ''}>${S.build}</button></div>`;
    const why = p.why ? `<p class="red"><small>${p.why === `${p.result.cls}Locked` ? S.locked(B.classes[p.result.cls], Math.floor(p.got), p.need) : whyText(p.why)}</small></p>` : '';
    if (this.what === 'upgrade') { const c = STATION_CLASSES[p.result.cls]; return `<p>${S.becomes(B.classes[p.result.cls], c.tracks, c.maxLen, c.reach)}</p><p class="live">${priceHtml(p)}</p>${why}${acts}`; }
    const side = d => S.sides[s.axis][d], on = (a, b) => (a === b ? 'on' : '');
    return `<div class="acts wrap">${[1, 2].map(n => `<button data-tracks="${n}" class="${on(n, this.n)}">${S.count(n)}</button>`).join('')}${[-1, 1].map(d => `<button data-side="${d}" class="${on(d, this.dir)}">${side(d)}</button>`).join('')}</div>
      <p>${p.why === 'tracksFull' || p.why === 'haltOneTrack' ? '' : `${S.gives(this.n, p.islands.length)} `}<small>${S.join}</small></p><p class="live">${priceHtml(p)}</p>${why}${acts}`;
  }

  draw(ctx, cam) {
    const p = this.plan, w = this.world(), s = this.station(); if (!p || !w || !s || !cam || cam.isMap || this.what !== 'tracks') return;
    const Z = w.stations.zAt(...laneTile(s, s.tracks[0], 0), s.axis) * 2, r = p.result, look = p.why ? 'red' : 'green';
    ctx.save(); ctx.lineWidth = Math.max(1, cam.vis); ctx.strokeStyle = STATUS_LINE[look];
    for (const [x, y] of p.tiles) tileOutline(ctx, cam, x, y, STATUS_FILL[look].replace(/[\d.]+\)$/, '0.35)'), Z);
    for (const o of p.islands) for (let i = 0; i < r.len; i++) tileOutline(ctx, cam, ...laneTile(r, o, i), 'rgba(230, 220, 200, 0.4)', Z);
    for (const [x, y] of siteTiles(r, r.site)) tileOutline(ctx, cam, x, y, 'rgba(200, 120, 80, 0.4)', Z);
    ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis);
    for (const { at } of p.bad) tileOutline(ctx, cam, ...at, STATUS_FILL.red, Z);
    ctx.restore();
  }
}
