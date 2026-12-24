// Player settings, kept in localStorage (tiny), and their panel in the menu.
import { T } from './strings.js';

const KEY = 'stoomlijn.settings';
export const DEFAULTS = { autosaveMin: 3, pauseHidden: true, edgePan: false, debug: false, sound: true, volume: 70, volTrains: 100, volWorld: 80, volMusic: 50, guide: true, night: true, weather: true, sunlight: false, unlimited: false, railLines: true };

export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export function storeSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

/** HTML for the settings form. */
export function settingsHTML(s) {
  const chk = (k, label) => `<label class="row sw"><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}> ${label}</label>`;
  const vol = (k, label) => `<label class="row vol">${label} <input type="range" min="0" max="100" step="5" data-set="${k}" value="${s[k]}"></label>`;
  return `<h2>${T.settings}</h2>
    <label class="row">${T.autosave}
      <select data-set="autosaveMin">${[0, 1, 3, 10].map(m => `<option value="${m}" ${s.autosaveMin === m ? 'selected' : ''}>${m ? T.everyMin(m) : T.off}</option>`).join('')}</select></label>
    ${chk('sound', T.sound)}
    <div class="vols">${vol('volume', T.volume)}${vol('volTrains', T.volTrains)}${vol('volWorld', T.volWorld)}${vol('volMusic', T.volMusic)}</div>
    ${chk('night', T.nightLight)}
    ${chk('weather', T.weather)}
    ${chk('sunlight', T.sunlight)}
    ${chk('railLines', T.railLines)}
    ${chk('unlimited', T.unlimited)}
    ${chk('pauseHidden', T.pauseHidden)}${chk('edgePan', T.edgePan)}${chk('debug', T.debugInfo)}
    <p class="credits top">${T.soundCredits}</p><p class="credits">${T.fontCredits}</p>
    <button data-act="back">${T.back}</button>`;
}

/** Read a changed form control into the settings. */
export function applySetting(s, el) {
  const k = el.dataset.set;
  s[k] = el.type === 'checkbox' ? el.checked : Number(el.value);
  storeSettings(s);
  return k;
}
