// The message log (M1, PLAN §97): every line the game showed at the bottom, with its date and where it leads, in one
// list with the news. The news (sim/news.js) is saved with the game; the other messages are about the moment and
// last as long as the game is open. A line that comes back soon is not written twice: it moves up and is counted.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { newsText } from './village.js';
import { dateOf } from '../sim/clock.js';

const M = T.messages, KEEP = 60, SOON = 6, safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const KINDS = ['all', 'news', 'trouble'];

export class Messages {
  constructor() { this.w = null; this.list = []; this.n = 0; }
  /** A line shown in game w; tap: what a tap on it does (then it is trouble somewhere), or null. */
  add(w, text, tap = null) {
    if (this.w !== w) { this.w = w; this.list = []; }
    const same = this.list.slice(-SOON).find(m => m.text === text), m = same || { n: ++this.n, text, times: 0 };
    if (same) this.list.splice(this.list.indexOf(same), 1);
    this.list.push(Object.assign(m, { tick: w.tick, tap, times: m.times + 1 })); if (this.list.length > KEEP) this.list.shift();
  }
  /** News and messages together, the newest first. */
  rows(w, kind = 'all') {
    const own = this.w === w ? this.list : [], news = kind === 'trouble' ? [] : w.news.list.map(e => ({ tick: e.tick, e })), rest = kind === 'news' ? [] : own.filter(m => kind === 'all' || m.tap);
    return [...news, ...rest].map((r, i) => [r, i]).sort((a, b) => b[0].tick - a[0].tick || b[1] - a[1]).map(q => q[0]);
  }
  /** What a tap on message number n does. */
  tap(n) { this.list.find(m => m.n === n)?.tap?.(); }

  html(w, kind) {
    const date = t => { const d = dateOf(t); return `<small>${d.day + 1} ${T.months[d.month]} ${d.year}</small><br>`; };
    const rows = this.rows(w, kind).map(({ tick, e, n, text, times, tap }) => {
      if (e) return `<button class="row pict" data-place="${e.at}" title="${T.trainList.showTip}">${ICONS[{ grew: 'house', goal: 'good', stage: 'good' }[e.kind] || 'trains']}<span>${date(tick)}${safe(newsText(e, w))}</span></button>`;
      const body = `<span>${date(tick)}${safe(text)}${times > 1 ? ` <small>${M.times(times)}</small>` : ''}</span>`;
      return tap ? `<button class="row pict" data-log="${n}" title="${T.trainList.showTip}"><i class="ico warn"></i>${body}</button>` : `<div class="row pict plain">${body}</div>`;
    });
    return `<div class="sorts">${KINDS.map(k => `<button data-kind="${k}" class="${k === kind ? 'on' : ''}">${M.kinds[k]}</button>`).join('')}</div>${rows.join('') || `<p>${kind === 'trouble' ? M.noTrouble : T.village.noNews}</p>`}`;
  }
}
