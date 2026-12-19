// Release version and the "new version, reload" check.
// tools/stamp.js writes the version into index.html (<meta name="version">)
// and into version.json; GitHub Pages caches files for a while, so the game
// asks for version.json now and then, bypassing the cache.
export const VERSION = document.querySelector('meta[name="version"]')?.content || 'dev';

export function watchVersion(onNew, everyMs = 5 * 60 * 1000) {
  let told = false;
  async function check() {
    if (told || VERSION === 'dev') return;
    try {
      const r = await fetch('version.json', { cache: 'no-store' });
      if (!r.ok) return;
      const { v } = await r.json();
      if (v && v !== VERSION) { told = true; onNew(v); }
    } catch { /* offline: try again later */ }
  }
  setInterval(check, everyMs);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
