// Small graphs for the Money panel (G3, PLAN §40), drawn as SVG: lines or bars over the months, with a readout under
// the pointer or finger (or the arrow keys), and a row's little line. Colours checked for colour-blind eyes.
export const BLUE = '#3987e5', GREEN = '#199e70', RED = '#d95926';
const W = 306, H = 128, L = 42, R = 10, TOP = 8, LOW = 18, SURFACE = '#0f0a0a', GRID = '#4a3426', INKED = '#e4d9ba';
const f1 = v => Math.round(v * 10) / 10, px = v => Math.round(v / 2) * 2;      // px: on the grid of art pixels
/** A line from point to point in level steps of art pixels: no slanted edges. */
const steps = pts => { let d = `M${px(pts[0][0])} ${px(pts[0][1])}`; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], n = Math.max(1, Math.round(Math.min(Math.abs(x - a), Math.abs(y - b)) / 2)); for (let k = 1; k <= n; k++) d += `H${px(a + (x - a) * k / n)}V${px(b + (y - b) * k / n)}`; } return d; };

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
 * unit: how a value on the axis reads, say: how one in the readout does (pounds if left out);
 * series: [{ name, colour, low (colour below 0, bars), values }]; bars: bars from 0 instead of lines.
 */
export function graph(id, { xs, marks, series, bars = false, label, unit = short, say = null }) {
  const all = series.flatMap(s => s.values), t = ticksOf(Math.min(...all), Math.max(...all)), lo = t[0], hi = t.at(-1), n = xs.length;
  const y = v => f1(TOP + (hi - v) / (hi - lo) * (H - TOP - LOW)), slot = (W - L - R) / n, x = i => f1(bars ? L + (i + 0.5) * slot : L + (n < 2 ? 0.5 : i / (n - 1)) * (W - L - R));
  const grid = t.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? '#a07a4f' : GRID}" stroke-width="2"${v === 0 ? '' : ' stroke-dasharray="2 4"'}/><text x="${L - 5}" y="${y(v) + 4}" text-anchor="end">${unit(v)}</text>`).join('');
  const bw = Math.min(24, Math.max(1, slot - 2));
  const bar = (v, i, s) => { const h = Math.abs(px(y(v)) - px(y(0))), w = Math.max(1, bw > 4 ? px(bw) : bw), a = f1(x(i) - w / 2), t = v < 0 ? px(y(0)) : px(y(v)); return h < 2 ? '' : `<path d="M${a} ${t}h${w}v${h}h-${w}z" fill="${v < 0 ? s.low : s.colour}"/>${w > 6 ? `<path d="M${a} ${v < 0 ? t + h - 2 : t}h${w}v2h-${w}z" fill="#fff" opacity=".35"/>` : ''}`; };
  const body = series.map(s => (bars ? s.values.map((v, i) => bar(v, i, s)).join('')
    : `<path d="${steps(s.values.map((v, i) => [x(i), y(v)]))}" fill="none" stroke="${s.colour}" stroke-width="2"/><rect x="${px(x(n - 1)) - 4}" y="${px(y(s.values[n - 1])) - 4}" width="8" height="8" fill="${s.colour}" stroke="${SURFACE}" stroke-width="2"/>`)).join('');
  const html = `<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" tabindex="0" aria-label="${label}">${grid}${body}
    ${marks.map(([i, m]) => `<text x="${x(i)}" y="${H - 4}" text-anchor="${i === n - 1 && !bars ? 'end' : 'middle'}">${m}</text>`).join('')}<line class="hair" y1="${TOP}" y2="${H - LOW}" stroke="${INKED}" stroke-width="2" hidden/></svg><div class="tip" hidden></div></div>`;
  return { html, points: { x: xs.map((_, i) => x(i)), xs, series, say } };
}

/** A row's little line: grey, its last point in gold. */
export function spark(values) {
  if (values.length < 2) return '<svg width="72" height="22"></svg>';
  const lo = Math.min(0, ...values), hi = Math.max(1, ...values), y = v => f1(3 + (hi - v) / (hi - lo) * 16), x = i => f1(3 + i / (values.length - 1) * 65);
  return `<svg width="72" height="22" shape-rendering="crispEdges" aria-hidden="true"><polyline points="${values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#a3a8b5" stroke-width="2"/><rect x="${px(x(values.length - 1)) - 3}" y="${px(y(values.at(-1))) - 3}" width="6" height="6" fill="#ffd770"/></svg>`;
}

/** Readouts for the graphs inside el. pointsOf(id) -> a graph's points; money: a sum in words. */
export function readouts(el, pointsOf, money) {
  let at = 0;
  const hide = () => { for (const q of el.querySelectorAll('.chart .tip, .chart .hair')) q.toggleAttribute('hidden', true); };
  const show = (box, i) => {
    const p = pointsOf(box.dataset.chart); if (!p) return; at = i = Math.max(0, Math.min(p.x.length - 1, i));
    const hair = box.querySelector('.hair'), tip = box.querySelector('.tip'); hair.setAttribute('x1', p.x[i]); hair.setAttribute('x2', p.x[i]); hair.removeAttribute('hidden');
    tip.textContent = ''; const add = (text, colour) => { const d = document.createElement('div'); if (colour) { const k = document.createElement('i'); k.style.background = colour; d.append(k); } d.append(text); tip.append(d); };
    add(p.xs[i]); for (const s of p.series) add(`${(p.say || money)(s.values[i])}${p.series.length > 1 ? ` ${s.short || s.name}` : ''}`, s.values[i] < 0 && s.low ? s.low : s.colour);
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
