// Loads a module tree inside a worker with the page's version stamps. Workers ignore the
// page's import map, so a plain import() would fetch every nested module without its ?v=
// and could run old cached code after an update. Here each module is fetched at its
// stamped URL and its relative imports are pointed at the (blob) URLs of its stamped
// dependencies. Worker-side modules must not use import.meta.url (a blob URL has no folder).
// This file itself has no imports, so the page can hand the worker its stamped URL.

const SPEC = /((?:import|export)\s[^'"`;]*?from\s*|import\s*\(\s*|import\s*)(['"])(\.{1,2}\/[^'"]+)\2/g;
// a JSON import's attribute: dropped once the .json has become a JS module (see below)
const JSON_ATTR = /(['"]blob:[^'"]+['"])\s*with\s*\{\s*type\s*:\s*['"]json['"]\s*\}/g;

/**
 * @param {string} entry  module path from the site root, e.g. './render/terrain.js'
 * @param {Record<string, string>} map  the import map's imports (path -> stamped path); {} = no stamps
 * @param {string} base  the site root URL
 * @returns {Promise<object>} the entry module's namespace
 */
export async function load(entry, map, base) {
  if (!map || !Object.keys(map).length) return import(new URL(entry, base).href);
  const urls = new Map();
  const get = rel => {
    if (!urls.has(rel)) urls.set(rel, (async () => {
      const res = await fetch(new URL(map[rel] || rel, base));
      if (!res.ok) throw new Error(`could not load ${rel} (${res.status})`);
      let src = await res.text();
      if (rel.endsWith('.json')) src = `export default ${JSON.stringify(JSON.parse(src))};`;
      const deps = new Map();
      for (const m of src.matchAll(SPEC)) {
        const dep = './' + new URL(m[3], new URL(rel, 'http://x/')).pathname.slice(1);
        if (!deps.has(m[3])) deps.set(m[3], await get(dep));
      }
      src = src.replace(SPEC, (all, head, q, spec) => `${head}${q}${deps.get(spec)}${q}`).replace(JSON_ATTR, '$1');
      return URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    })());
    return urls.get(rel);
  };
  return import(await get(entry));
}

/** Page side: what a worker needs to load `entry` stamped (send it in the init message). */
export function stampedInit(entry) {
  const el = typeof document !== 'undefined' && document.querySelector('script[type=importmap]');
  let map = {};
  try { map = el ? JSON.parse(el.textContent).imports || {} : {}; } catch { map = {}; }
  const base = new URL('./', document.baseURI).href;
  return { loader: new URL(map['./workers/load.js'] || './workers/load.js', base).href, entry, map, base };
}
