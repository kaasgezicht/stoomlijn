// The top bar (date, speed buttons), the debug overlay and notices.
import { T } from './strings.js';
import { dateOf, SPEEDS } from '../sim/clock.js';

const $ = (sel) => document.querySelector(sel);

export function createHud({ onSpeed }) {
  const bar = $('#hud');
  bar.innerHTML = `
    <span class="date" id="date"></span>
    <span class="speeds">${SPEEDS.map(s =>
      `<button data-speed="${s}" title="${T.speedTip(s)}">${s === 0 ? '❚❚' : s + '×'}</button>`).join('')}</span>
    <a class="demo" href="demo/ashby.html">${T.demo}</a>`;
  bar.addEventListener('click', e => {
    const b = e.target.closest('button[data-speed]');
    if (b) onSpeed(Number(b.dataset.speed));
  });
  const dbg = $('#debug'), note = $('#note');
  let noteUntil = 0;

  return {
    setSpeed(s) {
      for (const b of bar.querySelectorAll('button[data-speed]'))
        b.classList.toggle('on', Number(b.dataset.speed) === s);
    },
    update(world) {
      const d = dateOf(world.tick);
      const hh = String(d.hour).padStart(2, '0'), mm = String(d.minute).padStart(2, '0');
      $('#date').textContent = `${d.day + 1} ${T.months[d.month]} ${d.year} · ${hh}:${mm} · ${T.seasons[d.season]}`;
    },
    notice(text, ms = 2500) {
      note.textContent = text;
      note.hidden = false;
      noteUntil = performance.now() + ms;
    },
    tickNotice() { if (!note.hidden && performance.now() > noteUntil) note.hidden = true; },
    showDebug(on) { dbg.hidden = !on; },
    debug(lines) { if (!dbg.hidden) dbg.textContent = lines.join('\n'); },
    banner(text, button, onClick) {
      const b = $('#banner');
      b.innerHTML = `${text} <button>${button}</button>`;
      b.querySelector('button').onclick = onClick;
      b.hidden = false;
    },
  };
}
