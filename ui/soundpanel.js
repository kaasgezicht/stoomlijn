// The sound part of the settings (PLAN §103): the volumes, and a slider for every source of sound in groups that fold. Its settings: core/mixer.js.
import { T } from './strings.js';
import { GROUPS, MOST_MIX, MIX, keyOf } from '../core/mixer.js';

export const VOLUMES = { volume: 70, volTrains: 100, volWorld: 80, volMusic: 50 };
const says = v => (v > 0 ? `${v}%` : T.sounds.off);

export function soundHTML(s) {
  const S = T.sounds, vol = k => `<label class="row vol">${T[k]} <input type="range" min="0" max="100" step="5" data-set="${k}" value="${s[k]}"></label>`;
  const row = (id, name) => `<div class="mix"><button data-act="try" data-id="${id}" title="${S.listen}">${name}</button><input type="range" min="0" max="${MOST_MIX}" step="10" data-set="${keyOf(id)}" value="${s[keyOf(id)]}" aria-label="${name}"><output>${says(s[keyOf(id)])}</output></div>`;
  return `<div class="vols">${Object.keys(VOLUMES).map(vol).join('')}</div>
    <details class="fold mixer"><summary>${S.title}</summary><p class="small">${S.how}</p>
      ${GROUPS.map(([g, of]) => (of.length === 1 ? row(of[0], S.groups[g]) : `<details class="fold"><summary>${S.groups[g]}</summary>${of.map(id => row(id, S.of[id])).join('')}</details>`)).join('')}
      <button data-act="soundreset">${S.reset}</button></details>`;
}
/** A slider moved: the figure beside it. */
export function showLevel(input) { const o = input.parentElement.querySelector('output'); if (o) o.textContent = says(Number(input.value)); }
/** All volumes and sliders as the game was made. */
export function resetSound(s, el) {
  Object.assign(s, VOLUMES, MIX); for (const i of el.querySelectorAll('input[type=range][data-set]')) if (i.dataset.set in s) { i.value = s[i.dataset.set]; showLevel(i); }
}
