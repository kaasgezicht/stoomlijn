// The menu overlay: start screen, pause menu, new game, load list, settings, bug report.
// Opening it pauses the game; every action reports problems in plain words.
import { T } from './strings.js';
import { newGameHTML, readGen, readRules, syncLevel, syncNewGame, makingHTML, showProgress, randomSeed } from './newgame.js';
import { createPreview } from './preview.js';
import { createMusicPanel } from './musicpanel.js';
import { settingsHTML, applySetting, soundAsMade } from './settings.js';
import { bugReport } from './bug.js';
import { ICONS } from './icons.js';
import { stockArt } from './portrait.js';
import { installing } from '../core/install.js';
import { backdrop } from './backdrop.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const when = t => (t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

const train = () => ['mixed', 'coach', 'coach', 'coach'].map(k => stockArt(k)).join('');
/** The game's name on a station's board, with a train standing under it. */
const board = () => `<div class="board"><h1>${T.title}</h1></div><div class="scene front">${train()}</div>`;
const item = (attrs, icon, text, sub = '') => `<button ${attrs}>${ICONS[icon]}<span>${text}${sub ? `<small>${sub}</small>` : ''}</span></button>`;

export function createMenu({ session, settings, music, onOpen, onClose, measure, onSettings, onTry, onNews = () => {}, onNotice = () => {}, onNewGame = () => {} }) {
  const el = document.getElementById('menu');
  let view = null, inGame = false, msg = null, doomed = null;      // doomed: the save whose Delete was pressed once

  const preview = createPreview(el), tunes = createMusicPanel(music, settings);
  installing.onChange(() => { if (view === 'main' || view === 'pause') render(); });
  const settingsNow = () => ({ size: Number(el.querySelector('[data-f=size]').value), seed: el.querySelector('[data-f=seed]').value.trim(), gen: readGen(el) });
  const redraw = delay => { if (view === 'new') preview.ask(settingsNow(), delay); };
  const panel = html => { el.innerHTML = `<div class="panel">${msg ? `<p class="msg ${msg.err ? 'err' : ''}"><i class="ico ${msg.err ? 'warn' : 'good'}"></i><span>${esc(msg.text)}</span></p>` : ''}${html}</div>`; };
  const fail = (what, e) => { msg = { err: true, text: `${what}: ${e.message || e}.` }; render(); };

  async function render() {
    el.classList.toggle('wide', view === 'new');
    el.classList.toggle('title', !inGame);
    if (!inGame && !painted) { painted = true; el.style.setProperty('--backdrop', backdrop()); }
    el.classList.toggle('front', view === 'main' || view === 'pause');
    if (view !== 'new') preview.stop();
    if (view === 'main' || view === 'pause') {
      const saves = await session.list().catch(() => []);
      const latest = saves[0];
      panel(`${board()}
        ${view === 'pause' ? item('data-act="close" class="big"', 'play', T.resume) + item('data-act="save"', 'save', T.save) : ''}
        ${view === 'main' && latest ? item(`data-act="load" data-id="${esc(latest.id)}" class="big"`, 'play', T.continueGame, `${esc(latest.meta.name)} · ${when(latest.meta.savedAt)}`) : ''}
        ${item(`data-act="new"${view === 'main' && !latest ? ' class="big"' : ''}`, 'world', T.newGame)}
        ${item(`data-act="loadlist" ${saves.length ? '' : 'disabled'}`, 'load', T.loadGame)}
        ${view === 'pause' ? item('data-act="export"', 'exportFile', T.exportFile) : ''}
        <label class="btn">${ICONS.importFile}<span>${T.importFile}</span><input type="file" data-act="import" accept=".stoom,.stoombug,.stoomperf,.json,.gz" hidden></label>
        ${view === 'pause' ? item('data-act="news"', 'info', T.newsMenu) : ''}
        ${item('data-act="music"', 'note', T.music.title, music.playing && music.list.on ? esc(music.list.piece?.title ?? '') : '')}
        <div class="pair">${item('data-act="settings"', 'gear', T.settings)}${item('data-act="help"', 'help', T.help.title)}</div>
        ${installing.ready ? item('data-act="install"', 'install', T.install) : ''}
        ${view === 'pause' ? item('data-act="bug"', 'bug', T.reportBug) : ''}
        <a class="small" href="demo/ashby.html">${T.demo}</a>`);
    } else if (view === 'new') {
      panel(newGameHTML(settings.guide));
      redraw(0);
    } else if (view === 'loadlist') {
      const saves = await session.list().catch(e => { fail(T.cantList, e); return []; });
      panel(`<h2>${T.loadGame}</h2><div class="saves">${saves.map(s => `
        <div class="save"><button class="card" data-act="load" data-id="${esc(s.id)}">${s.meta.thumb ? `<img src="${s.meta.thumb}" alt="">` : `<span class="noimg">${ICONS.world}</span>`}
          <span><b>${esc(s.meta.name)}</b><small>${when(s.meta.savedAt)} · ${s.meta.size}² · ${s.meta.kb ?? '?'} KB</small></span></button>
          ${doomed === s.id ? '' : `<button data-act="delete" data-id="${esc(s.id)}" title="${T.delete}" aria-label="${T.delete}">${ICONS.bin}</button>`}
          ${doomed === s.id ? `<div class="sure"><span>${T.confirmDelete}</span><button class="bad" data-act="deleteYes" data-id="${esc(s.id)}">${T.delete}</button><button data-act="deleteNo">${T.keep}</button></div>` : ''}</div>`).join('') || `<p>${T.noSaves}</p>`}</div>
        <button data-act="back">${T.back}</button>`);
    } else if (view === 'music') {
      panel(tunes.html()); tunes.tick(el);
    } else if (view === 'settings') {
      panel(settingsHTML(settings, measure.html(inGame)));
    } else if (view === 'perf') {
      panel(measure.page());
    } else if (view === 'help') {
      const H = T.help; panel(`<div class="help"><h2>${H.title}</h2>${H.sections.map(([icon, title, lines]) => `<h3>${ICONS[icon]}${title}</h3><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul>`).join('')}
        <h3>${ICONS.help}${H.keysTitle}</h3><dl class="keys">${H.keys.map(([k, what]) => `<dt>${k.split(' ').map(c => `<kbd>${c}</kbd>`).join('')}</dt><dd>${what}</dd>`).join('')}</dl></div><button data-act="back">${T.back}</button>`);
    } else if (view === 'bug') {
      panel(`<h2>${T.reportBug}</h2><p>${T.bugText}</p><textarea data-f="note" rows="4" placeholder="${T.bugPlaceholder}"></textarea>
        <button data-act="sendbug" class="big">${T.saveReport}</button><button data-act="back">${T.back}</button>`);
    }
  }

  function open(v) {
    if (!view) onOpen();
    view = v; doomed = null; el.hidden = false; render();
  }
  function close() { preview.stop(); view = null; msg = null; el.hidden = true; el.innerHTML = ''; onClose(); }
  const home = () => (inGame ? 'pause' : 'main');

  // making or loading a world takes a moment: show a progress bar meanwhile
  let busy = false, painted = false;
  async function withProgress(job) {
    busy = true; el.classList.remove('wide'); panel(makingHTML(stockArt('tank') + stockArt('coach')));
    session.onProgress = (f, stage) => showProgress(el, f, stage);
    try {
      const world = await job();
      inGame = true; busy = false; close();
      if (world?.oldGenerator) onNotice(T.oldGenerator);
    } finally { busy = false; session.onProgress = () => {}; }
  }

  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'INPUT' || busy) return;
    const act = b.dataset.act;
    msg = null;
    try {
      if (act === 'close') close();
      else if (act === 'news') { close(); onNews(); }
      else if (act === 'back') open(home());
      else if (act === 'new' || act === 'loadlist' || act === 'settings' || act === 'music' || act === 'help' || act === 'bug') open(act);
      else if (act === 'p:start') { measure.start(); close(); }
      else if (act === 'p:stop') measure.stop();
      else if (act === 'p:show') open('perf');
      else if (act.startsWith('p:')) { if (await measure.send(act.slice(2), el.querySelector('[data-f=withsave]').checked)) msg = { text: T.perf.saved }; render(); }
      else if (act.startsWith('m:')) { tunes.act(act.slice(2), b.dataset.id); tunes.tick(el); }
      else if (act === 'try') onTry(b.dataset.id);
      else if (act === 'soundreset') { soundAsMade(settings, el); onSettings('volume'); }
      else if (act === 'install') await installing.ask();
      else if (act === 'dice') { el.querySelector('[data-f=seed]').value = randomSeed(); redraw(0); }
      else if (act === 'enlarge') preview.enlarge();
      else if (act === 'shrink') preview.shrink();
      else if (act === 'start') {
        const size = Number(el.querySelector('[data-f=size]').value), seed = el.querySelector('[data-f=seed]').value.trim() || randomSeed();
        const gen = readGen(el), back = view;
        const pace = el.querySelector('[data-f=pace]').value, rules = readRules(el), open = el.querySelector('[data-f=open]').checked;
        const guide = el.querySelector('[data-f=guide]').checked, ready = preview.take({ size, seed, gen });
        try { await withProgress(() => session.create(seed, size, gen, { pace, rules, open }, ready)); onNewGame({ guide }); } catch (err) { view = back; fail(T.cantMake, err); }
      } else if (act === 'load') {
        const back = view;
        try { await withProgress(() => session.load(b.dataset.id)); } catch (err) { view = back; fail(T.cantLoad, err); }
      } else if (act === 'delete') {
        doomed = b.dataset.id; render();
      } else if (act === 'deleteYes' || act === 'deleteNo') {
        doomed = null; if (act === 'deleteYes') await session.remove(b.dataset.id); render();
      } else if (act === 'save') {
        await session.save(); msg = { text: T.saved }; render();
      } else if (act === 'export') {
        await session.exportFile(); msg = { text: T.exported }; render();
      } else if (act === 'sendbug') {
        await bugReport(session, el.querySelector('[data-f=note]').value.trim()); msg = { text: T.reportSaved }; open(home());
      }
    } catch (err) { fail(T.somethingFailed, err); }
  });
  el.addEventListener('change', async e => {
    const t = e.target;
    if (view === 'music' && tunes.change(t, true)) { tunes.tick(el); return; }
    if (t.dataset.set) { onSettings(applySetting(settings, t)); if (t.dataset.set.startsWith('mix-')) onTry(t.dataset.set.slice(4)); return; }
    if (t.dataset.g) { syncNewGame(el, t); redraw(); return; }
    if (t.dataset.f === 'size' || t.dataset.f === 'seed') { redraw(); return; }
    if (t.dataset.act === 'import' && t.files[0] && !busy) {
      const back = view, file = t.files[0];
      try { await withProgress(() => session.importFile(file)); } catch (err) { view = back; fail(T.cantLoad, err); }
    }
  });
  el.addEventListener('input', e => {
    if (view === 'music' && tunes.change(e.target, false)) return;
    if (e.target.dataset.set && e.target.type === 'range') onSettings(applySetting(settings, e.target));      // heard while it is dragged
    else if (e.target.dataset.rule || e.target.dataset.f === 'level') syncLevel(el, e.target);
    else if (e.target.dataset.g) { syncNewGame(el, e.target); redraw(); }
    else if (e.target.dataset.f === 'seed') redraw();
  });

  return {
    open, close, render,
    /** The sprites are loaded: the train under the sign can be drawn. */
    stock() { const s = el.querySelector('.scene.front'); if (s) s.innerHTML = train(); },
    /** Once a frame: the music page follows what plays. True while that page is open. */
    tick() { if (view !== 'music') return false; tunes.tick(el); return true; },
    get isOpen() { return !!view; },
    set inGame(v) { inGame = v; },
    toggle() { if (busy) return; if (view) { if (inGame) close(); } else open(home()); },
    get busy() { return busy; },
  };
}
