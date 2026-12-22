// The service worker (PLAN §65): keeps the files of a version together, so the game starts without a network and never
// runs half of one version and half of another. tools/stamp.js lists every file with a hash of its bytes in files.json.
//  - The page always comes from the newest version that is stored completely; what it asks for has its stamp in the
//    address, so an open game keeps getting its own version's files.
//  - A new version is stored first, every file checked against its hash; only then does the page hear of it
//    (core/install.js) and offer a reload. Files that did not change are taken over, not fetched again.
//  - version.json and files.json always come from the network. Saves are in IndexedDB: nothing here touches them.
const PREFIX = 'stoomlijn-', LIST = 'files.json', ROOT = new URL('./', self.location).href;
const at = path => new URL(path, ROOT).href;
let known = null;                                                            // names of the complete versions, newest first

async function versions() {
  if (known) return known;
  const names = (await caches.keys()).filter(n => n.startsWith(PREFIX)), whole = [];
  for (const n of names) if (await caches.match(at(LIST), { cacheName: n })) whole.unshift(n);        // the list goes in last: it marks a version as complete
  return (known = whole);
}

/** The bytes' hash as tools/stamp.js writes it. */
async function hashOf(res) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-1', await res.arrayBuffer()));
  return [...d.slice(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('');
}

let running = null;
/** Stores the version that is online now; the answer is its name. Tabs that ask at the same time share one download. */
const update = () => (running ||= store().finally(() => { running = null; }));

async function store() {
  const res = await fetch(at(LIST), { cache: 'no-store' });
  if (!res.ok) throw new Error(`${LIST}: ${res.status}`);
  const list = await res.clone().json(), name = PREFIX + list.v, have = await versions();
  if (have[0] === name) return list.v;
  await caches.delete(name); known = null;                                   // half stored, or an older version put back
  const old = (await versions())[0], before = old ? (await (await caches.match(at(LIST), { cacheName: old })).json()).files : {};
  const was = new Map(Object.entries(before).map(([url, h]) => [`${url.split('?')[0]} ${h}`, url])), cache = await caches.open(name);
  const one = async ([url, h]) => {
    const same = was.get(`${url.split('?')[0]} ${h}`);
    let r = same && await caches.match(at(same), { cacheName: old });
    for (const mode of url.includes('?v=') ? ['default', 'reload'] : ['reload', 'no-store']) {
      if (r) break;
      const got = await fetch(at(url), { cache: mode });
      if (got.ok && await hashOf(got.clone()) === h) r = got;                 // a server that still has the old file: not this version
    }
    if (!r) throw new Error(`${url} is not of version ${list.v}`);
    await cache.put(at(url), r);
  };
  try {
    const todo = Object.entries(list.files);
    await Promise.all(Array.from({ length: 8 }, async () => { while (todo.length) await one(todo.shift()); }));
    await cache.put(at(LIST), res);
  } catch (e) { await caches.delete(name); throw e; }
  known = null;
  for (const n of (await versions()).slice(2)) await caches.delete(n);       // the one before stays: a game may still be open on it
  known = null;
  return list.v;
}

async function answer(req) {
  const page = req.mode === 'navigate', url = new URL(req.url), home = url.href.split(/[?#]/)[0];
  const key = page ? (home === ROOT ? at('index.html') : home) : url.href;
  for (const cacheName of await versions()) { const r = await caches.match(key, { cacheName }); if (r) return r; }
  return fetch(req);
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(update()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  if (e.data === 'update') e.waitUntil(update().then(v => e.ports[0].postMessage({ v }), err => e.ports[0].postMessage({ error: String(err) })));
});
self.addEventListener('fetch', e => {
  const u = e.request.url;
  if (e.request.method !== 'GET' || !u.startsWith(ROOT) || u.startsWith(at('version.json')) || u.startsWith(at(LIST))) return;
  e.respondWith(answer(e.request));
});
