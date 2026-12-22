// The market (PLAN §26): its button shows under the legend in the map view and opens a panel with the
// company's stores of wood, iron and coal, their prices now, and buttons to buy and sell by the lot.
// Also the stores as short texts for the other panels.
import { T } from './strings.js';
import { GOODS, LOTS } from '../sim/stores.js';
import { ICONS } from './icons.js';

const M = T.market, B = T.build, money = B.money;

/** "80 t wood · 60 t iron": a bill, or what is in store. */
export const goodsList = b => GOODS.filter(k => b[k]).map(k => `${B.tonnes(b[k])} ${B.goods[k]}`).join(' · ');
/** The stores in a line of icons. */
export const storesHtml = w => GOODS.map(k => `<span title="${M.names[k]}">${ICONS[k === 'wood' ? 'logs' : k]}${Math.floor(w.stores.have[k]).toLocaleString('en')}</span>`).join('');

export function createMarket({ getWorld, notice }) {
  const el = document.getElementById('market');
  let open = false, shown = null, last = 0, map = false;

  function row(w, k) {
    const S = w.stores, L = S.last, lot = (n, sell) => {
      const ok = sell ? S.have[k] >= n : w.money.can(S.quote(k, n));
      return `<button data-${sell ? 'sell' : 'buy'}="${k}" data-n="${n}" ${ok ? '' : 'disabled'}><b>${M.tonnes(n)}</b><small>${money(S.quote(k, n, sell))}</small></button>`;
    };
    return `<section class="good"><h4>${ICONS[k === 'wood' ? 'logs' : k]}${M.names[k]}<b>${B.tonnes(Math.floor(S.have[k]))}</b></h4>
      <p><small>${M.each(money(S.price(k)))} · ${M.trend(Math.round((S.level[k] - 1) * 100))}<br>${M.flow(Math.round(L.in[k]), Math.round(L.out[k]))}</small></p>
      <div class="lots"><span>${M.buy}</span>${LOTS.map(n => lot(n, false)).join('')}<span>${M.sell}</span>${LOTS.map(n => lot(n, true)).join('')}</div>
      <p><small class="dim">${M.use[k]}</small></p></section>`;
  }
  const html = w => (open ? `<div class="panel"><h3>${M.title}</h3><button class="close" data-act="toggle" title="${T.rail.close}">${ICONS.cancel}</button>
      ${GOODS.map(k => row(w, k)).join('')}
      <label class="auto"><input type="checkbox" data-act="auto" ${w.stores.autoCoal ? 'checked' : ''}> ${M.auto}</label><p><small class="dim">${M.note}</small></p></div>`
    : `<button class="open" data-act="toggle" title="${M.tip}">${ICONS.market}${M.open}</button>`);

  function show() {
    const w = getWorld(), h = w && map ? html(w) : '';
    if (h !== shown) { const at = el.querySelector('.panel')?.scrollTop || 0; el.innerHTML = h; shown = h; const p = el.querySelector('.panel'); if (p) p.scrollTop = at; }
    el.hidden = !h; el.classList.toggle('up', open);
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button, input'), w = getWorld(); if (!b || b.disabled || !w) return;
    const { buy, sell, n } = b.dataset, N = Number(n), S = w.stores;
    if (b.dataset.act === 'toggle') open = !open;
    if (b.dataset.act === 'auto') S.autoCoal = b.checked;
    if (buy) { const m = money(S.quote(buy, N)); notice(S.buy(buy, N) ? T.rail.why.money : M.bought(N, B.goods[buy], m)); }
    if (sell) { const m = money(S.quote(sell, N, true)); notice(S.sell(sell, N) ? M.short(B.goods[sell]) : M.sold(N, B.goods[sell], m)); }
    show();
  });
  return {
    el,
    /** Per frame: isMap says whether the map view is open; the numbers refresh 4 times a second. */
    update(now, isMap) { if (isMap !== map) { map = isMap; if (!map) open = false; show(); } else if (map && now - last > 250) { last = now; show(); } },
    get open() { return open; },
  };
}
