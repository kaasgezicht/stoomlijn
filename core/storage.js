// Saves in the browser's IndexedDB (localStorage is far too small for big maps).
// Each record: { id, meta: { name, seed, size, tick, savedAt, version, thumb }, data: gzipped save bytes }.
const DB = 'stoomlijn', STORE = 'saves';
let dbp = null;

function db() {
  if (!dbp) dbp = new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(new Error('the browser refused storage (private mode or full disk?)'));
  });
  return dbp;
}

function req(mode, fn) {
  return db().then(d => new Promise((ok, fail) => {
    const tx = d.transaction(STORE, mode), r = fn(tx.objectStore(STORE));
    tx.oncomplete = () => ok(r?.result);
    tx.onerror = () => fail(tx.error || new Error('storage error'));
  }));
}

export const putSave = (id, meta, data) => req('readwrite', s => s.put({ id, meta, data }));
export const getSave = id => req('readonly', s => s.get(id));
export const deleteSave = id => req('readwrite', s => s.delete(id));

/** All saves' ids and metadata, newest first (without loading their data). */
export async function listSaves() {
  const all = await req('readonly', s => s.getAll());
  return (all || []).map(r => ({ id: r.id, meta: r.meta })).sort((a, b) => (b.meta.savedAt || 0) - (a.meta.savedAt || 0));
}
