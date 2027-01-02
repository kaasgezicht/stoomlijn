// Measuring performance while playing (PLAN §132.2): started in Settings, a red dot with the time on the screen, and when that is tapped one page with the outcome in
// a line and one file to share or save. Nothing is sent by itself.
import { T } from './strings.js';
import { VERSION } from '../core/version.js';
import { pack } from '../core/compress.js';
import { download } from '../core/session.js';
import { verdict, counted } from '../core/perfread.js';

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, MOST = 300;

export function createMeasure({ perf, session, settings, onDone }) {
  const dot = document.createElement('button'); dot.id = 'measure'; dot.hidden = true; dot.title = T.perf.stopTip; dot.setAttribute('aria-label', T.perf.stopTip); dot.innerHTML = '<i></i><b></b>'; document.getElementById('zoom').prepend(dot);
  const time = dot.querySelector('b'); let data = null, shown = '', told = 0;

  function about() {
    const { screen, world, wv } = session, { intro, lesson, guide, ...set } = settings;
    return { version: VERSION, when: new Date().toISOString(), device: { ua: navigator.userAgent, screen: [screen.W, screen.H, screen.k], dpr: devicePixelRatio, cores: navigator.hardwareConcurrency ?? null, memory: navigator.deviceMemory ?? null },
      settings: set, sunny: !!wv?.sunny, world: world ? { size: world.map.w, tick: world.tick, trains: world.trains.list.size } : null };
  }
  function start() { data = null; shown = ''; perf.start(); dot.hidden = false; tick(); }
  function stop() { if (!perf.on) return; perf.stop(); data = perf.data(about()); dot.hidden = true; onDone(); }
  dot.onclick = stop;

  /** Once a picture: the time beside the dot, and now and then how much memory is in use. */
  function tick() {
    const t = clock(Math.min(MOST, perf.seconds)); if (t !== shown) { shown = t; time.textContent = t; if (told++ % 2 === 0 && performance.memory) perf.remember(Math.round(performance.memory.usedJSHeapSize / 1048576)); }
  }
  const name = end => `stoomlijn-performance-${data.when.slice(0, 16).replace(/[:T]/g, '')}.${end}`;
  const whole = withSave => (withSave && session.world ? { ...data, camera: session.camera(), save: session.saveData() } : data);
  const asText = withSave => new File([JSON.stringify(whole(withSave))], name('txt'), { type: 'text/plain' });      // browsers share text, not files they do not know
  const canShare = () => { try { return !!navigator.canShare?.({ files: [new File(['{}'], name('txt'), { type: 'text/plain' })] }); } catch { return false; } };

  return {
    start, stop, tick,
    get data() { return data; },
    /** What stands in Settings. */
    html: inGame => `<h3 class="gold">${T.perf.title}</h3><p class="snug">${perf.on ? T.perf.running : inGame ? T.perf.about : T.perf.gameFirst}</p>${perf.on ? `<button data-act="p:stop">${T.perf.stop}</button>` : inGame ? `<button data-act="p:start">${T.perf.start}</button>` : ''}${data && !perf.on ? `<button data-act="p:show">${T.perf.show}</button>` : ''}`,
    /** The page after it. */
    page() {
      const v = verdict(data), P = T.perf, t = data.pictures.t;
      return `<h2>${P.title}</h2><p class="snug verdict">${v ? P.verdict(v) : P.little}</p>${v ? `<p class="snug">${P.measure} ${P.length(clock((t[t.length - 1] - t[0]) / 1000), counted(data).length)}</p>` : ''}
        <label class="row sw"><input type="checkbox" data-f="withsave"> ${P.withSave}</label>
        ${canShare() ? `<button data-act="p:share" class="big">${P.share}</button>` : ''}<button data-act="p:save"${canShare() ? '' : ' class="big"'}>${P.save}</button>
        <p class="snug">${P.inside}</p><p class="snug">${P.never}</p>
        <div class="pair"><button data-act="p:start">${P.again}</button><button data-act="close">${P.back}</button></div>`;
    },
    /** how: 'share' or 'save'. True when the file went out. */
    async send(how, withSave) {
      if (how === 'share') { try { await navigator.share({ files: [asText(withSave)], title: T.perf.title }); return true; } catch (e) { if (e.name === 'AbortError') return false; throw e; } }
      download(await pack(whole(withSave)), name('stoomperf')); return true;
    },
  };
}
