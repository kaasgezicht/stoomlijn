// Version stamp for GitHub Pages, which lets browsers keep old files.
// Writes into index.html (between the stamp markers):
//   <meta name="version">  and an import map giving every game module a
//   ?v=<content hash>, so a changed file gets a new URL and nothing stale loads (data/*.json too).
// The version also covers atlas/* and sounds/* (loaded with ?v=<version>). Also stamps the style sheets and writes version.json (checked by core/version.js)
// and files.json: every file the game needs with its hash, which sw.js stores for playing without a network (PLAN §65). The music (sounds/music/)
// is left out: it is fetched when it is played, by the hash in data/music.json (PLAN §104).
//   node tools/stamp.js          update
//   node tools/stamp.js --check  exit 1 if index.html is out of date
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const SKIP = new Set(['tools', 'tests', 'demo', 'node_modules', 'shots', '.git']);
/** Files with a plain address, no stamp. */
const LOOSE = ['fonts/jersey10.woff2', 'manifest.json', 'demo/ashby.html', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/tab-32.png'];
const hash = buf => createHash('sha1').update(buf).digest('hex').slice(0, 8);

function modules(dir = ROOT, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (!SKIP.has(name)) modules(p, out); }
    else if (p === join(ROOT, 'sw.js')) continue;                // the service worker: its own address, no stamp
    else if (name.endsWith('.js') || (name.endsWith('.json') && relative(ROOT, dir) === 'data')) out.push(p);
  }
  return out;
}

export function stamp() {
  const imports = {};
  const all = createHash('sha1');
  for (const p of modules()) {
    const rel = './' + relative(ROOT, p).split('\\').join('/');
    const h = hash(readFileSync(p));
    imports[rel] = `${rel}?v=${h}`;
    all.update(rel + h);
  }
  for (const d of ['atlas', 'sounds', 'fonts']) {                // loaded with ?v=<version>
    const dir = join(ROOT, d);
    if (existsSync(dir)) for (const f of readdirSync(dir).sort()) if (statSync(join(dir, f)).isFile()) all.update(f + hash(readFileSync(join(dir, f))));
  }
  for (const f of LOOSE) all.update(f + hash(readFileSync(join(ROOT, f))));
  const sheets = ['style.css', 'ui/skin.css'].map(f => [f, hash(readFileSync(join(ROOT, f)))]);
  for (const [f, v] of sheets) all.update(f + v);
  const version = all.digest('hex').slice(0, 10);

  const idxPath = join(ROOT, 'index.html');
  const old = readFileSync(idxPath, 'utf8');
  const block = `<!-- stamp:start (written by tools/stamp.js; do not edit by hand) -->
<meta name="version" content="${version}">
<script type="importmap">
${JSON.stringify({ imports }, null, 1)}
</script>
<!-- stamp:end -->`;
  let html = old.replace(/<!-- stamp:start[\s\S]*?<!-- stamp:end -->/, block);
  for (const [f, v] of sheets) html = html.replace(new RegExp(`href="${f.replace('.', '\\.')}(\\?v=[0-9a-f]+)?"`), `href="${f}?v=${v}"`);
  const verPath = join(ROOT, 'version.json');
  const verJson = JSON.stringify({ v: version }) + '\n';
  // what a version is made of, at the addresses the page asks for
  const files = { 'index.html': hash(html) }, add = (f, q = '') => { files[f + q] = hash(readFileSync(join(ROOT, f))); };
  for (const u of Object.values(imports)) files[u.slice(2)] = u.split('?v=')[1];
  for (const [f, v] of sheets) add(f, `?v=${v}`);
  for (const d of ['atlas', 'sounds']) for (const f of readdirSync(join(ROOT, d)).sort()) if (/\.(json|png|mp3)$/.test(f)) add(`${d}/${f}`, `?v=${version}`);
  for (const f of LOOSE) add(f);
  const listPath = join(ROOT, 'files.json'), listJson = JSON.stringify({ v: version, files }, null, 0).replace(/,"/g, ',\n"') + '\n';
  const changed = html !== old || [[verPath, verJson], [listPath, listJson]].some(([p, t]) => !existsSync(p) || readFileSync(p, 'utf8') !== t);
  return { version, html, verJson, listJson, idxPath, verPath, listPath, files, changed };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = stamp();
  if (process.argv.includes('--check')) {
    if (s.changed) { console.error('index.html stamp is out of date: run node tools/stamp.js'); process.exit(1); }
  } else {
    writeFileSync(s.idxPath, s.html);
    writeFileSync(s.verPath, s.verJson); writeFileSync(s.listPath, s.listJson);
    console.log(`version ${s.version}`);
  }
}
