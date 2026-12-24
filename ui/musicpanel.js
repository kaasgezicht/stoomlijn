// The music player's page in the menu (PLAN §104): what plays, a bar to move in it, the buttons, and the list with a tick for each piece.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { PIECES } from '../core/music.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const M = T.music, MB = Math.round(PIECES.reduce((n, p) => n + p.bytes, 0) / 1e6), LINKS = { 'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/' };
const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;

export function createMusicPanel(music, settings) {
  const { list } = music; let said = '', shown = '', dragging = false;
  const btn = (act, icon, label, on = null) => `<button data-act="m:${act}" ${on === null ? '' : `class="${on ? 'on' : ''}" aria-pressed="${on}"`} title="${label}" aria-label="${label}">${ICONS[icon]}</button>`;
  const head = () => {
    const p = list.piece, mute = settings.sound === false || !settings.volume, going = list.on && music.playing;
    return `<div class="tune"><b>${esc(p && music.playing ? p.title : M.silent)}</b><small>${esc(p && music.playing ? p.maker || M.yours : list.list.some(x => x.ticked) ? (music.failedAt ? M.noNetwork : M.press) : M.allOff)}</small></div>
      <div class="deck">${btn('back', 'back', M.back)}${btn('play', going ? 'pause' : 'play', going ? M.pause : M.play)}${btn('next', 'next', M.next)}<i></i>${btn('shuffle', 'shuffle', M.shuffle, list.shuffle)}${btn('one', 'again', M.one, list.one)}</div>${mute ? `<p class="small">${M.muted}</p>` : ''}`;
  };
  const rows = () => list.list.map((p, i, all) => `<div class="song ${p.id === music.playing ? 'now' : ''} ${p.ticked ? '' : 'off'}"><input type="checkbox" data-song="${esc(p.id)}" ${p.ticked ? 'checked' : ''} aria-label="${esc(M.inList(p.title))}">
      <button class="name" data-act="m:pick" data-id="${esc(p.id)}" title="${esc(M.playThis)}"><b>${esc(p.title)}</b><small>${esc([music.missing.has(p.id) ? M.missing : p.maker || M.yours, clock(p.seconds)].join(' · '))}</small></button>
      ${p.own ? `<button data-act="m:remove" data-id="${esc(p.id)}" title="${M.remove}" aria-label="${M.remove}">${ICONS.bin}</button>` : ''}<button data-act="m:up" data-id="${esc(p.id)}" ${i ? '' : 'disabled'} title="${M.up}" aria-label="${M.up}">${ICONS.earlier}</button><button data-act="m:down" data-id="${esc(p.id)}" ${i < all.length - 1 ? '' : 'disabled'} title="${M.down}" aria-label="${M.down}">${ICONS.later}</button></div>`).join('');
  const kept = () => (!list.keep ? '' : music.keepFailed ? M.keepFailed : M.kept(PIECES.filter(p => music.kept.has(p.id)).length, PIECES.filter(p => music.kept.has(p.id) || !list.off.has(p.id)).length));

  return {
    html() {
      shown = ''; dragging = false; return `<h2>${M.title}</h2><div class="head"></div>
        <div class="along"><output data-m="at"></output><input type="range" min="0" max="1000" value="0" data-m="bar" aria-label="${M.bar}"><output data-m="left"></output></div>
        <label class="row vol loud">${T.volume} <input type="range" min="0" max="100" step="5" data-set="volMusic" value="${settings.volMusic}"></label>
        <div class="songs"></div>
        <label class="btn own">${ICONS.note}<span>${M.add}</span><input type="file" data-act="m:add" accept="audio/*" multiple hidden></label><p class="small" data-m="said"></p>
        <label class="row sw"><input type="checkbox" data-m="keep" ${list.keep ? 'checked' : ''}> ${M.keep(MB)}</label><p class="small" data-m="kept"></p>
        <details class="fold"><summary>${M.credits}</summary><p class="credits">${M.changed}</p>${PIECES.map(p => `<p class="maker">${link(p.source, p.title)} · ${esc(p.maker)}${p.maker === 'Kevin MacLeod' ? ' (incompetech.com)' : ''} · ${link(LINKS[p.licence], p.licence)}</p>`).join('')}</details>
        <button data-act="back">${T.back}</button>`;
    },
    /** What changed since the last look goes into the page; called often. */
    tick(el) {
      const q = s => el.querySelector(s), box = q('.songs'); if (!box) return; const sig = [music.rev, settings.sound, !settings.volume].join();
      if (sig !== shown) {
        shown = sig; const f = document.activeElement, key = f && el.contains(f) && (f.dataset.act || f.dataset.song) ? `[data-act="${f.dataset.act}"]${f.dataset.id ? `[data-id="${CSS.escape(f.dataset.id)}"]` : ''}` : null;
        for (const [e, h] of [[q('.head'), head()], [box, rows()]]) if (e.was !== h) { e.was = h; e.innerHTML = h; }     // only what differs: a button must not go from under a finger
        q('[data-m=said]').textContent = said; q('[data-m=kept]').textContent = kept(); if (key && !el.contains(document.activeElement)) (f.dataset.song ? q(`[data-song="${CSS.escape(f.dataset.song)}"]`) : q(key))?.focus({ preventScroll: true });
      }
      const all = music.length, bar = q('[data-m=bar]'), at = dragging ? bar.value / 1000 * all : music.time; bar.disabled = !music.playing; if (!dragging) bar.value = all ? Math.round(at / all * 1000) : 0; q('[data-m=at]').textContent = clock(at); q('[data-m=left]').textContent = clock(all);
    },
    act(what, id) {
      if (what === 'play') music.toggle(!(list.on && music.playing)); else if (what === 'next') music.skip(1); else if (what === 'back') music.skip(-1); else if (what === 'shuffle') music.set('shuffle', !list.shuffle); else if (what === 'one') music.set('one', !list.one);
      else if (what === 'pick') music.pick(id); else if (what === 'up') music.move(id, -1); else if (what === 'down') music.move(id, 1); else if (what === 'remove') music.remove(id);
    },
    /** A control moved (done: let go of); the answer is whether it was one of this page. */
    change(t, done) {
      if (t.dataset.m === 'bar') { dragging = !done; if (done) music.seek(t.value / 1000 * music.length); return true; }
      if (!done) return false; if (t.dataset.m === 'keep') { music.keepOffline(t.checked); return true; } if (t.dataset.song) { music.tick(t.dataset.song, t.checked); return true; }
      if (t.dataset.act === 'm:add') { const files = [...t.files]; t.value = ''; said = M.adding; music.rev++; music.addFiles(files).then(bad => { said = bad.length ? M.cantUse(bad.join(', ')) : ''; music.rev++; }); return true; } return false;
    },
  };
}
