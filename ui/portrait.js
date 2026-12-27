// Pictures of the world's own sprites for panels (PLAN §51): parts of the baked atlas put together (nearest wins, as in
// the world), cropped, and kept as a CSS class each, so that a panel's HTML stays short. One sprite pixel is 2 px, one of a
// double-density sprite (PLAN §59) 1 px.
import { Frame, doubled } from '../render/frame.js';
import { drawLive } from '../render/live.js';
import { hasJib, drawJib, jibSprite } from '../render/jib.js';
import { REST } from '../models/locos/cranetank.js';
import { darkOf } from '../render/finemake.js';
import { DETAILED } from '../models/detailed.js';
import { PALETTE } from '../models/palette.js';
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

/** Are all these parts here at double density? */
export const fineParts = parts => !!atlas && parts.map(p => atlas.fine(p.name, p.th)).every(Boolean);
/** Draw parts into a frame with their middle at (cx, cy); m: 2 for a frame of double density, where the wheels have rolled `dist`. */
export function putParts(f, parts, cx, cy, m = 1) {
  for (const { name, th = 0, X = 0, Y = 0, Z = 0, ph = 0, dist = 0 } of parts) {
    const s = atlas.sprite(name, th, ph), at = [(cx + X - Y) * m, (cy + (X + Y) / 2 - Z) * m, X + Y + Z];
    if (m === 1) { f.comp(s, ...at); if (hasJib(name)) f.comp(jibSprite(name, REST, th), ...at); continue; }
    const q = atlas.fine(name, th); f.comp(q || doubled(s), ...at); if (q && DETAILED[name]) drawLive(f, DETAILED[name].gear(dist), q.th, ...at, m, PALETTE, darkOf(q.shade));
    if (hasJib(name)) drawJib(f, name, REST, q ? q.th : th, ...at, m);
  }
}
/** The picture `key` made of parts: `<i class="art artN">`. feet: keep the same ground line under every picture. */
export const art = (key, parts, o) => { const m = fineParts(parts) ? 2 : 1; return artOf(m > 1 ? `${key} fine` : key, f => putParts(f, parts, OX, OY, m), { ...o, m }); };
/** The same with a picture that `draw(frame)` makes itself. */
export function artOf(key, draw, { cls = '', feet = false, m = 1 } = {}) {
  if (!atlas) return `<i class="art ${cls}"></i>`;
  if (!made.has(key)) {
    const w1 = W * m, h1 = H * m, f = new Frame(w1, h1); f.clear(0); draw(f); let x0 = w1, x1 = 0, y0 = h1, y1 = 0;
    for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) if (f.FB[y * w1 + x] >>> 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    if (feet) y1 = (OY + FOOT) * m;
    const c = document.createElement('canvas'), w = x1 - x0, h = y1 - y0; c.width = w; c.height = h; c.getContext('2d').putImageData(f.img, -x0, -y0);
    if (!sheet) { sheet = document.createElement('style'); document.head.append(sheet); }
    sheet.append(`.art${made.size}{width:${w * 2 / m}px;height:${h * 2 / m}px;background-image:url(${c.toDataURL()});background-size:100% 100%}\n`);
    made.set(key, `art${made.size}`);
  }
  return `<i class="art ${made.get(key)} ${cls}"></i>`;
}
export const stockArt = (kind, cls = '') => art(`stock.${kind}`, stockParts(kind), { cls, feet: true });
