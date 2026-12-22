// Release version and the "new version, reload" check.
// tools/stamp.js writes the version into index.html (<meta name="version">)
// and into version.json; GitHub Pages caches files for a while, so the game
// asks for version.json now and then, bypassing the cache.
import { stored, prepare } from './install.js';

export const VERSION = document.querySelector('meta[name="version"]')?.content || 'dev';

export function watchVersion(onNew, everyMs = 5 * 60 * 1000) {
  let told = false, busy = false;
  async function check() {
    if (told || busy || VERSION === 'dev') return;
    busy = true;
    try {
      const r = await fetch('version.json', { cache: 'no-store' });
      if (!r.ok) return;
      const { v } = await r.json();
      if (v && v !== VERSION && await prepare(v)) { told = true; onNew(v); }        // stored first, then told
    } catch { /* offline: try again later */ } finally { busy = false; }
  }
  stored.then(check);                      // at the start too: a stored game may be an old one
  setInterval(check, everyMs);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
