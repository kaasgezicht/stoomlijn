// Small graphs for the Money panel (G3, PLAN §40), drawn as SVG: lines or bars over the months, with a readout under
// the pointer or finger (or the arrow keys), and a row's little line. Colours checked for colour-blind eyes.
export const BLUE = '#3987e5', GREEN = '#199e70', RED = '#d95926';
const W = 306, H = 128, L = 42, R = 10, TOP = 8, LOW = 18, SURFACE = '#1c2226', GRID = '#3a444b';
const f1 = v => Math.round(v * 10) / 10;

/** Round steps for an axis from lo to hi (0 is always on it): [values]. */
export function ticksOf(lo, hi, most = 4) {
  lo = Math.min(0, lo); hi = Math.max(0, hi); if (hi - lo < 1) hi = lo + 1;
  let step = 10 ** Math.floor(Math.log10((hi - lo) / most)); for (const k of [2, 2.5, 2]) if ((hi - lo) / step > most) step *= k;
  const out = []; for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Math.round(v)); return out;
}
/** 125000 -> £125K, with a proper minus. */
export const short = v => { const a = Math.abs(v), t = a >= 1e6 ? `${f1(a / 1e6)}M` : a >= 1e4 ? `${f1(a / 1e3)}K` : a.toLocaleString('en'); return `${v < 0 ? '−' : ''}£${t}`; };

/**
 * A graph: { html, points }. xs: the label of each point; marks: [[index, text]] under the axis;
 * series: [{ name, colour, low (colour below 0, bars), values }]; bars: bars from 0 instead of lines.
 */
export function graph(id, { xs, marks, series, bars = false, label }) {
  const all = series.flatMap(s => s.values), t = ticksOf(Math.min(...all), Math.max(...all)), lo = t[0], hi = t.at(-1), n = xs.length;
  const y = v => f1(TOP + (hi - v) / (hi - lo) * (H - TOP - LOW)), slot = (W - L - R) / n, x = i => f1(bars ? L + (i + 0.5) * slot : L + (n < 2 ? 0.5 : i / (n - 1)) * (W - L - R));
  const grid = t.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? '#6a7782' : GRID}"/><text x="${L - 5}" y="${y(v) + 3.5}" text-anchor="end">${short(v)}</text>`).join('');
  const bw = Math.min(24, Math.max(1, slot - 2));
  const bar = (v, i, s) => { const h = Math.abs(y(v) - y(0)), r = Math.min(4, bw / 2, h), up = v >= 0 ? -1 : 1, a = f1(x(i) - bw / 2), b = f1(x(i) + bw / 2), e = f1(y(v)); return h < 0.3 ? '' : `<path d="M${a} ${y(0)}V${f1(e - up * r)}Q${a} ${e} ${f1(a + r)} ${e}H${f1(b - r)}Q${b} ${e} ${b} ${f1(e - up * r)}V${y(0)}Z" fill="${v < 0 ? s.low : s.colour}"/>`; };
  const body = series.map(s => (bars ? s.values.map((v, i) => bar(v, i, s)).join('')
    : `<polyline points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${s.colour}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(n - 1)}" cy="${y(s.values[n - 1])}" r="4" fill="${s.colour}" stroke="${SURFACE}" stroke-width="2"/>`)).join('');
  const html = `<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${label}">${grid}${body}
    ${marks.map(([i, m]) => `<text x="${x(i)}" y="${H - 4}" text-anchor="${i === n - 1 && !bars ? 'end' : 'middle'}">${m}</text>`).join('')}<line class="hair" y1="${TOP}" y2="${H - LOW}" stroke="#c9c2b2" hidden/></svg><div class="tip" hidden></div></div>`;
  return { html, points: { x: xs.map((_, i) => x(i)), xs, series } };
}

/** A row's little line: grey, its last point in colour. */
export function spark(values) {
  if (values.length < 2) return '<svg width="72" height="22"></svg>';
  const lo = Math.min(0, ...values), hi = Math.max(1, ...values), y = v => f1(3 + (hi - v) / (hi - lo) * 16), x = i => f1(3 + i / (values.length - 1) * 65);
  return `<svg width="72" height="22" aria-hidden="true"><polyline points="${values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#8a97a0" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${x(values.length - 1)}" cy="${y(values.at(-1))}" r="3" fill="${BLUE}"/></svg>`;
}

/** Readouts for the graphs inside el. pointsOf(id) -> a graph's points; money: a sum in words. */
export function readouts(el, pointsOf, money) {
  let at = 0;
  const hide = () => { for (const q of el.querySelectorAll('.chart .tip, .chart .hair')) q.toggleAttribute('hidden', true); };
  const show = (box, i) => {
    const p = pointsOf(box.dataset.chart); if (!p) return; at = i = Math.max(0, Math.min(p.x.length - 1, i));
    const hair = box.querySelector('.hair'), tip = box.querySelector('.tip'); hair.setAttribute('x1', p.x[i]); hair.setAttribute('x2', p.x[i]); hair.removeAttribute('hidden');
    tip.textContent = ''; const add = (text, colour) => { const d = document.createElement('div'); if (colour) { const k = document.createElement('i'); k.style.background = colour; d.append(k); } d.append(text); tip.append(d); };
    add(p.xs[i]); for (const s of p.series) add(`${money(s.values[i])}${p.series.length > 1 ? ` ${s.short || s.name}` : ''}`, s.values[i] < 0 && s.low ? s.low : s.colour);
    tip.removeAttribute('hidden'); const X = p.x[i] / W * box.clientWidth, w = tip.offsetWidth; tip.style.left = `${Math.max(0, X + 10 + w > box.clientWidth ? X - 10 - w : X + 10)}px`;
  };
  const move = e => {
    const box = e.target.closest?.('.chart'); if (!box) return hide();
    const r = box.getBoundingClientRect(), p = pointsOf(box.dataset.chart), X = (e.clientX - r.left) / r.width * W; if (!p) return;
    let i = 0; for (let k = 1; k < p.x.length; k++) if (Math.abs(p.x[k] - X) < Math.abs(p.x[i] - X)) i = k; hide(); show(box, i);
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move); el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
  el.addEventListener('keydown', e => { const box = e.target.closest('.chart'), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (box && d) { show(box, at + d); e.preventDefault(); e.stopPropagation(); } });
}
