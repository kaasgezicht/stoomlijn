// The game as an app (PLAN §65): starts the service worker (sw.js) that keeps the game for playing without a network, has
// it store a new version before the player hears of it, and holds on to the browser's offer to install.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);          // while building, files change without a stamp: ?sw=1 turns it on there
const wanted = 'serviceWorker' in navigator && (!LOCAL || new URLSearchParams(location.search).has('sw'));

/** Resolves when the game is stored on this device; false when it can't be. */
export const stored = !wanted ? Promise.resolve(false) : new Promise(done => {
  const go = () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then(() => done(true), () => done(false));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });        // after the game's own files
});

let failed = 0;
/** Has version `v` stored. True: a reload brings it. False: not all of it is online yet, or the network fell away; ask again later. */
export async function prepare(v) {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return true;                                                        // no worker: a reload asks the network
  const res = await new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(e.data); sw.postMessage('update', [c.port2]); setTimeout(() => ok({ error: 'no answer' }), 120000); });
  if (res.v === v) { failed = 0; return true; }
  if (++failed < 3) return false;
  await (await navigator.serviceWorker.getRegistration())?.unregister();       // it can't be stored here (a full disk): then without a worker, never stuck on an old version
  return true;
}

let offer = null; const listeners = new Set(), tell = () => listeners.forEach(f => f());
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; tell(); });
addEventListener('appinstalled', () => { offer = null; tell(); });

/** The browser's offer: the menu shows Install while there is one. */
export const installing = {
  get ready() { return !!offer; },
  onChange(f) { listeners.add(f); },
  async ask() { const e = offer; offer = null; if (e) await e.prompt(); tell(); },        // an offer counts once
};
