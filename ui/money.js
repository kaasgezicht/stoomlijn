// The Money panel (FT1), opened from the cash in the top bar: cash, the loan with Borrow and Repay,
// the pace, and the books by kind for this month, last month and all time.
import { T } from './strings.js';
import { MONEY } from '../sim/data.js';
import { KINDS } from '../sim/money.js';
import { storesHtml } from './market.js';

const F = T.fin, money = T.build.money;

export function createMoney({ getWorld, notice }) {
  const el = document.getElementById('money');
  let open = false, shown = '', last = 0;

  const sum = b => KINDS.reduce((s, k) => s + b[k], 0);
  const cell = n => `<td class="${n < 0 ? 'neg' : ''}">${n ? money(n) : '–'}</td>`;
  function html(w) {
    const m = w.money, step = money(MONEY.loanStep);
    const rows = KINDS.map(k => `<tr><th>${F.kinds[k]}</th>${cell(m.month[k])}${cell(m.last[k])}${cell(m.total[k])}</tr>`).join('');
    return `<h3>${F.title}</h3>
      <p class="big"><span>${F.cash}</span> <b class="${m.cash < 0 ? 'neg' : ''}">${money(m.cash)}</b></p>
      ${m.cash <= 0 ? `<p class="neg">${F.broke}</p>` : ''}
      <p><span>${F.loan}</span> <b>${money(m.loan)}</b> <small>${F.of(money(MONEY.loanMax))}</small></p>
      <div class="acts"><button data-act="borrow" ${m.loan >= MONEY.loanMax ? 'disabled' : ''}>${F.borrow(step)}</button><button data-act="repay" ${m.loan <= 0 || m.cash <= 0 ? 'disabled' : ''}>${F.repay(step)}</button></div>
      <p><small>${F.interest(Math.round(MONEY.interest * 100))} ${F.pace}: ${F.paces[m.pace]}.</small></p>
      <p class="stores">${storesHtml(w)}</p>
      <table><tr><th></th><th>${F.thisMonth}</th><th>${F.lastMonth}</th><th>${F.allTime}</th></tr>${rows}
      <tr class="sum"><th>${F.net}</th>${cell(sum(m.month))}${cell(sum(m.last))}${cell(sum(m.total))}</tr></table>
      <button class="close" data-act="close" title="${T.rail.close}">×</button>`;
  }
  function show() {
    const w = getWorld();
    if (!w || !open) { el.hidden = true; shown = ''; return; }
    const h = html(w);
    if (h !== shown) { el.innerHTML = h; shown = h; }
    el.hidden = false;
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const w = getWorld(); if (!w) return;
    if (b.dataset.act === 'close') open = false;
    if (b.dataset.act === 'borrow') { const n = w.money.borrow(); notice(n ? F.borrowed(money(n)) : F.cantBorrow); }
    if (b.dataset.act === 'repay') { const n = w.money.repay(); notice(n ? F.repaid(money(n)) : F.cantRepay); }
    show();
  });

  return {
    el,
    toggle() { open = !open; show(); },
    get open() { return open; },
    /** Per frame: keep the numbers fresh (4 times a second). */
    update(now) { if (open && now - last > 250) { last = now; show(); } else if (!open && !el.hidden) show(); },
  };
}
