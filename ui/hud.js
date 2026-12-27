// The top bar (cash: opens the Money panel; wood, iron and coal: a tap on one opens its panel, PLAN §117; speed buttons), the debug overlay
// and notices.
import { T } from './strings.js';
import { SPEEDS } from '../sim/clock.js';
import { barGoods } from './goodpanel.js';
import { ICONS } from './icons.js';

const $ = (sel) => document.querySelector(sel), FAST = SPEEDS.filter(s => s > 0);

export function createHud({ onSpeed, onZoom, onMenu, onMoney, onGood, onNote = () => {}, onClosed = () => {} }) {
  const bar = $('#hud'); let speed = 1, pace = 1;              // now, and when it runs
  bar.innerHTML = `
    <button class="menu" data-menu title="${T.menu}">${ICONS.menu}</button>
    <button class="cash" id="cash" data-money title="${T.fin.tip}" hidden></button>
    <button class="stores" id="stores" title="${T.good.tip}" hidden></button>
    <span class="speeds">${SPEEDS.map(s =>
      `<button data-speed="${s}" title="${T.speedTip(s)}">${s === 0 ? ICONS.pause : s + '×'}</button>`).join('')}</span>
    <span class="speeds two"><button data-play title="${T.playTip}"></button><button data-pace title="${T.paceTip}"></button></span>
`;
  // what hangs under the bar (panels, messages) starts where the bar and its brass edge end
  new ResizeObserver(() => document.documentElement.style.setProperty('--hud', `${Math.round(bar.getBoundingClientRect().height) + 4}px`)).observe(bar, { box: 'border-box' });
  new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${$('#build').offsetHeight}px`)).observe($('#build'));
  // zoom buttons for touch screens (and mice): bottom right
  const zb = $('#zoom');
  zb.innerHTML = `<button data-zoom="-1" title="${T.zoomIn}">${ICONS.plus}</button><button data-zoom="1" title="${T.zoomOut}">${ICONS.minus}</button>` +
    `<button data-zoom="map" title="${T.mapView}" aria-label="${T.map}">${ICONS.map}</button>`;
  zb.addEventListener('click', e => { const b = e.target.closest('button[data-zoom]'); if (b && onZoom) onZoom(b.dataset.zoom); });
  bar.addEventListener('click', e => {
    const b = e.target.closest('button[data-speed]');
    if (b) onSpeed(Number(b.dataset.speed));
    if (e.target.closest('[data-play]')) onSpeed(speed ? 0 : pace);                 // a narrow phone has two buttons for the four
    if (e.target.closest('[data-pace]')) onSpeed(speed ? FAST[(FAST.indexOf(pace) + 1) % FAST.length] : pace);
    if (e.target.closest('[data-menu]') && onMenu) onMenu();
    if (e.target.closest('[data-money]') && onMoney) onMoney();
    // one button, wide enough for a finger; which good: the one under it, or the nearest (by keys: the last one looked at)
    if (e.target.closest('#stores') && onGood) { const near = q => { const r = q.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - e.clientX); }; onGood(e.detail ? [...bar.querySelectorAll('[data-good]')].sort((a, b) => near(a) - near(b))[0]?.dataset.good : null); }
  });
  const dbg = $('#debug'), note = $('#note');
  let noteUntil = 0, noteTap = null, noteButton = null;
  note.addEventListener('click', e => { const f = e.target.closest('button') ? noteButton?.act : noteTap; note.hidden = true; onClosed(); if (f) f(); });

  return {
    setSpeed(s) {
      speed = s; if (s) pace = s;
      const play = bar.querySelector('[data-play]'), fast = bar.querySelector('[data-pace]');
      play.innerHTML = s ? ICONS.pause : ICONS.play; play.classList.toggle('on', !s); fast.textContent = `${pace}×`; fast.classList.toggle('on', !!s);
      for (const b of bar.querySelectorAll('button[data-speed]'))
        b.classList.toggle('on', Number(b.dataset.speed) === s);
    },
    update(world, show = true) {
      const cash = $('#cash'), c = show && world.money ? world.money.cash : null;
      if (c !== this.lastCash) {
        this.lastCash = c; cash.hidden = c === null;
        if (c !== null) { const brief = T.moneyBrief(c); cash.innerHTML = brief ? `<span class="full">${T.build.money(c)}</span><span class="brief">${brief}</span>` : T.build.money(c); cash.classList.toggle('neg', c < 0); }
      }
      const st = $('#stores'), goods = c === null ? '' : barGoods(world);
      if (goods !== this.lastGoods) { this.lastGoods = goods; st.hidden = !goods; st.innerHTML = goods; }
    },
    /** A line at the bottom for a while; onTap: what a tap on it does; button: { text, act } one more thing to tap in it; good: news, not a warning. A short note doesn't push away one that can be tapped. */
    notice(text, ms = 2500, onTap = null, good = false, button = null) {
      onNote(text, onTap, good);
      if (!onTap && noteTap && !note.hidden && performance.now() < noteUntil - 3000) return;
      noteTap = onTap; note.classList.toggle('tap', !!onTap); note.classList.toggle('good', good);
      note.textContent = text; noteButton = button; if (button) { const b = document.createElement('button'); b.className = 'go'; b.textContent = button.text; note.append(b); }
      note.hidden = false; document.documentElement.style.setProperty('--note', `${note.offsetHeight}px`);       // a panel on a phone makes room for it
      noteUntil = performance.now() + ms;
    },
    closeNotice() { note.hidden = true; },
    tickNotice() { if (!note.hidden && performance.now() > noteUntil) note.hidden = true; },
    showDebug(on) { dbg.hidden = !on; },
    get debugOn() { return !dbg.hidden; },
    debug(lines) { if (!dbg.hidden) dbg.textContent = lines.join('\n'); },
    banner(text, button, onClick) {
      const b = $('#banner');
      b.innerHTML = `${text} <button>${button}</button>`;
      b.querySelector('button').onclick = onClick;
      b.hidden = false;
    },
  };
}
