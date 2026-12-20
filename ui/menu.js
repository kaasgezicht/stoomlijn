// The menu overlay: start screen, pause menu, new game, load list, settings, bug report.
// Opening it pauses the game; every action reports problems in plain words.
import { T } from './strings.js';
import { SIZES } from '../sim/save.js';
import { World } from '../sim/world.js';
import { settingsHTML, applySetting } from './settings.js';
import { bugReport } from './bug.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const randomSeed = () => Math.random().toString(36).slice(2, 8);
const when = t => (t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

export function createMenu({ session, settings, onOpen, onClose, onSettings }) {
  const el = document.getElementById('menu');
  let view = null, inGame = false, msg = null;

  const panel = html => { el.innerHTML = `<div class="panel">${msg ? `<p class="msg ${msg.err ? 'err' : ''}">${esc(msg.text)}</p>` : ''}${html}</div>`; };
  const fail = (what, e) => { msg = { err: true, text: `${what}: ${e.message || e}.` }; render(); };

  async function render() {
    if (view === 'main' || view === 'pause') {
      const saves = await session.list().catch(() => []);
      const latest = saves[0];
      panel(`<h1>${T.title}</h1>
        ${view === 'pause' ? `<button data-act="close" class="big">${T.resume}</button><button data-act="save">${T.save}</button>` : ''}
        ${view === 'main' && latest ? `<button data-act="load" data-id="${esc(latest.id)}" class="big">${T.continueGame}<small>${esc(latest.meta.name)} · ${when(latest.meta.savedAt)}</small></button>` : ''}
        <button data-act="new">${T.newGame}</button>
        <button data-act="loadlist" ${saves.length ? '' : 'disabled'}>${T.loadGame}</button>
        ${view === 'pause' ? `<button data-act="export">${T.exportFile}</button>` : ''}
        <label class="btn">${T.importFile}<input type="file" data-act="import" accept=".stoom,.stoombug,.json,.gz" hidden></label>
        <button data-act="settings">${T.settings}</button>
        ${view === 'pause' ? `<button data-act="bug">${T.reportBug}</button>` : ''}
        <a class="small" href="demo/ashby.html">${T.demo}</a>`);
    } else if (view === 'new') {
      panel(`<h2>${T.newGame}</h2>
        <label class="row">${T.mapSize}<select data-f="size">${SIZES.map(s => `<option value="${s}" ${s === 512 ? 'selected' : ''}>${s} × ${s}${s >= 2048 ? ' ' + T.huge : ''}</option>`).join('')}</select></label>
        <label class="row">${T.seed}<input data-f="seed" value="${randomSeed()}" maxlength="24" autocomplete="off"><button data-act="dice" title="${T.randomSeed}">🎲</button></label>
        <button data-act="start" class="big">${T.start}</button><button data-act="back">${T.back}</button>`);
    } else if (view === 'loadlist') {
      const saves = await session.list().catch(e => { fail(T.cantList, e); return []; });
      panel(`<h2>${T.loadGame}</h2><div class="saves">${saves.map(s => `
        <div class="save"><button data-act="load" data-id="${esc(s.id)}">${s.meta.thumb ? `<img src="${s.meta.thumb}" alt="">` : ''}
          <span><b>${esc(s.meta.name)}</b><small>${when(s.meta.savedAt)} · ${s.meta.size}² · ${s.meta.kb ?? '?'} KB</small></span></button>
          <button data-act="delete" data-id="${esc(s.id)}" title="${T.delete}">✕</button></div>`).join('') || `<p>${T.noSaves}</p>`}</div>
        <button data-act="back">${T.back}</button>`);
    } else if (view === 'settings') {
      panel(settingsHTML(settings));
    } else if (view === 'bug') {
      panel(`<h2>${T.reportBug}</h2><p>${T.bugText}</p><textarea data-f="note" rows="4" placeholder="${T.bugPlaceholder}"></textarea>
        <button data-act="sendbug" class="big">${T.saveReport}</button><button data-act="back">${T.back}</button>`);
    }
  }

  function open(v) {
    if (!view) onOpen();
    view = v; el.hidden = false; render();
  }
  function close() { view = null; msg = null; el.hidden = true; el.innerHTML = ''; onClose(); }
  const home = () => (inGame ? 'pause' : 'main');

  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'INPUT') return;
    const act = b.dataset.act;
    msg = null;
    try {
      if (act === 'close') close();
      else if (act === 'back') open(home());
      else if (act === 'new' || act === 'loadlist' || act === 'settings' || act === 'bug') open(act);
      else if (act === 'dice') el.querySelector('[data-f=seed]').value = randomSeed();
      else if (act === 'start') {
        const size = Number(el.querySelector('[data-f=size]').value), seed = el.querySelector('[data-f=seed]').value.trim() || randomSeed();
        panel(`<p>${T.making}</p>`);
        await new Promise(r => setTimeout(r, 30));              // let the message show
        session.start(new World(seed, { size }));
        inGame = true; close();
      } else if (act === 'load') {
        try { await session.load(b.dataset.id); inGame = true; close(); } catch (err) { fail(T.cantLoad, err); }
      } else if (act === 'delete') {
        if (confirm(T.confirmDelete)) { await session.remove(b.dataset.id); render(); }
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
    if (t.dataset.set) { onSettings(applySetting(settings, t)); return; }
    if (t.dataset.act === 'import' && t.files[0]) {
      try { await session.importFile(t.files[0]); inGame = true; close(); } catch (err) { fail(T.cantLoad, err); }
    }
  });

  return {
    open, close, render,
    get isOpen() { return !!view; },
    set inGame(v) { inGame = v; },
    toggle() { if (view) { if (inGame) close(); } else open(home()); },
  };
}
