// The driver's cab (V4, PLAN §67): shown instead of the build bar while the player drives a train (sim/rail/driving.js). A
// speedometer with the limit in red, two levers (steam, brake: tap or drag), the way at the next switch, forwards and
// backwards, past a red signal that holds the train (PLAN §92), the whistle, "Hand back", and what comes: the limit, the signal, the station. The view follows the train;
// dragging the map looks round, the next touch of a lever brings the view back.
// Keys: W/S or up/down steam and brake on one line, A/D or left/right the way, R backwards, P past the signal, H whistle, Escape hands back.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { REG, BRAKE } from '../sim/rail/driving.js';
import { SIGHT_KMH } from '../sim/rail/trains.js';
import { STOCK } from '../sim/data.js';
import { pixels } from './pixelart.js';

const D = T.drive, KEYS = { w: 'up', ArrowUp: 'up', s: 'down', ArrowDown: 'down', a: 'left', ArrowLeft: 'left', d: 'right', ArrowRight: 'right', r: 'reverse', p: 'pass', h: 'whistle', Escape: 'giveBack' };
const WAYS = [['left', 'wayLeft', -1], ['ahead', 'wayAhead', 0], ['right', 'wayRight', 1]];

/** The speedometer as a grid of colours, 52 x 52: 0 to max over three quarters of a turn, red from the limit on. */
export function dial(kmh, limit, max) {
  const n = 52, m = n / 2, g = Array.from({ length: n }, () => Array(n).fill('.')), at = v => (0.75 + 1.5 * Math.min(1, v / max)) * Math.PI;
  const dot = (x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < n && y < n) g[y][x] = c; }, ray = (a, r0, r1, c) => { for (let r = r0; r <= r1; r += 0.5) dot(m + Math.cos(a) * r, m + Math.sin(a) * r, c); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x + 0.5 - m, dy = y + 0.5 - m, r = Math.hypot(dx, dy); if (r > 26) continue;
    const v = (((Math.atan2(dy, dx) - 0.75 * Math.PI + 4 * Math.PI) % (2 * Math.PI)) / (1.5 * Math.PI)) * max;      // the speed this spot stands for
    g[y][x] = r > 25 ? 'k' : r > 22 ? (dx + dy < -8 ? 'y' : dx + dy > 14 ? 'B' : 'b') : r > 21 ? 'O' : r > 18.4 && v > limit && v <= max ? 'r' : dx + dy < -24 ? 'c' : 'w';
  }
  for (let v = 0; v <= max; v += 10) ray(at(v), v % 20 ? 17.5 : 15, 20.5, v > limit ? 'R' : 'd');
  const a = at(kmh), nx = Math.cos(a + Math.PI / 2) * 0.6, ny = Math.sin(a + Math.PI / 2) * 0.6;
  for (let r = -5; r <= 18; r += 0.5) for (const s of r < 9 ? [-1, 1] : [0]) dot(m + Math.cos(a) * r + nx * s, m + Math.sin(a) * r + ny * s, 'k');
  for (let y = -3; y < 3; y++) for (let x = -3; x < 3; x++) if (Math.hypot(x + 0.5, y + 0.5) < 3) dot(m + x, m + y, x + y < -2 ? 'y' : 'b');
  return g;
}

export function createCab({ getWorld, getCam, trains, notice, onTake = () => {}, onWhistle = () => {} }) {
  const el = document.createElement('div'); el.id = 'cab'; el.hidden = true;
  const lever = (k, n, name, tip) => `<div class="lever ${k}" data-lever="${k}" role="slider" tabindex="0" aria-label="${name}" aria-valuemin="0" aria-valuemax="${n}" title="${tip}"><span class="slot">${'<i></i>'.repeat(n + 1)}<b></b></span><small>${name}</small></div>`;
  const key = (k, icon, tip, label = '') => `<button data-cab="${k}" title="${tip}" aria-label="${tip}">${ICONS[icon]}${label ? `<span>${label}</span>` : ''}</button>`;
  const big = (k, icon, tip, name, sub = '') => `<button data-cab="${k}" title="${tip}">${ICONS[icon]}<span><b>${name}</b><small>${sub}</small></span></button>`;
  el.innerHTML = `<p class="say"></p><p class="ahead"></p><div class="big">${big('reverse', 'round', D.reverseTip, D.reverse)}${big('pass', 'sigStop', D.passTip, D.pass, D.passSub(SIGHT_KMH))}</div><div class="desk"><div class="dial"><canvas width="52" height="52"></canvas><b></b></div>
    <div class="keys">${WAYS.map(([k, icon]) => key(k, icon, D[k])).join('')}${key('whistle', 'whistle', D.whistle)}${key('giveBack', 'handBack', D.giveBack)}</div>
    ${lever('reg', REG, D.steam, D.steamTip)}${lever('brake', BRAKE, D.brake, D.brakeTip)}</div>`;
  document.body.append(el);
  new ResizeObserver(() => document.documentElement.style.setProperty('--cab', `${el.offsetHeight}px`)).observe(el);
  const $ = s => el.querySelector(s), ctx = $('canvas').getContext('2d'), say = $('.say'), ahead = $('.ahead'), num = $('.dial b');
  let id = 0, drawn = '', last = 0, view = null;
  const train = () => { const w = getWorld(), tr = w?.trains.list.get(id); return tr?.drive ? tr : null; };
  const back = () => { if (id) trains.follow(id); };
  const put = (e, h) => { if (e.shown !== h) { e.shown = h; e.innerHTML = h; } };

  /** Begin to drive train n: the view goes to it. */
  function take(n) {
    const w = getWorld(), tr = w?.trains.list.get(n); if (!tr) return;
    onTake(); w.driving.take(tr); trains.open(null); notice(matchMedia('(pointer: coarse)').matches ? D.hintTouch : D.hint, 9000); update(performance.now(), true);
  }
  function giveBack() { const tr = train(); if (!tr) return; getWorld().driving.give(tr); notice((getWorld().orders.idle(tr) ? D.givenIdle : D.given)(tr.name)); update(performance.now(), true); }

  const set = (tr, k, n) => { getWorld().driving.set(tr, k, n); if (k === 'reg' && n > 0) getWorld().driving.set(tr, 'brake', 0); if (k === 'brake' && n > 0) getWorld().driving.set(tr, 'reg', 0); back(); levers(tr); };      // one hand: steam lets the brake off, the brake shuts the steam
  function act(k) {
    const w = getWorld(), tr = train(); if (!tr) return; const d = tr.drive, way = WAYS.find(o => o[0] === k);
    if (way) { const why = w.driving.choose(tr, way[2]); if (why) notice(D.why[why]); back(); }
    else if (k === 'up') { if (d.brake) set(tr, 'brake', d.brake - 1); else set(tr, 'reg', d.reg + 1); }
    else if (k === 'down') { if (d.reg) set(tr, 'reg', d.reg - 1); else set(tr, 'brake', d.brake + 1); }
    else if (k === 'reverse') { w.driving.reverse(tr); back(); }
    else if (k === 'pass') { if (w.driving.pass(tr) && !d.reg) set(tr, 'reg', 1); back(); }
    else if (k === 'whistle') onWhistle(tr.id);
    else if (k === 'giveBack') giveBack();
    update(performance.now(), true);
  }
  el.addEventListener('click', e => { const b = e.target.closest('[data-cab]'); if (b && !b.disabled) act(b.dataset.cab); });
  for (const l of el.querySelectorAll('.lever')) {
    const k = l.dataset.lever, n = k === 'reg' ? REG : BRAKE; let on = false;
    const to = e => { const tr = train(), r = l.querySelector('.slot').getBoundingClientRect(); if (tr) set(tr, k, Math.max(0, Math.min(n, Math.round((r.bottom - 12 - e.clientY) / (r.height - 24) * n)))); };
    l.addEventListener('pointerdown', e => { on = true; l.setPointerCapture(e.pointerId); to(e); e.preventDefault(); });
    l.addEventListener('pointermove', e => { if (on) to(e); });
    for (const ev of ['pointerup', 'pointercancel']) l.addEventListener(ev, () => { on = false; });
  }
  function levers(tr) { for (const [k, n] of [['reg', REG], ['brake', BRAKE]]) { const l = $(`.lever.${k}`), v = tr.drive[k]; if (l.v === v) continue; l.v = v; l.style.setProperty('--at', v / n); l.setAttribute('aria-valuenow', v); } }

  /** What is going on, in a few words. */
  function saying(w, tr, see) {
    const d = tr.drive, st = i => w.stations.list.get(i)?.name ?? '', need = w.driving.brakingTiles(tr);
    if (d.turn && !(tr.v > 0)) return D.shutting; if (d.turn) return `<b class="gold">${D.turning}</b>`;
    if (tr.load) return D.loading(st(tr.load));
    if (tr.wait > 0) return tr.station ? D.doors(st(tr.station), w.passengers.exchange(tr.id)) : D.filling;
    if (tr.broke > 0) return D.broke;
    if ((d.pass || d.sight) && (!d.guard || d.guard === 'sight')) return `<b class="gold">${(d.pass ? D.passing : D.sight)(SIGHT_KMH)}</b>`;
    if (!(tr.v > 0) && w.driving.heldBy(tr, see)) return `<b class="red">${D.held}</b>`;
    if (view.traffic.back) return `<b class="gold">${D.backFree}</b>`;
    if (view.traffic.ahead && (d.guard === 'train' || (tr.v === 0 && d.reg && tr.behind))) { const o = view.traffic.ahead, m = Math.round(o.at * 1.6); return `<b class="red">${D.guard.ahead(w.trains.list.get(o.id).name, m ? D.tiles(o.at) : '', o.stands)}</b>`; }
    if (d.guard && (tr.v > 0 || d.reg)) return `<b class="red">${D.guard[d.guard] || D.guard.limit}</b>`;
    if (tr.v === 0) return tr.station && d.since < 1 ? D.ready : see.station && see.station.at < tr.len + 6 ? D.creep(st(see.station.id)) : D.standing;
    if (see.station && see.station.at < need + 5) return see.station.at < need - 1 ? D.past(st(see.station.id)) : `<b class="gold">${D.stopNow(st(see.station.id))}</b>`;
    return tr.flip ? D.backwards : D.forwards;
  }
  function update(now, fresh = false) {
    const w = getWorld(), tr = w?.driving.current; el.hidden = !tr; document.body.classList.toggle('driving', !!tr);
    if (!tr) { id = 0; return; }
    if (tr.id !== id) { id = tr.id; back(); const cam = getCam(); if (cam && (cam.isMap || cam.zoom > 1)) { const h = tr.path[tr.path.length - 1]; cam.lookAtTile(h.x + 0.5, h.y + 0.5, 1); cam.moved = true; } }
    levers(tr);
    if (fresh || now - last > 200) {
      last = now; view = w.driving.look(tr); view.traffic = w.driving.traffic(tr, view); const t = n => D.tiles(Math.max(0, Math.round(n)));
      put(say, saying(w, tr, view));
      put(ahead, [[view.limit, 'limit', () => D.limit(Math.round(view.limit.kmh), t(view.limit.at))], [view.signal, view.signal?.go ? 'sigGo' : 'sigStop', () => D.signal(view.signal.go, t(view.signal.at))],
        [view.station, 'station', () => `${w.stations.list.get(view.station.id)?.name ?? ''} ${t(view.station.at)}`], [!(view.limit && view.station) && view.end, view.end?.back ? 'sigStop' : 'buffer', () => (view.end.back ? D.oneWay : D.end)(t(view.end.at))]].filter(o => o[0]).slice(0, 3).map(([, icon, text]) => `<span>${ICONS[icon]}${text()}</span>`).join('') || `<span>${D.clear}</span>`);
      for (const [k, , dir] of WAYS) { const b = $(`[data-cab="${k}"]`), can = !!view.sw?.ways.some(o => o.dir === dir); b.disabled = !can; b.classList.toggle('on', can && view.sw.dir === dir); const o = can && view.traffic.ways.get(dir); b.classList.toggle('taken', !!o); b.title = o ? D.taken(w.trains.list.get(o).name) : D[k]; }
      const rev = $('[data-cab="reverse"]'), held = !!w.driving.heldBy(tr, view); rev.classList.toggle('on', tr.drive.turn || view.traffic.back); put(rev.querySelector('small'), tr.drive.turn ? D.keep : D.heading(tr.flip)); el.classList.toggle('held', held); $('[data-cab="pass"]').hidden = !held;
    }
    const kmh = Math.round(w.trains.speedKmh(tr)), limit = Math.round(view.here), max = Math.ceil(STOCK.locos[tr.loco].vmax / 20) * 20 + (STOCK.locos[tr.loco].vmax % 20 ? 0 : 20), k = [kmh, limit, max].join();
    if (k !== drawn) { drawn = k; pixels(ctx, dial(kmh, limit, max)); num.textContent = kmh; }
  }
  return {
    el, take, giveBack, update, get id() { return id; },
    /** A key while driving: true if it is the cab's (only: just ask). */
    key(e, only = false) { const k = id && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input,textarea,select') && (KEYS[e.key] || KEYS[e.key.toLowerCase?.()]); if (k && !only) act(k); return !!k; },
  };
}
