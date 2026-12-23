// The game as an app (V2, PLAN §65), on a copy of the site: Chromium finds nothing against installing it, the menu's
// Install item asks by touch, it starts and makes a world with the server gone, and a new version is offered once it is
// stored whole and is there after the reload, with the save still in the list; a half uploaded version is not taken.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = resolve(fileURLToPath(import.meta.url), '../../..');
export const query = '';

export async function run(page0, { expect }) {
  const dir = mkdtempSync(join(tmpdir(), 'stoomlijn-')), PORT = Number(new URL(page0.url()).port) + 100, url = `http://127.0.0.1:${PORT}/?sw=1`;
  for (const d of ['atlas', 'core', 'data', 'demo', 'fonts', 'icons', 'models', 'render', 'sim', 'sounds', 'tools', 'ui', 'workers', 'index.html', 'main.js', 'style.css', 'sw.js', 'manifest.json', 'version.json', 'files.json', 'package.json']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
  const { serve } = await import(pathToFileURL(join(dir, 'tools/serve.js')));
  let server = await serve(PORT); const stop = () => new Promise(ok => { server.close(ok); server.closeAllConnections(); });
  const ctx = await page0.context().browser().browserType().launchPersistentContext(join(dir, 'profile'), { viewport: { width: 390, height: 780 }, hasTouch: true }), page = await ctx.newPage();         // installing isn't offered in a private window
  const bad = []; page.on('pageerror', e => bad.push(String(e)));
  const start = async () => { await page.goto(url); await page.waitForSelector('#menu .board'); await page.evaluate(() => game.atlasReady); };
  const version = () => page.evaluate(() => game.version), stored = () => page.evaluate(async () => { const out = []; for (const n of await caches.keys()) if (await caches.match(new URL('files.json', location.origin), { cacheName: n })) out.push(n.slice(10)); return out; });
  const release = text => { writeFileSync(join(dir, 'ui/strings.js'), readFileSync(join(dir, 'ui/strings.js'), 'utf8') + text); execFileSync('node', [join(dir, 'tools/stamp.js')]); return JSON.parse(readFileSync(join(dir, 'version.json'))).v; };
  const look = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));                                                       // coming back to the game looks for a new version
  try {
    await start(); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller);
    const first = await version(); expect((await stored()).join() === first, `the version is stored whole (${await stored()})`);

    const cdp = await ctx.newCDPSession(page), { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors'), man = await cdp.send('Page.getAppManifest');
    expect(!installabilityErrors.length, `Chromium finds it installable (${JSON.stringify(installabilityErrors)})`); expect(man.url.endsWith('/manifest.json') && !man.errors.length, `no warnings about the manifest (${JSON.stringify(man.errors)})`);

    await page.evaluate(() => { game.asked = 0; const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { game.asked++; }; dispatchEvent(e); });
    await page.waitForSelector('#menu [data-act="install"]'); await page.waitForTimeout(200); await page.screenshot({ path: join(ROOT, 'shots/install.png') });
    await page.tap('#menu [data-act="install"]'); await page.waitForFunction(() => !document.querySelector('#menu [data-act="install"]')); expect(await page.evaluate(() => game.asked) === 1, 'Install asks the browser once, then the item goes');

    // the server is gone: the game starts, makes a world (three workers) and saves it
    await stop(); await start(); expect(await version() === first, 'it starts without a network');
    await page.tap('#menu [data-act="new"]'); await page.selectOption('#menu [data-f="size"]', '256'); await page.fill('#menu [data-f="seed"]', 'offline'); await page.tap('#menu [data-act="start"]');
    await page.waitForFunction(() => game.world?.seed === 'offline' && !game.menu.isOpen && !game.session.backdrop, null, { timeout: 60000 });
    await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }, null, { timeout: 30000 }); await page.evaluate(() => game.session.save());
    expect(await page.evaluate(async () => (await fetch('sounds/whistle.mp3?v=' + game.version)).ok), 'the sounds are there too');
    await page.waitForFunction(() => game.atlas.close.get('loco.mallard', 0, 2), null, { timeout: 20000 });          // and what makes the fine engines
    await page.screenshot({ path: join(ROOT, 'shots/install-offline.png') });

    // half of a new version is online: not taken; then all of it
    server = await serve(PORT); const file = join(dir, 'ui/strings.js'), before = readFileSync(file), next = release('\n// a newer version\n'), after = readFileSync(file); writeFileSync(file, before);
    await look(); await page.waitForTimeout(2500); expect(await page.evaluate(() => document.getElementById('banner').hidden) && (await stored()).join() === first, 'half a version is not offered');
    writeFileSync(file, after); let got = 0; server.on('request', () => got++); await look();
    await page.waitForSelector('#banner:not([hidden]) button', { timeout: 20000 }); expect((await stored()).join() === `${first},${next}`, 'offered once it is stored whole'); expect(await version() === first, 'the open game stays as it was');
    await page.tap('#banner button'); await page.waitForSelector('#menu .board'); await page.waitForFunction(v => window.game?.version === v, next, { timeout: 10000 }); expect(got < 25, `only what changed is fetched (${got} requests)`);
    await page.waitForSelector('#menu [data-act="load"]'); expect(/offline|World|\d/.test(await page.textContent('#menu [data-act="load"]')), 'the save is still there');
    const last = release('\n// newer still\n'); await page.reload(); await page.waitForSelector('#banner:not([hidden]) button', { timeout: 20000 }); expect((await stored()).join() === `${next},${last}`, 'found at the start too; the oldest is cleared away');
    expect(!bad.length, `no errors (${bad.join('; ')})`);
  } finally { await ctx.close(); await stop().catch(() => {}); rmSync(dir, { recursive: true, force: true }); }
}
