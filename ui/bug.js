// The bug button and the crash notice. A bug report is one file with everything needed
// to see the exact moment again: the save, the camera, a picture of the screen, a note,
// the version, the device and recent errors. Importing the file (menu → Import) loads it.
import { T } from './strings.js';
import { VERSION } from '../core/version.js';
import { pack } from '../core/compress.js';
import { download, slug } from '../core/session.js';

const errors = [];                    // recent errors, kept for reports

export async function bugReport(session, note = '', error = null) {
  const rep = {
    format: 'stoomlijn-bug', v: 1, version: VERSION, when: new Date().toISOString(), note,
    error: error ? String(error.stack || error.message || error) : null, errors: errors.slice(-10),
    device: { ua: navigator.userAgent, screen: [session.screen.W, session.screen.H, session.screen.k], dpr: devicePixelRatio },
    camera: session.world ? session.camera() : null,
    save: session.world ? session.saveData() : null,
    picture: session.screen.canvas.toDataURL('image/png'),
  };
  const name = `stoomlijn-bug-${slug(note).slice(0, 24) || 'report'}-${rep.when.slice(0, 16).replace(/[:T]/g, '')}.stoombug`;
  download(await pack(rep), name);
  return rep;
}

/** Catch errors after start-up and show what happened, with a way to report it. */
export function installCrashHandler(session) {
  window.stoomCrash = true;           // the inline fallback in index.html stands down
  const box = document.getElementById('crash');
  let shown = false;
  const show = err => {
    errors.push(String(err?.stack || err?.message || err).slice(0, 2000));
    if (shown) return;
    shown = true;
    box.hidden = false;
    box.innerHTML = `<h3><i class="ico warn"></i>${T.crashTitle}</h3><p>${T.crashText}</p><pre></pre>
      <div class="row"><button data-c="report" class="main">${T.saveReport}</button><button data-c="reload">${T.reload}</button><button data-c="go">${T.keepGoing}</button></div>`;
    box.querySelector('pre').textContent = String(err?.stack || err?.message || err).split('\n').slice(0, 6).join('\n');
    box.onclick = e => {
      const c = e.target.dataset?.c;
      if (c === 'report') bugReport(session, 'crash', err).catch(() => {});
      else if (c === 'reload') location.reload();
      else if (c === 'go') { box.hidden = true; shown = false; }
    };
  };
  addEventListener('error', e => show(e.error || e.message));
  addEventListener('unhandledrejection', e => show(e.reason));
}
