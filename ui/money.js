// The Money panel (FT1, G3, PLAN §40), opened from the cash in the top bar, in tabs: Money (cash, company value, the
// loan, pace, difficulty, stores), Books (by kind: this month, last month, the last years, all time), Graphs,
// and what every train and station earned (a tap opens its own panel). Numbers: sim/money.js, sim/books.js.
import { ICONS } from './icons.js';
import { closeInfo } from './parts.js';
import { T } from './strings.js';
import { MONEY } from '../sim/data.js';
import { KINDS, levelOf } from '../sim/money.js';
import { START_YEAR, TICKS_PER_MONTH, dateOf, lightHour } from '../sim/clock.js';
import { storesHtml } from './market.js';
import { goalsHtml } from './upgrades.js';
import { buyCoal } from './coal.js';
import { monthsAxis, goodHtml, goodTabs, isGood } from './goodpanel.js';
import { graph, spark, readouts, BLUE, GREEN, RED } from './graphs.js';

const F = T.fin, money = T.build.money, TABS = Object.keys(F.tabs), PLAY = KINDS.filter(k => k !== 'build' && k !== 'trains' && k !== 'rewards');
const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const sum = (b, kinds = KINDS) => kinds.reduce((s, k) => s + b[k], 0);
/** 12 Mar 1870 · 08:00 · spring */
const whenText = tick => { const d = dateOf(tick), h = lightHour(tick), two = n => String(Math.floor(n)).padStart(2, '0'); return `${d.day + 1} ${T.months[d.month]} ${d.year} · ${two(h)}:${two(h % 1 * 60)} · ${T.seasons[d.season]}`; };

export function createMoney({ getWorld, notice, openOne = () => {}, onMarket = () => {}, onPlace = () => {} }) {
  const el = document.getElementById('money');
  let open = false, tab = 'money', shown = '', last = 0, down = false, points = {}, good = 'wood';

  const cell = n => `<td class="${n < 0 ? 'neg' : ''}">${n ? money(n) : '–'}</td>`;
  const pages = {
    money(w) {
      const m = w.money, step = money(MONEY.loanStep), room = m.loanMax - m.loan;
      return `<p class="big purse"><i class="ico ${m.cash < 0 ? 'dear' : 'coin'}"></i><span>${F.cash}</span> <b class="${m.cash < 0 ? 'neg' : ''}">${money(m.cash)}</b></p>
        <p title="${F.valueTip}"><span>${F.value}</span> <b>${money(w.books.value())}</b><br><small>${F.valueTip}.</small></p>
        ${m.cash <= 0 ? `<p class="neg">${F.broke}</p>` : ''}
        <p><span>${F.loan}</span> <b>${money(m.loan)}</b> <small>${F.of(money(m.loanMax))}</small><span class="bar"><i style="width:${Math.min(100, m.loan / Math.max(1, m.loanMax) * 100)}%;background:#ddb954"></i></span></p>
        <div class="acts"><button data-act="borrow" ${room <= 0 ? 'disabled' : ''}>${F.borrow(step)}</button><button data-act="repay" ${m.loan <= 0 || m.cash <= 0 ? 'disabled' : ''}>${F.repay(step)}</button>${m.loan > MONEY.loanStep ? `<button data-act="repayAll" ${m.cash < m.loan ? 'disabled' : ''}>${F.repayAll}</button>` : ''}</div>
        <p><small>${m.loan ? F.interestNow(money(m.loan * MONEY.interest / 12)) : F.noLoan} ${F.interest(Math.round(MONEY.interest * 100))}</small></p>
        <p><small>${F.pace}: ${F.paces[m.pace]} · ${F.level}: ${F.levels[levelOf(m.rules)]}</small></p><p class="stores">${storesHtml(w)}</p><p class="when">${ICONS.clock}<span>${whenText(w.tick)}</span></p>`;
    },
    books(w) {
      const m = w.money, years = w.books.years().slice(-3).reverse().filter(y => sum(y) || KINDS.some(k => y[k])), cols = [m.month, m.last, ...years, m.total];
      const rows = KINDS.map(k => `<tr><th>${F.kinds[k]}</th>${cols.map(b => cell(b[k])).join('')}</tr>`).join('');
      return `<div class="wide"><table><tr><th></th><th>${F.thisMonth}</th><th>${F.lastMonth}</th>${years.map(y => `<th>${F.year(START_YEAR + y.year)}</th>`).join('')}<th>${F.allTime}</th></tr>${rows}
        <tr class="sum"><th>${F.net}</th>${cols.map(b => cell(sum(b))).join('')}</tr></table></div>`;
    },
    graphs(w) {
      const ms = w.books.months; points = {}; if (!ms.length) return `<p>${F.noGraph}</p>`;
      const { xs, marks } = monthsAxis(ms);
      const a = graph('worth', { xs, marks, label: F.worth, series: [{ name: F.value, short: F.valueShort, colour: BLUE, values: ms.map(e => e.value) }, { name: F.cashLine, colour: GREEN, values: ms.map(e => e.cash) }] });
      const long = ms.length > 36, ys = long ? w.books.years() : null;
      const b = graph('earned', long ? { bars: true, label: F.perYear, xs: ys.map(y => String(START_YEAR + y.year)), marks: ys.map((y, i) => [i, START_YEAR + y.year]).filter((_, i) => i % Math.ceil(ys.length / 6) === 0), series: [{ name: F.net, colour: BLUE, low: RED, values: ys.map(y => sum(y, PLAY)) }] }
        : { bars: true, label: F.perMonth, xs, marks, series: [{ name: F.net, colour: BLUE, low: RED, values: ms.map(e => sum(e, PLAY)) }] });
      points = { worth: a.points, earned: b.points };
      return `<h4>${F.worth}</h4><p class="key"><span><i style="background:${BLUE}"></i>${F.value}</span><span><i style="background:${GREEN}"></i>${F.cashLine}</span></p>${a.html}<h4>${long ? F.perYear : F.perMonth}</h4><p><small>${F.earnedTip}.</small></p>${b.html}`;
    },
    trains(w) {
      const rows = w.trains.all().map(tr => { const y = w.books.year(w.books.trains, tr.id) || [0, 0]; return { id: tr.id, name: T.rail.train(tr.name), got: y[0] - y[1], line: (w.books.trains.get(tr.id)?.months || []).map(e => e[0] - e[1]), note: '' }; });
      return list(rows, 'train', F.noTrains, F.trainsHow);
    },
    stations(w) {
      const rows = [...w.stations.list.values()].filter(s => w.books.stations.has(s.id)).map(s => { const y = w.books.year(w.books.stations, s.id); return { id: s.id, name: s.name, got: y[2], line: w.books.stations.get(s.id).months.map(e => e[2]), note: y[0] + y[1] ? F.people(y[0] + y[1]) : '' }; });
      return list(rows, 'station', F.noStations, F.stationsHow);
    },
  };
  pages.goals = goalsHtml;
  function list(rows, mode, none, how) {
    if (!rows.length) return `<p>${none}</p>`;
    return `<p><small>${F.last12}. ${how}</small></p>${rows.sort((a, b) => b.got - a.got || a.id - b.id).map(r => `<button class="row" data-open="${mode}" data-id="${r.id}"><span>${safe(r.name)}</span>${spark(r.line)}<b class="${r.got < 0 ? 'neg' : ''}">${money(Math.round(r.got))}</b>${r.note ? `<small>${r.note}</small>` : ''}</button>`).join('')}`;
  }
  const html = w => { if (!isGood(tab)) return page(w); const g = goodHtml(w, tab); points = g.points; return `<header><h3>${T.market.names[tab]}</h3><button class="close" data-act="close" title="${T.rail.close}">${ICONS.cancel}</button></header>${goodTabs(tab)}${g.html}`; };
  const page = w => `<header><h3>${F.tabs.money}</h3><button class="close" data-act="close" title="${T.rail.close}">${ICONS.cancel}</button></header><div class="tabs">${TABS.map(k => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${F.tabs[k]}</button>`).join('')}</div>${pages[tab](w)}`;
  function show() {
    const w = getWorld();
    if (!w || !open) { el.hidden = true; shown = ''; return; }
    const h = html(w);
    if (h !== shown && !(down && shown)) { const f = document.activeElement, info = el.contains(f) && f.dataset.info; el.innerHTML = h; shown = h; if (info) el.querySelector(`[data-info="${info}"]`)?.focus({ preventScroll: true }); }
    el.hidden = false;
  }
  // a button pressed must still be there when it is let go: no fresh numbers in between
  el.addEventListener('pointerdown', () => { down = true; });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => setTimeout(() => { down = false; }, 0));
  readouts(el, id => points[id], money);
  el.addEventListener('click', e => {
    down = false;
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const w = getWorld(); if (!w) return;
    if (b.dataset.tab) { tab = b.dataset.tab; el.scrollTop = 0; if (isGood(tab)) good = tab; closeInfo(); }
    if (b.dataset.buycoal) buyCoal(w, Number(b.dataset.buycoal), notice);
    if (b.dataset.place) { if (innerWidth < 700) open = false; onPlace(...b.dataset.place.split(',').map(Number)); }
    if (b.dataset.act === 'market') { open = false; onMarket(); }
    if (b.dataset.open) { if (innerWidth < 700) open = false; openOne(b.dataset.open, Number(b.dataset.id)); }
    if (b.dataset.act === 'close') open = false;
    if (b.dataset.act === 'borrow') { const n = w.money.borrow(); notice(n ? F.borrowed(money(n)) : F.cantBorrow); }
    if (b.dataset.act === 'repay' || b.dataset.act === 'repayAll') { const n = w.money.repay(b.dataset.act === 'repay' ? MONEY.loanStep : w.money.loan); notice(n ? F.repaid(money(n)) : F.cantRepay); }
    show();
  });

  return {
    el,
    /** Open it at one of its tabs. */
    show(t) { open = true; tab = t; closeInfo(); show(); },
    /** From the bar: Money, or a good (null: the last one looked at); again: closed. */
    toggle() { open = !open || isGood(tab); if (isGood(tab)) tab = 'money'; show(); },
    good(k) { k ??= good; open = !(open && tab === k); tab = good = k; closeInfo(); show(); },
    /** Escape: true if it was open and is closed now. */
    /** Is the panel of good k open? */
    shows(k) { return open && tab === k; },
    cancel() { if (!open) return false; open = false; show(); return true; },
    get open() { return open; },
    /** Per frame: keep the numbers fresh (4 times a second). */
    update(now) { if (open && now - last > 250) { last = now; show(); } else if (!open && !el.hidden) show(); },
  };
}
