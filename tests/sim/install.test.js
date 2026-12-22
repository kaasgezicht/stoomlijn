// The game as an app (V2, PLAN §65): files.json names every file the game asks for, the manifest has what Chrome wants.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { stamp } from '../../tools/stamp.js';
import { icons } from '../../tools/icons.js';

const { version, files, html } = stamp(), man = JSON.parse(readFileSync('manifest.json', 'utf8'));
const size = f => { const b = readFileSync(f); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test('files.json has every module, sheet, sprite, sound and font, at the address the page asks for', () => {
  const imports = Object.values(JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports);
  for (const u of imports) assert.ok(files[u.slice(2)], u);
  for (const [, u] of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(files[u], u);
  for (const f of readdirSync('atlas')) assert.ok(files[`atlas/${f}?v=${version}`], f);
  for (const f of readdirSync('sounds').filter(f => f.endsWith('.mp3'))) assert.ok(files[`sounds/${f}?v=${version}`], f);
  for (const [, u] of readFileSync('ui/skin.css', 'utf8').matchAll(/url\('\.\.\/([^']+)'\)/g)) assert.ok(files[u], u);
  for (const u of Object.keys(files)) assert.ok(existsSync(u.split('?')[0]), u);
  assert.ok(files['index.html'] && !Object.keys(files).some(u => /^(tests|tools|docs|sw\.js|version\.json)/.test(u)));
});

test('the manifest: name, start and scope in its own folder, full screen, icons and pictures of the size it says', () => {
  assert.equal(man.name, 'Stoomlijn'); assert.equal(man.start_url, './'); assert.equal(man.scope, './'); assert.equal(man.display, 'fullscreen');
  for (const i of [...man.icons, ...man.screenshots]) assert.equal(size(i.src), i.sizes, i.src);
  for (const p of ['any', 'maskable']) for (const s of ['192x192', '512x512']) assert.ok(man.icons.some(i => i.purpose === p && i.sizes === s), `${p} ${s}`);
  for (const i of man.icons) assert.ok(files[i.src], i.src);
});

test('the icons are the ones tools/icons.js paints', () => {
  for (const [f, b] of Object.entries(icons())) assert.ok(b.equals(readFileSync(`icons/${f}`)), f);
});
