// A station's rating in its panel (F3, PLAN §36): a bar with its name and what holds it back; a tap shows
// every part. Rules: sim/rail/ratings.js.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { RATINGS } from '../sim/data.js';

const R = T.rating;
const colour = v => (v >= 60 ? '#7dbd5a' : v >= 40 ? '#ddb954' : '#dd6450');
const bar = v => `<span class="bar"><i style="width:${Math.round(v)}%;background:${colour(v)}"></i></span>`;

/** The rating of station s; open: with its parts. */
export function ratingHtml(w, s, open) {
  const q = w.ratings.list.get(s.id); if (!q) return `<p class="rating"><small>${R.none}</small></p>`;
  const r = w.ratings.of(s.id), to = w.ratings.target(s), weak = w.ratings.weakest(s), parts = w.ratings.parts(s);
  const trend = to > r + 2 ? `<span class="green" title="${R.up}">${ICONS.up}</span>` : to < r - 2 ? `<span class="red" title="${R.down}">${ICONS.down}</span>` : '';
  const rows = open ? `<span class="parts">${Object.entries(parts).map(([k, p]) => `<span>${R.parts[k](p.v)}</span>${bar(p.s * 100)}`).join('')}</span>` : weak ? `<small>${R.weak[weak](parts[weak].v)}</small>` : '';
  return `<button class="rating" data-act="rating" aria-expanded="${open}" title="${R.tip}"><span class="head"><b>${R.title(Math.round(r), R.words[RATINGS.words.filter(n => r >= n).length])}</b> ${trend}</span>${bar(r)}${rows}</button>`;
}
