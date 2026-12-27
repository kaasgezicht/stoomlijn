// The New game panel: size, seed, pace (FT1), income and costs (§26), map shape, landscape preset and the sliders.
// A preset sets the shape and sliders; touching any of them turns the preset into "Custom".
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { SIZES } from '../sim/save.js';
import { PACES, RULES, ruleFactor, levelOf } from '../sim/money.js';
import { MONEY } from '../sim/data.js';
import { PRESETS, SHAPES, SLIDERS, SLIDER_MAX, GEN_VERSION, DEFAULT_PRESET, presetOf } from '../sim/gen/params.js';

import { previewHTML } from './preview.js';

const PLACES_OF = ['villages', 'industries', 'workshops', 'coalmines', 'ironmines', 'factories'];      // the sliders for what people built
export const DEFAULT_SIZE = 2048;
export const randomSeed = () => Math.random().toString(36).slice(2, 8);

export function newGameHTML(guide = false) {
  const p = PRESETS[DEFAULT_PRESET];
  const sel = (f, opts, cur) => `<select data-g="${f}">${opts.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const slider = k => `<label class="slider"><span>${T.sliders[k]}</span>
      <small>${T.sliderEnds[k][0]}</small><input type="range" min="0" max="${SLIDER_MAX}" step="1" value="${p[k]}" data-g="${k}"><small>${T.sliderEnds[k][1]}</small></label>`;
  return `<h2>${T.newGame}</h2>
    <div class="ng"><div class="ngform">
    <label class="row">${T.mapSize}<select data-f="size">${SIZES.map(s => `<option value="${s}" ${s === DEFAULT_SIZE ? 'selected' : ''}>${s} × ${s}${s >= 2048 ? ' ' + T.huge : ''}</option>`).join('')}</select></label>
    <label class="row">${T.seed}<input data-f="seed" value="${randomSeed()}" maxlength="24" autocomplete="off"><button data-act="dice" title="${T.randomSeed}" aria-label="${T.randomSeed}">${ICONS.dice}</button></label>
    <label class="row sw" title="${T.guide.offerTip}"><input type="checkbox" data-f="guide" ${guide ? 'checked' : ''}> ${T.guide.offer}</label>
    <label class="row sw" title="${T.growth.allTip}"><input type="checkbox" data-f="open"> ${T.growth.all}</label>
    <fieldset><legend>${T.groups.company}</legend>
    <label class="row" title="${T.fin.paceTips.normal} ${T.fin.paceTips.long}">${T.fin.pace}<select data-f="pace">${PACES.map(k => `<option value="${k}" title="${T.fin.paceTips[k]}">${T.fin.paces[k]}</option>`).join('')}</select></label>
    <label class="row" title="${T.fin.levelTip}">${T.fin.level}<select data-f="level">${[...Object.keys(MONEY.levels), 'custom'].map(k => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${T.fin.levels[k]}</option>`).join('')}</select></label>
    <div class="sliders">${RULES.map(k => `<label class="slider rule" title="${T.fin[`${k}Tip`]}"><span>${T.fin[k]}</span>
      <small>${T.fin.times(ruleFactor(0))}</small><input type="range" min="0" max="${MONEY.rules.max}" step="1" value="${MONEY.rules.base}" data-rule="${k}"><small>${T.fin.times(1)}</small></label>`).join('')}</div>
    </fieldset><fieldset><legend>${T.groups.land}</legend>
    <label class="row">${T.preset}${sel('preset', [...Object.keys(PRESETS).map(k => [k, T.presets[k]]), ['custom', T.custom]], DEFAULT_PRESET)}</label>
    <label class="row">${T.shape}${sel('shape', SHAPES.map(k => [k, T.shapes[k]]), p.shape)}</label>
    <div class="sliders">${SLIDERS.filter(k => !PLACES_OF.includes(k)).map(slider).join('')}</div></fieldset>
    <fieldset><legend>${T.groups.places}</legend><div class="sliders">${SLIDERS.filter(k => PLACES_OF.includes(k)).map(slider).join('')}</div></fieldset>
    </div>${previewHTML()}</div>
    <div class="foot"><button data-act="back">${T.back}</button><button data-act="start" class="big">${T.start}</button></div>`;
}

/** The generator settings shown in the panel. */
export function readGen(el) {
  const g = { v: GEN_VERSION, shape: el.querySelector('[data-g=shape]').value };
  for (const k of SLIDERS) g[k] = Number(el.querySelector(`[data-g=${k}]`).value);
  return g;
}

/** The Income and Costs sliders: { income, costs }. */
export const readRules = el => Object.fromEntries(RULES.map(k => [k, Number(el.querySelector(`[data-rule=${k}]`).value)]));
/** Show what a moved Income or Costs slider multiplies by. */
export const showRule = input => { input.nextElementSibling.textContent = T.fin.times(ruleFactor(Number(input.value))); };

/** Keep the difficulty and the Income and Costs sliders in step after the player changed one. */
export function syncLevel(el, target) {
  if (target.dataset.rule) { showRule(target); el.querySelector('[data-f=level]').value = levelOf(readRules(el)); return; }
  const l = MONEY.levels[target.value]; if (target.dataset.f !== 'level' || !l) return;
  for (const k of RULES) { const i = el.querySelector(`[data-rule=${k}]`); i.value = l[k]; showRule(i); }
}

/** Keep preset, shape and sliders in step after the player changed one. */
export function syncNewGame(el, target) {
  const f = target.dataset.g;
  if (!f) return;
  if (f === 'preset') {
    const p = PRESETS[target.value];
    if (!p) return;
    el.querySelector('[data-g=shape]').value = p.shape;
    for (const k of SLIDERS) el.querySelector(`[data-g=${k}]`).value = p[k];
  } else {
    el.querySelector('[data-g=preset]').value = presetOf(readGen(el)) || 'custom';
  }
}

/** The "making the world" panel body, and how to update its progress bar. */
export const makingHTML = (train = '') => `<h2>${T.making}</h2><div class="scene run"><span class="train">${train}</span></div><progress max="100" value="0"></progress><p class="small" data-stage>${T.growth.shape}</p>`;
export function showProgress(el, f, stage) {
  const bar = el.querySelector('progress'), st = el.querySelector('[data-stage]');
  if (bar) bar.value = Math.round(f * 100);
  const run = el.querySelector('.run .train'); if (run) run.style.right = `${Math.round(f * 50) * 2}%`;            // it leaves to the left as the world is made
  if (st && T.growth[stage]) st.textContent = T.growth[stage];
}
