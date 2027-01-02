// Start-up: the screen, the frame loop, the HUD, the menu, and the game session.
// URL options: ?seed=abc&map=512 start that world at once (skips the menu; &preset=alpine &pace=long &income=0..10 &costs=0..10)  ?speed=0|1|2|4
//              ?hour=22 (the light of that hour)  ?weather=rain (fair, dull, snow, fog)  ?guide=1 (the guided start)  ?debug=1  ?steps=N  ?view=gallery|parts  ?menu=1 (open the menu even with ?seed)
import { World } from './sim/world.js';
import { SPEEDS, TICKS_PER_MONTH, lightHour } from './sim/clock.js';
import { SIZES } from './sim/save.js';
import { PRESETS, GEN_VERSION } from './sim/gen/params.js';
import { Loop } from './core/loop.js';
import { layPath, startAt } from './sim/track/lay.js';
import { VERSION, watchVersion } from './core/version.js';
import { Session } from './core/session.js';
import { createScreen } from './render/screen.js';
import { loadAtlas } from './render/atlas.js';
import { Frame } from './render/frame.js';
import { drawGallery } from './render/gallery.js';
import { setAtlas } from './ui/portrait.js';
import { applySkin } from './ui/skin.js';
import { attachControls } from './ui/controls.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createGuide } from './ui/guide.js';
import { Once, Teller } from './ui/teller.js';
import { buyButton } from './ui/coal.js';
import { drawLamps } from './render/signals.js';
import { linesWanted } from './render/raillines.js';
import { loadSettings, storeSettings } from './ui/settings.js';
import { installCrashHandler } from './ui/bug.js';
import { Perf } from './core/perf.js';
import { watchView, noteView } from './render/perfparts.js';
import { createMeasure } from './ui/measure.js';
import { T } from './ui/strings.js';
import { createBuild } from './ui/build.js';
import { drawCatchment } from './ui/stationtool.js';
import { createTrains } from './ui/trains.js';
import { createCab } from './ui/cab.js';
import { createMoney } from './ui/money.js';
import { MapNames } from './render/mapnames.js';
import { createMapLegend } from './ui/maplegend.js';
import { createMarket } from './ui/market.js';
import { setUnlimited } from './sim/testing.js';
import { drawLabels } from './render/stationlabels.js';
import { drawAlerts } from './render/alerts.js';
import { railSprites, RailOverlay } from './render/trains.js';
import { NONE, looksOf, weatherAt } from './sim/weather.js';
import { Skyfall } from './render/skyfall.js';
import { Birds } from './render/birds.js';
import { Hearths } from './render/hearths.js';
import { TrainAudio } from './core/audio.js';
import { Ambience } from './core/ambience.js';
import { Tryout } from './core/tryout.js';
import { Music } from './core/music.js';
import { Messages } from './ui/messages.js';

const q = new URLSearchParams(location.search);
const settings = loadSettings();
const monthSet = q.has('month') ? Number(q.get('month')) : null;      // a time of the year to look at, 0..12 from March, whatever the clock says
let sky = q.get('weather');      // one kind of weather, whatever the clock says (fair, dull, rain, snow, fog)
let hourSet = q.has('hour') ? Number(q.get('hour')) : null;
applySkin();
const screen = createScreen(document.getElementById('game'));
const session = new Session(screen);
installCrashHandler(session);
const loop = new Loop({ step: () => session.world?.step() });

// ---- speed ----
let lastSpeed = 1, pausedBy = null;          // lastSpeed: what Space resumes to; pausedBy: 'menu' | 'hidden'
function setSpeed(s) { if (s > 0) lastSpeed = s; loop.setSpeed(s); hud.setSpeed(s); }
function pauseFor(why) { if (loop.speed > 0 && !pausedBy) { pausedBy = why; setSpeed(0); } }
function resumeFrom(why) { if (pausedBy === why) { pausedBy = null; setSpeed(lastSpeed); } }

const messages = new Messages();          // every line shown at the bottom, for the panel's Messages
const hud = createHud({ onNote: (t, tap, good) => { if (session.world && !session.backdrop && !good) messages.add(session.world, t, tap); },
  onSpeed: setSpeed, onZoom: z => zoomButton(z), onMenu: () => menu.toggle(), onMoney: () => moneyPanel.toggle(), onGood: k => moneyPanel.good(k), onClosed: () => teller.closed() });
const teller = new Teller(m => hud.notice(m.text, m.ms, m.tap, m.good, m.button || (m.buys ? buyButton(session.world, t => hud.notice(t, 3500)) : null)), () => hud.closeNotice()), once = new Once();       // one message at a time (ui/teller.js)
const audio = new TrainAudio(settings, VERSION), ambience = new Ambience(audio, settings), tryout = new Tryout(audio, ambience), music = new Music(audio, settings);
const perf = new Perf(), measure = createMeasure({ perf, session, settings, onDone: () => menu.open('perf') });       // measuring while playing (PLAN §132.2)
const menu = createMenu({
  session, settings, music, measure,
  onOpen: () => pauseFor('menu'), onNews: () => trains.open('news'),
  onTry: id => tryout.play(id),
  onClose: () => { tryout.stop(); resumeFrom('menu'); if (session.backdrop) menu.open('main'); },
  onSettings: k => { if (k === 'debug') hud.showDebug(settings.debug); if (k === 'sunlight' && settings.sunlight && session.wv) { session.wv.better = true; session.wv.prepare(); if (!session.wv.sunny) hud.notice(T.noSunlight, 8000); } if (k === 'sound' || k.startsWith('vol')) audio.setVolume(); },
  onNotice: t => hud.notice(t, 7000), onNewGame: o => { if (o.guide) { session.world.guide.start(); settings.lesson = true; settings.intro = []; storeSettings(settings); } },
});

// ---- building (the bar at the bottom; hidden on the start screen) ----
const build = createBuild({ getWorld: () => (session.backdrop ? null : session.world), getCam: () => session.wv?.cam });
// ---- trains: the panel top right, taps on switches, trains, depots and stations ----
const moneyPanel = createMoney({ getWorld: () => (session.backdrop ? null : session.world), notice: t => hud.notice(t, 3500), openOne: (mode, id) => trains.open(mode, id),
  onMarket: () => { const c = session.wv?.cam; if (c && !c.isMap) zoomButton('map'); market.show(); }, onPlace: (x, y) => showTile(x, y) });
const trains = createTrains({ onMap: (x, y) => railOverlay.map.stationAt(x, y), getWorld: () => (session.backdrop ? null : session.world), getCam: () => session.wv?.cam, notice: (t, ms = 3500) => hud.notice(t, ms),
  alert: (text, tap, good, buys, button) => teller.tell({ kind: good ? 'news' : 'trouble', text, tap, good, buys, button }, performance.now()), goTo: (x, y) => showTile(x, y), onBuilt: () => build.refresh(), onWhistle: id => { audio.whistle(session.world, id); railOverlay.steam.toot(id); }, onDrive: tr => (tr.drive ? cab.giveBack() : cab.take(tr.id)), onGoals: () => moneyPanel.show('goals'), messages });
build.onStation(id => trains.open('station', id));
const cab = createCab({ getWorld: () => (session.backdrop ? null : session.world), getCam: () => session.wv?.cam, trains, notice: (t, ms = 3500) => hud.notice(t, ms), onTake: () => { while (build.cancel()); }, onWhistle: id => { audio.whistle(session.world, id); railOverlay.steam.toot(id); } });
/** Bring a tile into the middle of the view, at least at half size. */
function showTile(x, y) { const c = session.wv?.cam; if (!c) return; const h = session.world.map.corner(x, y) * 8; c.lookAtTile(x + 0.5, y + 0.5, Math.min(c.zoom, 2)); c.y -= h; c.clamp(); c.moved = true; }
const guide = createGuide({ getWorld: () => (session.backdrop ? null : session.world), getCam: () => session.wv?.cam, build, trains, goTo: (x, y) => showTile(x, y), onGoals: () => moneyPanel.show('goals'), onDone: () => { settings.guide = false; storeSettings(settings); },
  lessons: () => settings.lesson, onLesson: () => { settings.lesson = false; storeSettings(settings); },
  known: () => settings.intro, onIntro: ids => { const all = [...new Set([...settings.intro, ...ids])]; if (all.length > settings.intro.length) { settings.intro = all; storeSettings(settings); } }, quiet: () => teller.busy });
build.guided(guide.spot, guide.via, guide.loop, guide.signal);
// ---- sound: real recordings of steam engines (core/audio.js); browsers allow it after the first tap or key ----
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { audio.unlock(); music.unlock(); }, { capture: true });
const market = createMarket({ getWorld: () => (session.backdrop ? null : session.world), notice: t => hud.notice(t, 3500), onFind: () => trains.toggle('find') });
const railOverlay = new RailOverlay(), skyfall = new Skyfall(), birds = new Birds(), hearths = new Hearths(), mapLegend = createMapLegend(), mapNames = new MapNames();

// ---- the camera follows whichever game is running ----
const controls = attachControls(screen.canvas, () => session.wv?.cam, {
  onMapClick: (x, y) => { if (trains.mapTap(x, y)) return; const at = mapNames.at(x, y); if (at) session.wv.goTo(...at); else session.wv.mapClick(x, y); }, settings, blocked: () => menu.isOpen,
  onTap: (x, y) => { if (build.state.tool || !trains.tap(x, y)) build.tap(x, y); }, onPan: () => trains.stopFollow(), onHover: (x, y) => build.hover(x, y), toolDrag: (x, y, ph) => (build.state.tool ? build : trains).toolDrag(x, y, ph),
  keyTaken: e => !menu.isOpen && (cab.key(e, true) || build.key(e, true)),
});
function zoomButton(z) {
  const c = session.wv?.cam; if (!c) return;
  if (z === 'map') c.step(c.isMap ? 1 - c.zoom : 99); else c.step(Number(z));
}

const PANEL_KEYS = { f: () => trains.toggle('find'), n: () => trains.toggle('news'), v: () => trains.toggle('list'), p: () => moneyPanel.toggle() };
addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea,select')) return;
  if (!menu.isOpen && cab.key(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape') { if (menu.isOpen || !(build.cancel() || trains.cancel() || moneyPanel.cancel())) menu.toggle(); e.preventDefault(); return; }
  if ((e.key === '?' || e.key === 'F1') && !menu.busy) { menu.open('help'); e.preventDefault(); return; }
  if (menu.isOpen) return;
  if (build.key(e)) { e.preventDefault(); return; }
  if (e.code === 'Space') { setSpeed(loop.speed === 0 ? lastSpeed : 0); e.preventDefault(); }
  else if (e.key === '1') setSpeed(1);
  else if (e.key === '2') setSpeed(2);
  else if (e.key === '3') setSpeed(4);
  else if (!session.backdrop && !e.ctrlKey && !e.metaKey && !e.altKey && PANEL_KEYS[e.key.toLowerCase()]) { PANEL_KEYS[e.key.toLowerCase()](); e.preventDefault(); }
  else if (e.key === 'F3') { settings.debug = !settings.debug; hud.showDebug(settings.debug); e.preventDefault(); }
});

// background tab: pause (setting) and autosave
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (settings.pauseHidden) pauseFor('hidden'); session.save('auto').catch(() => {}); }
  else resumeFrom('hidden');
});
setInterval(() => session.tickAutosave(settings.autosaveMin).catch(() => {}), 5000);

// ---- what to show first ----
setSpeed(q.has('speed') && SPEEDS.includes(Number(q.get('speed'))) ? Number(q.get('speed')) : 1);
const view = q.get('view') || 'world';
const sizeOf = v => (SIZES.includes(Number(v)) ? Number(v) : 512);
let genMs = 0, ready = Promise.resolve();
if (view === 'parts') import('./ui/parts.js').then(m => m.openParts());
if (view === 'world') {
  const t0 = performance.now();
  if (q.has('seed') || q.has('map')) {
    // straight into a world (tests, links): made in the worker like a new game
    const gen = { v: GEN_VERSION, ...(PRESETS[q.get('preset')] || PRESETS.continent) };
    menu.inGame = true;
    ready = session.create(q.get('seed') || 'stoomlijn', sizeOf(q.get('map')), gen, { pace: q.get('pace') || 'normal', rules: { income: Number(q.get('income') ?? 5), costs: Number(q.get('costs') ?? 5) }, open: q.get('open') === '1' }).then(() => {
      genMs = performance.now() - t0;
      for (let i = Number(q.get('steps')) || 0; i > 0; i--) session.world.step();
      if (q.get('guide') === '1') session.world.guide.start();
      if (q.get('menu') === '1') menu.open('pause');
    });
  } else {
    // the start screen floats over a small world that drifts by
    session.start(new World('stoomlijn', { size: 256 }), { backdrop: true });
    session.wv.cam.fx = 14; session.wv.cam.fy = 6;
    menu.open('main');
    genMs = performance.now() - t0;
  }
}
hud.showDebug(settings.debug || q.get('debug') === '1');
document.getElementById('ver').textContent = VERSION;

// ---- the sprite atlas (the gallery view shows it) ----
let atlas = null, frameBuf = null, galleryRef = null;
const tAtlas = performance.now();
const atlasReady = loadAtlas('atlas/main', VERSION).then(a => {
  atlas = a; setAtlas(a); menu.stock(); frameBuf = new Frame(screen.W, screen.H);
  screen.onResize((W, H) => { frameBuf = new Frame(W, H); });
  window.game.atlas = a; window.game.atlasMs = performance.now() - tAtlas;
});

watchVersion(() => hud.banner(T.newVersion, T.reload, () => location.reload()));

// ---- frame loop ----
const frameTimes = [];
let last = performance.now(), fps = 60, stepsPerSec = 0, secAcc = 0, secSteps = 0;
let toldWorld = null, watched = null, frameNo = 0; const seen = {};      // measuring: the view with clocks on it, and how it was a picture ago
function frame(now) {
  const realDt = (now - last) / 1000;
  last = now;
  perf.picture(now); perf.at('sim');
  const n = loop.frame(realDt); perf.at('other');
  if (loop.tooMuch) hud.notice(T.slowed);
  secAcc += realDt; secSteps += n;
  if (secAcc >= 1) { stepsPerSec = secSteps / secAcc; secAcc = 0; secSteps = 0; }
  fps += (1 / Math.max(realDt, 1e-3) - fps) * 0.05;

  if (view === 'gallery') { if (atlas) drawGallery(screen.ctx, frameBuf, atlas, galleryRef); }
  else if (session.wv) {
    if (session.backdrop) { const c = session.wv.cam; c.fx = 14; c.fy = 6; }   // keep drifting
    const wv = session.wv, w = session.world;
    if (perf.on && (wv !== watched || frameNo++ % 30 === 0)) { watched = wv; watchView(perf, wv, atlas); perf.wrap(session, 'saveData', 'save'); }
    perf.at('panels'); controls.update(Math.min(realDt, 0.1)); cab.update(now); trains.update(now, loop.alpha); build.prepare(wv); wv?.setLines(linesWanted(settings, build.state.tool));
    perf.at('trains'); wv.extra = w ? railSprites(w, atlas, wv.cam, loop.alpha) : [];
    perf.at('other'); if (w && !session.backdrop) setUnlimited(w, settings.unlimited);
    wv.better = settings.sunlight; if (wv.sunny) wv.sun.pace(fps, Math.min(realDt, 0.25)); else wv.fog.pace(fps, Math.min(realDt, 0.25), wv.weather.fog);
    if (monthSet !== null) wv.when = Math.round(monthSet * TICKS_PER_MONTH);
    wv.hour = !settings.night ? null : hourSet ?? (w && !session.backdrop ? lightHour(w.tick) : null);
    wv.weather = !w || !settings.weather ? NONE : sky ? { kind: sky, ...looksOf(sky) } : weatherAt(w.seed, wv.when ?? w.tick); railOverlay.steam.wind = wv.weather.wind; railOverlay.steam.homes = w && loop.speed ? (dt, R) => hearths.puffs(w.map, wv.cam, dt, R, wv.hour, wv.year, now / 1000) : null;
    wv.tick = w ? Math.max(0, w.tick - 1 + loop.alpha) : 0; if (wv.cam.frameAlpha > 0) wv.extra = wv.extra.concat(wv.farms.sprites(atlas, wv.cam.res, wv.cam)); wv.draw();
    perf.at('trains'); if (w) railOverlay.draw(screen.ctx, w, wv.cam, wv.level, loop.alpha, now, trains.selected, wv.hour, trains.panelOf ?? (cab.id || null), wv.farms);
    perf.at('weather'); birds.draw(screen.ctx, wv, wv.weather, wv.clock(), wv.year, wv.hour);
    skyfall.draw(screen.ctx, wv, wv.weather, Math.min(realDt, 0.1), wv.when ?? wv.tick, wv.hour);
    perf.at('panels'); if (w) { drawLamps(screen.ctx, w, wv.cam); trains.drawOrders(screen.ctx); }
    if (w && !session.backdrop) drawAlerts(screen.ctx, w, wv.cam);
    if (w && !build.state.tool) drawCatchment(screen.ctx, wv.cam, w, trains.station);
    if (w && !session.backdrop) { if (!trains.choosing) drawLabels(screen.ctx, w, wv.cam); if (trains.finding || trains.choosing) mapNames.hide(); else mapNames.draw(screen.ctx, w, wv.cam, railOverlay.map, mapLegend.over(now, screen)); }
    if (w && !build.state.tool) { if (!trains.tracks.plan) trains.ends.draw(screen.ctx); trains.tracks.draw(screen.ctx, wv.cam); }
    build.draw(screen.ctx); if (!menu.isOpen) guide.draw(screen.ctx, now);
    const mapped = !session.backdrop && !menu.isOpen && wv.cam.isMap;
    document.body.classList.toggle('onmap', mapped); mapLegend.update(mapped ? w : null); market.update(performance.now(), mapped);
    perf.at('sound'); audio.update(session.backdrop ? null : w, wv.cam, loop.alpha, loop.speed === 0);
    ambience.update(session.backdrop ? null : w, () => ({ cam: wv.cam, hour: wv.hour ?? 12, stage: wv.year, weather: wv.weather, t: wv.clock(), herd: wv.animals.inEar(wv.cam), engines: wv.farms.running(), speed: loop.speed, paused: loop.speed === 0 }));
  }
  perf.at('sound'); const listening = menu.tick(); music.update(!session.backdrop && loop.speed === 0 && !listening);
  perf.at('panels'); frameTimes.push(realDt * 1000); if (frameTimes.length > 600) frameTimes.shift();
  if (session.world) hud.update(session.world, !session.backdrop);
  if (session.world && !session.backdrop) {                // one message at a time, first what the player hears once (PLAN §118.3)
    const w = session.world; if (w !== toldWorld) { toldWorld = w; teller.clear(); }
    for (const m of once.look(w)) teller.tell({ ...m, buys: m.id === 'coal' && m.kind === 'low', tap: m.kind === 'stage' ? () => moneyPanel.show('goals') : m.kind === 'poor' ? () => moneyPanel.show('money') : m.kind === 'low' ? () => { if (!moneyPanel.shows(m.id)) moneyPanel.good(m.id); } : m.kind === 'swapped' ? () => trains.toggle('list') : null }, now);
    teller.tick(now);
  }
  moneyPanel.update(now); guide.update(now);
  hud.tickNotice();
  if (hud.debugOn) {
    const w = session.wv?.info(), world = session.world;
    hud.debug([
      `fps ${fps.toFixed(0)}   steps/s ${stepsPerSec.toFixed(1)}   speed ${loop.speed}x`,
      world ? `tick ${world.tick}   seed ${world.seed}   map ${world.map.w}² (made in ${genMs.toFixed(0)} ms)` : '',
      w ? `zoom ${w.zoom}   cam ${w.cam}   chunks ${w.visible} visible, ${w.missing} missing` : '',
      w ? `cache ${w.cached} (${w.mb} MB)   queue ${w.queued}   drawn ${w.drawn} @ ${w.avgMs} ms` : '',
      build.route.times.n ? `route search ${(build.route.times.last / 1000).toFixed(2)} s   average ${(build.route.times.sum / build.route.times.n / 1000).toFixed(2)}   longest ${(build.route.times.max / 1000).toFixed(2)}   (${build.route.times.n})` : '',
      `version ${VERSION}`,
    ]);
  }
  if (perf.on) { if (session.wv) noteView(perf, session.wv, atlas, seen, { menu: menu.isOpen ? 1 : 0, speed: loop.speed }); measure.tick(); } perf.at(null);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hook for tests and debugging in the console.
window.game = { cab, teller, perf, measure,
  loop, setSpeed, version: VERSION, atlasReady, ready, session, menu, settings, frameTimes,
  get world() { return session.world; },
  get view() { return session.wv; },
  get genMs() { return genMs; },
  build, trains, messages, guide, audio, ambience, tryout, music, hud, rail: railOverlay, names: mapNames,
  // track for tests: game.track.lay(x, y, h, 'S S R 2S', z?) from a tile and heading; z in quarter levels
  get track() {
    const w = session.world;
    return w && { track: w.track, graph: w.graph,
      lay: (x, y, h, tokens, z) => layPath(w.track, z == null ? startAt(w.map, x, y, h) : { ...startAt(w.map, x, y, h), z }, tokens) };
  },
  set weather(kind) { sky = kind; }, skyfall, birds, hearths,
  set hour(h) { hourSet = h; },          // the light of one hour, whatever the clock says (null: the clock's)
  setGalleryRef: r => { galleryRef = r; },
  info: () => ({ tick: session.world?.tick, speed: loop.speed, hash: session.world?.hash(), version: VERSION, ...(session.wv ? session.wv.info() : {}) }),
};
