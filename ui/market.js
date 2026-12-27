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

export function createMarket({ getWorld, notice, onFind = () => {} }) {
  const el = document.getElementById('market');
  let open = false, shown = null, last = 0, map = false;

  function row(w, k) {
    const S = w.stores, L = S.last, lot = (n, sell) => {
      const ok = sell ? S.free(k) >= n - 1e-6 : w.money.can(S.quote(k, n));
      return `<button class="${ok || sell ? '' : 'dear'}" data-${sell ? 'sell' : 'buy'}="${k}" data-n="${n}" ${ok ? '' : 'disabled'}><b>${M.tonnes(n)}</b><small>${money(S.quote(k, n, sell))}</small></button>`;
    };
    const p = Math.round((S.level[k] - 1) * 100);
    return `<section class="good"><div class="ware">${ICONS[k === 'wood' ? 'logs' : k]}<h4>${M.names[k]}<b>${B.tonnes(Math.floor(S.have[k]))}</b></h4>
        <p><small>${M.each(money(S.price(k)))} · <span class="trend">${ICONS[p > 0 ? 'up' : p < 0 ? 'down' : 'same']}${M.trend(p)}</span><br>${M.flow(Math.round(L.in[k]), Math.round(L.out[k]))}</small></p></div>
      <div class="lots"><span>${M.buy}</span>${LOTS.map(n => lot(n, false)).join('')}<span>${M.sell}</span>${LOTS.map(n => lot(n, true)).join('')}</div>
      <p><small>${M.use[k]}${S.free(k) < S.have[k] - 0.5 && S.free(k) < LOTS.at(-1) ? ` ${M.kept(Math.floor(S.have[k] - S.free(k)))}` : ''}</small></p></section>`;
  }
  const html = w => (open ? `<div class="panel"><header><h3>${M.title}</h3><button class="close" data-act="toggle" title="${T.rail.close}">${ICONS.cancel}</button></header><div class="awning"></div>
      ${GOODS.map(k => row(w, k)).join('')}
      <label class="auto"><input type="checkbox" data-act="auto" ${w.stores.autoCoal ? 'checked' : ''}> ${M.auto}</label><p><small>${M.note}</small></p></div>`
    : `<div class="buttons"><button class="open" data-act="toggle" title="${M.tip}">${ICONS.market}${M.open}</button><button class="search" data-act="find" title="${T.find.openTip}">${ICONS.search}${T.find.open}</button></div>`);

  function show() {
    const w = getWorld(), h = w && map ? html(w) : '';
    if (h !== shown) { const at = el.querySelector('.panel')?.scrollTop || 0; el.innerHTML = h; shown = h; const p = el.querySelector('.panel'); if (p) p.scrollTop = at; }
    el.hidden = !h; el.classList.toggle('up', open);
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button, input'), w = getWorld(); if (!b || b.disabled || !w) return;
    const { buy, sell, n } = b.dataset, N = Number(n), S = w.stores;
    if (b.dataset.act === 'find') return onFind();
    if (b.dataset.act === 'toggle') open = !open;
    if (b.dataset.act === 'auto') S.autoCoal = b.checked;
    if (buy) { const m = money(S.quote(buy, N)); notice(S.buy(buy, N) ? T.rail.why.money : M.bought(N, B.goods[buy], m)); }
    if (sell) { const m = money(S.quote(sell, N, true)), why = S.sell(sell, N); notice(why ? why === 'kept' ? M.kept(Math.floor(S.have[sell] - S.free(sell))) : M.short(B.goods[sell]) : M.sold(N, B.goods[sell], m)); }
    show();
  });
  return {
    el,
    /** Per frame: isMap says whether the map view is open; the numbers refresh 4 times a second. */
    update(now, isMap) { if (isMap !== map) { map = isMap; if (!map) open = false; show(); } else if (map && now - last > 250) { last = now; show(); } },
    /** Open it (as soon as the map view is there). */
    show() { open = true; if (map) show(); },
    get open() { return open; },
  };
}
