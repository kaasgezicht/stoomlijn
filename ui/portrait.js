// Pictures of the world's own sprites for panels (PLAN §51): parts of the baked atlas put together (nearest wins, as in
// the world), cropped, and kept as a CSS class each, so that a panel's HTML stays short. One sprite pixel is 2 px.
import { Frame } from '../render/frame.js';
import { STOCK } from '../sim/data.js';

/** Broadside, facing left: trains read from the engine on. */
export const LEFT = 3 * Math.PI / 4;
const W = 420, H = 200, OX = 210, OY = 150, FOOT = 7;
let atlas = null, sheet = null; const made = new Map();
export function setAtlas(a) { atlas = a; }
export const theAtlas = () => atlas;

/** An engine or a wagon (kind of data/stock.json) as parts on one line with heading th; its front to the left if not given. */
export function stockParts(kind, th = LEFT) {
  const parts = (STOCK.locos[kind] || STOCK.wagons[kind]).parts, all = parts.reduce((s, p) => s + p.len, 0) + STOCK.gap * (parts.length - 1);
  let at = all / 2;
  return parts.map(p => { const d = (at - p.len / 2) * 16; at -= p.len + STOCK.gap; return { name: p.model, th, X: d * Math.cos(th), Y: d * Math.sin(th) }; });
}

function comp(f, parts) {
  for (const { name, th = 0, X = 0, Y = 0, Z = 0, ph = 0 } of parts) f.comp(atlas.sprite(name, th, ph), OX + X - Y, OY + (X + Y) / 2 - Z, X + Y + Z);
}
/** The picture `key` made of parts: `<i class="art artN">`. feet: keep the same ground line under every picture. */
export const art = (key, parts, o) => artOf(key, f => comp(f, parts), o);
/** The same with a picture that `draw(frame)` makes itself. */
export function artOf(key, draw, { cls = '', feet = false } = {}) {
  if (!atlas) return `<i class="art ${cls}"></i>`;
  if (!made.has(key)) {
    const f = new Frame(W, H); f.clear(0); draw(f); let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f.FB[y * W + x] >>> 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    if (feet) y1 = OY + FOOT;
    const c = document.createElement('canvas'), w = x1 - x0, h = y1 - y0; c.width = w; c.height = h; c.getContext('2d').putImageData(f.img, -x0, -y0);
    if (!sheet) { sheet = document.createElement('style'); document.head.append(sheet); }
    sheet.append(`.art${made.size}{width:${w * 2}px;height:${h * 2}px;background-image:url(${c.toDataURL()})}\n`);
    made.set(key, `art${made.size}`);
  }
  return `<i class="art ${made.get(key)} ${cls}"></i>`;
}
export const stockArt = (kind, cls = '') => art(`stock.${kind}`, stockParts(kind), { cls, feet: true });
